import { add, week, iso, schema } from "./model";
import {
  resolve,
  restore,
  revise,
  type Slot,
  type Period,
  type State,
  type Event,
  type Lesson,
} from "./schedule";

// Keep the implicit reporting window stable across reloads and week changes.
export function prepare(
  state: State,
  legacy: string | null,
  focus = week(iso()),
) {
  let changed = false;
  let old: Period[] = [];
  if (
    legacy &&
    state.terms.some((t) => t.slots.some((s) => s.from && !s.marks))
  ) {
    try {
      const data = schema.safeParse(JSON.parse(legacy));
      if (data.success) old = restore(data.data).terms;
    } catch {
      /* An unrelated invalid legacy backup must not block the current program. */
    }
  }
  for (const t of state.terms) {
    if (!t.anchor && t.slots.length) {
      t.anchor = add(focus, -42);
      changed = true;
    }
    const candidates = old.filter((o) => o.name === t.name);
    if (candidates.length !== 1) continue;
    for (const s of t.slots) {
      if (!s.from || s.marks || s.percent !== undefined) continue;
      const matches = (o: Slot) =>
        s.from === o.from &&
        s.until === o.until &&
        JSON.stringify(s.base) === JSON.stringify(o.base);
      const found = candidates[0].slots.filter(matches);
      if (found.length === 1 && t.slots.filter(matches).length === 1) {
        const { marks, manual, percent } = found[0];
        Object.assign(s, { marks, manual, percent });
        changed = true;
      }
    }
  }
  return changed;
}
export function bounds(t: Period, today: string) {
  const start =
    t.from ??
    (t.until ? add(t.until, -97) : (t.anchor ?? add(week(today), -42)));
  let from = start,
    until = t.until ?? add(start, 97);
  // Open-ended programs continue to cover the current week after week 14.
  if (!t.until && today > until) until = add(week(today), 6);
  // Include dated imports and one-off changes even outside the default window.
  if (
    !t.from &&
    !t.until &&
    t.slots.length &&
    t.slots.every((s) => s.once || (s.from && s.until))
  ) {
    from = "9999-12-31";
    until = "0001-01-01";
  }
  for (const s of t.slots) {
    const dates = [
      s.once,
      ...Object.keys(s.exceptions),
      ...Object.keys(s.marks ?? {}),
    ];
    if (!t.from && s.from && s.from < from) from = s.from;
    if (!t.until && s.until && s.until > until) until = s.until;
    for (const w of dates)
      if (w) {
        const d = add(w, (s.exceptions[w] ?? s.base).day);
        if (!t.from && d < from) from = d;
        if (!t.until && d > until) until = d;
      }
  }
  return { from, until };
}
export const identity = (l: Lesson) =>
  JSON.stringify([
    l.name.trim().toLocaleLowerCase("tr"),
    l.code.trim().toLocaleLowerCase("tr"),
    l.type,
  ]);
export function ratios(total: number, missed: number, limit: number) {
  const usage = limit ? (100 * missed) / limit : missed ? Infinity : 0;
  return {
    absence: total ? (100 * missed) / total : 0,
    usage,
    level: usage >= 100 ? 3 : usage >= 80 ? 2 : usage >= 60 ? 1 : 0,
  };
}
export function report(t: Period, today: string) {
  const { from, until } = bounds(t, today);
  const groups = new Map<string, { slots: Slot[]; sessions: Event[] }>();
  for (const s of t.slots) {
    const k = identity(s.base);
    const group = groups.get(k) ?? { slots: [], sessions: [] };
    group.slots.push(s);
    for (let w = s.once ?? week(from); w <= until; w = add(w, 7)) {
      const e = resolve(s, w, t);
      if (e && e.date >= from && e.date <= until) group.sessions.push(e);
      if (s.once) break;
    }
    groups.set(k, group);
  }
  const courses = Array.from(groups, ([id, { slots, sessions }]) => {
    sessions.sort(
      (a, b) => a.date.localeCompare(b.date) || a.l.start - b.l.start,
    );
    const settings = slots.find((s) => s.percent !== undefined) ?? slots[0];
    const percent = settings.percent ?? 70;
    let total = 0,
      logged = 0,
      missed = 0;
    for (const e of sessions) {
      if (e.l.cancelled) continue;
      const duration = e.l.end - e.l.start;
      total += duration;
      const mark = e.slot.marks?.[week(e.date)];
      if (e.date > today || mark === undefined) continue;
      logged += duration;
      missed +=
        mark === "absent"
          ? duration
          : mark === "present"
            ? 0
            : Math.min(mark, duration);
    }
    const limit =
      settings.manual != null
        ? settings.manual * 60
        : (total * (100 - percent)) / 100;
    return {
      id,
      lesson: settings.base,
      percent,
      manual: settings.manual,
      sessions,
      total,
      logged,
      missed,
      limit,
      ...ratios(total, missed, limit),
    };
  }).sort((a, b) => a.lesson.name.localeCompare(b.lesson.name, "tr"));
  return {
    from,
    until,
    courses,
    logged: courses.reduce((n, c) => n + c.logged, 0),
    missed: courses.reduce((n, c) => n + c.missed, 0),
    risk: courses.filter((c) => c.level >= 2).length,
  };
}
export function sessionMark(e: Event, today: string) {
  if (e.l.cancelled) return "cancelled";
  if (e.date <= today) return e.slot.marks?.[week(e.date)];
}

export function record(
  t: Period,
  e: Event,
  action: "present" | "absent" | "cancel" | "clear",
): Period {
  const w = week(e.date);
  return {
    ...t,
    slots: t.slots.map((s) => {
      if (s.id !== e.slot.id) return s;
      if (action === "cancel")
        return revise(s, w, { ...e.l, cancelled: !e.l.cancelled }, true)!;
      const marks = { ...s.marks };
      if (action === "clear") delete marks[w];
      else marks[w] = action;
      // Resetting a cancelled occurrence also clears its hidden prior mark.
      const slot = e.l.cancelled
        ? revise(s, w, { ...e.l, cancelled: false }, true)!
        : s;
      return { ...slot, marks };
    }),
  };
}
