import { z } from "zod";
export const days = [
  "Pazartesi",
  "Salı",
  "Çarşamba",
  "Perşembe",
  "Cuma",
  "Cumartesi",
  "Pazar",
];
export const statuses = [
  "Henüz işaretlenmedi",
  "Katıldım",
  "Katılmadım",
  "Kısmen katıldım",
  "Ders iptal edildi",
];
export const iso = (d = new Date()) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
export const date = (s: string) => new Date(s + "T12:00:00");
export function add(s: string, n: number) {
  const d = date(s);
  d.setDate(d.getDate() + n);
  return iso(d);
}
export const day = (s: string) => (date(s).getDay() + 6) % 7;
export const week = (s: string) => add(s, -day(s));
export const fmt = (
  s: string,
  options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "long",
    weekday: "long",
  },
) => date(s).toLocaleDateString("tr-TR", options);
const label = z.string().trim().min(1).max(100);
const section = z.object({
  day: z.int().min(0).max(6),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  hours: z.int().min(1).max(24),
  percent: z.int().min(0).max(100),
  manual: z.int().min(0).max(10000).nullable(),
  marks: z.record(z.iso.date(), z.int().min(-1).max(24)),
});
const course = z
  .object({
    id: z.uuid(),
    name: label,
    teacher: z.string().max(100),
    color: z.int().min(0).max(5),
    start: z.iso.date(),
    end: z.iso.date(),
    parts: z.array(section).min(1).max(2),
    practiceOnly: z.boolean(),
  })
  .refine(
    (c) =>
      c.start <= c.end &&
      c.start >= "1900-01-01" &&
      c.end <= "2200-12-31" &&
      c.end <= add(c.start, 730) &&
      (!c.practiceOnly || c.parts.length === 1) &&
      c.parts.every(
        (p) =>
          add(c.start, (p.day - day(c.start) + 7) % 7) <= c.end &&
          Object.entries(p.marks).every(
            ([s, h]) =>
              s >= c.start && s <= c.end && day(s) === p.day && h <= p.hours,
          ),
      ),
  );
const term = z
  .object({
    name: label,
    courses: z.array(course),
    holidays: z.record(z.iso.date(), label),
  })
  .refine((t) => new Set(t.courses.map((c) => c.id)).size === t.courses.length);
export const schema = z.object({
  version: z.literal(1),
  terms: z.array(term).min(1),
  dark: z.boolean(),
  intro: z.boolean(),
  notify: z.boolean(),
});
export type Data = z.infer<typeof schema>;
export type Course = z.infer<typeof course>;
export type Part = z.infer<typeof section>;
export type Term = z.infer<typeof term>;
export const empty = (name: string): Term => ({
  name,
  courses: [],
  holidays: {},
});
export const fresh = (): Data => ({
  version: 1,
  terms: [empty("İlk dönemim")],
  dark: false,
  intro: true,
  notify: false,
});
export const part = (s: string): Part => ({
  day: day(s),
  time: "09:00",
  hours: 3,
  percent: 70,
  manual: null,
  marks: {},
});
export const blank = (s: string): Course => ({
  id: crypto.randomUUID(),
  name: "",
  teacher: "",
  color: 0,
  start: s,
  end: add(s, 97),
  parts: [part(s)],
  practiceOnly: false,
});
export function level(used: number, limit: number) {
  return used > limit
    ? 3
    : used === limit || used >= limit * 0.8
      ? 2
      : used >= limit * 0.6
        ? 1
        : 0;
}
export function compute(c: Course, p: Part, holidays: Term["holidays"]) {
  const events = [];
  let total = 0,
    used = 0,
    logged = 0;
  for (
    let s = add(c.start, (p.day - day(c.start) + 7) % 7);
    s <= c.end;
    s = add(s, 7)
  ) {
    const missed = holidays[s] ? -1 : p.marks[s];
    const status =
      missed === undefined
        ? 0
        : missed === -1
          ? 4
          : missed === 0
            ? 1
            : missed === p.hours
              ? 2
              : 3;
    events.push({
      s,
      c,
      p,
      missed,
      status,
      kind: c.practiceOnly || c.parts.indexOf(p) === 1 ? "Uygulama" : "Teori",
    });
    if (status !== 4) {
      total += p.hours;
      if (status) {
        used += missed;
        logged += p.hours;
      }
    }
  }
  const limit = p.manual ?? Math.floor((total * (100 - p.percent)) / 100);
  return {
    events,
    total,
    used,
    logged,
    limit,
    left: limit - used,
    level: level(used, limit),
  };
}
export type Session = ReturnType<typeof compute>["events"][number];
export const attendance = (logged: number, used: number) =>
  logged
    ? "%" +
      ((100 * (logged - used)) / logged).toLocaleString("tr-TR", {
        maximumFractionDigits: 1,
      })
    : "—";
export function example(s: string) {
  const t = empty("Örnek dönem");
  t.courses = [
    "Veri Yapıları",
    "Matematik II",
    "Fizik I",
    "İngilizce",
    "Bilgisayar Ağları",
    "Lineer Cebir",
  ].map((name, i) => {
    const c = blank(add(s, -63)),
      p = c.parts[0];
    p.time = ["09:00", "11:30", "14:00", "10:00", "13:00", "15:00"][i];
    p.day = (day(s) + [0, 0, 0, 1, 2, 5][i]) % 7;
    p.hours = [3, 2, 3, 2, 3, 2][i];
    p.manual = [12, 8, 12, 8, 12, 8][i];
    let n = [3, 5, 10, 0, 4, 2][i];
    for (const { s: d } of compute(c, p, {}).events)
      if (d < s) {
        p.marks[d] = Math.min(n, p.hours);
        n = Math.max(0, n - p.hours);
      }
    return {
      ...c,
      name,
      color: i,
      teacher: [
        "Dr. Elif Yılmaz",
        "Prof. Ali Demir",
        "Dr. Can Öz",
        "Ece Kaya",
        "Deniz Akın",
        "Oya Şen",
      ][i],
    };
  });
  return t;
}
