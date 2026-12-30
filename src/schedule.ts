import { z } from "zod";
import { add, week, day, iso, schema as previous } from "./model";
export const key = "yoklamatik-program-v2";
export const colors = [
  "#7054da",
  "#2676ce",
  "#098775",
  "#c36523",
  "#bc4574",
  "#7852a1",
  "#54822d",
  "#46627d",
];
export const clock = (m: number) =>
  String(Math.floor(m / 60)).padStart(2, "0") +
  ":" +
  String(m % 60).padStart(2, "0");
export const minutes = (t: string) =>
  Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const label = z.string().trim().min(1).max(120);
const text = z.string().max(120);
const lesson = z
  .object({
    name: label,
    code: text,
    teacher: text,
    room: text,
    notes: z.string().max(2000),
    type: z.enum(["Teorik", "Uygulamalı"]),
    color: z
      .int()
      .min(0)
      .max(colors.length - 1),
    day: z.int().min(0).max(6),
    start: z.int().min(0).max(1439),
    end: z.int().min(1).max(1440),
    cancelled: z.boolean(),
    makeup: z.boolean(),
  })
  .refine((l) => l.end > l.start);
const monday = z.iso.date().refine((d) => day(d) === 0);
const slot = z.object({
  id: z.uuid(),
  base: lesson,
  percent: z.int().min(0).max(100).optional(),
  manual: z.int().min(0).max(10000).nullable().optional(),
  marks: z
    .record(
      monday,
      z.union([
        z.literal("present"),
        z.literal("absent"),
        z.int().min(0).max(1440),
      ]),
    )
    .optional(),
  once: monday.optional(),
  from: z.iso.date().optional(),
  until: z.iso.date().optional(),
  exceptions: z.record(monday, lesson.nullable()),
});
const period = z
  .object({
    name: label,
    from: z.iso.date().optional(),
    until: z.iso.date().optional(),
    anchor: monday.optional(),
    slots: z.array(slot),
  })
  .refine(
    (t) =>
      (!t.from || !t.until || t.from <= t.until) &&
      new Set(t.slots.map((s) => s.id)).size === t.slots.length,
  );
export const schedule = z
  .object({
    version: z.literal(2),
    terms: z.array(period).min(1),
    active: z.int().nonnegative(),
    dark: z.boolean(),
    weekends: z.boolean(),
    intro: z.boolean(),
  })
  .refine((d) => d.active < d.terms.length);
export type Lesson = z.infer<typeof lesson>;
export type Slot = z.infer<typeof slot>;
export type Period = z.infer<typeof period>;
export type State = z.infer<typeof schedule>;
export type Event = { slot: Slot; l: Lesson; date: string; id: string };
export function blank(day: number, start = 540, color = 0): Lesson {
  return {
    name: "",
    code: "",
    teacher: "",
    room: "",
    notes: "",
    type: "Teorik",
    color,
    day,
    start,
    end: Math.min(start + 90, 1440),
    cancelled: false,
    makeup: false,
  };
}
export function initial(): State {
  return {
    version: 2,
    terms: [{ name: "Dönemim", slots: [] }],
    active: 0,
    dark: false,
    weekends: day(iso()) >= 5,
    intro: true,
  };
}
export function restore(input: unknown): State {
  const parsed = schedule.safeParse(input);
  if (parsed.success) return parsed.data;
  const old = previous.parse(input);
  const terms = old.terms.map((t) => ({
    name: t.name,
    slots: t.courses.flatMap((c) =>
      c.parts.map((p, i) => {
        const start = minutes(p.time);
        const base: Lesson = {
          ...blank(p.day, start, c.color),
          name: c.name,
          teacher: c.teacher,
          end: Math.min(1440, start + p.hours * 60),
          type: c.practiceOnly || i === 1 ? "Uygulamalı" : "Teorik",
        };
        const exceptions: Slot["exceptions"] = {};
        for (const s of [
          ...Object.keys(t.holidays),
          ...Object.keys(p.marks).filter((k) => p.marks[k] === -1),
        ])
          if (day(s) === p.day)
            exceptions[week(s)] = { ...base, cancelled: true };
        return {
          id: crypto.randomUUID(),
          base,
          percent: p.percent,
          manual: p.manual,
          marks: Object.fromEntries(
            Object.entries(p.marks)
              .filter(([, h]) => h >= 0)
              .map(([d, h]) => [
                week(d),
                h === 0 ? "present" : h === p.hours ? "absent" : h * 60,
              ]),
          ),
          from: c.start,
          until: c.end,
          exceptions,
        };
      }),
    ),
  }));
  return schedule.parse({
    ...initial(),
    dark: old.dark,
    terms,
    weekends:
      terms.some((t) => t.slots.some((s) => s.base.day >= 5)) ||
      day(iso()) >= 5,
  });
}
export function resolve(slot: Slot, w: string, t: Period): Event | undefined {
  if (slot.once && slot.once !== w) return;
  const l = Object.hasOwn(slot.exceptions, w) ? slot.exceptions[w] : slot.base;
  if (!l) return;
  const date = add(w, l.day);
  if (
    [t.from, slot.from].some((d) => d && date < d) ||
    [t.until, slot.until].some((d) => d && date > d)
  )
    return;
  return { slot, l, date, id: slot.id + "@" + w };
}
export function events(t: Period, w: string) {
  return t.slots
    .flatMap((s) => resolve(s, w, t) ?? [])
    .sort((a, b) => a.l.day - b.l.day || a.l.start - b.l.start);
}
export function revise(
  slot: Slot,
  w: string,
  l: Lesson | null,
  single: boolean,
): Slot | null {
  if (slot.once) return l ? { ...slot, base: l } : null;
  if (single) return { ...slot, exceptions: { ...slot.exceptions, [w]: l } };
  if (!l) return null;
  const exceptions = { ...slot.exceptions };
  delete exceptions[w];
  return { ...slot, base: l, exceptions };
}
export function overlaps(a: Lesson, b: Lesson) {
  return (
    !a.cancelled &&
    !b.cancelled &&
    a.day === b.day &&
    a.start < b.end &&
    b.start < a.end
  );
}
export function conflict(t: Period, s: Slot, w: string, only: boolean) {
  for (const other of t.slots) {
    if (other.id === s.id) continue;
    const dates = new Set([w]);
    if (!only && !s.once) {
      if (other.once) dates.add(other.once);
      else {
        Object.keys(other.exceptions).forEach((d) => dates.add(d));
        Object.keys(s.exceptions).forEach((d) => dates.add(d));
        if (overlaps(s.base, other.base)) {
          const lower = [t.from, s.from, other.from]
            .filter((x): x is string => !!x)
            .sort()
            .pop();
          const upper = [t.until, s.until, other.until]
            .filter((x): x is string => !!x)
            .sort()[0];
          let d = week(lower || upper || w);
          if (lower && add(d, s.base.day) < lower) d = add(d, 7);
          while (
            Object.hasOwn(other.exceptions, d) ||
            Object.hasOwn(s.exceptions, d) ||
            (upper && !lower && add(d, s.base.day) > upper)
          )
            d = add(d, !lower && upper ? -7 : 7);
          dates.add(d);
        }
      }
    }
    for (const d of dates) {
      const a = resolve(s, d, t),
        b = resolve(other, d, t);
      if (a && b && overlaps(a.l, b.l)) return b;
    }
  }
}
export function lanes(items: Event[]) {
  const out: { event: Event; col: number; count: number }[] = [];
  let end = -1,
    group = 0,
    ends: number[] = [];
  for (const event of items) {
    const { start, end: finish } = event.l;
    if (start >= end) {
      ends = [];
      group = out.length;
    }
    let col = ends.findIndex((x) => x <= start);
    if (col < 0) col = ends.length;
    ends[col] = finish;
    end = Math.max(finish, end);
    out.push({ event, col, count: ends.length });
    for (let i = group; i < out.length; i++) out[i].count = ends.length;
  }
  return out;
}
export function range(items: Event[]) {
  return [
    Math.min(8, ...items.map((e) => Math.floor(e.l.start / 60))),
    Math.max(19, ...items.map((e) => Math.ceil(e.l.end / 60))),
  ];
}
