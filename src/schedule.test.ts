import { it, expect } from "vitest";
import {
  blank,
  clock,
  conflict,
  events,
  lanes,
  overlaps,
  resolve,
  restore,
  revise,
  schedule,
  initial,
  type Period,
  type Slot,
} from "./schedule";
import { example, fresh, week } from "./model";
const w = "2026-12-28",
  next = "2027-01-04";
const a = { ...blank(2), name: "Türk Dili" };
const s: Slot = { id: crypto.randomUUID(), base: a, exceptions: {} };
const t: Period = { name: "Güz", slots: [s] };
const b = { ...a, day: 4, start: 600, end: 700 };
it("yıl geçişi ve haftalık tekrar", () => {
  expect(week("2027-01-01")).toBe(w);
  expect(events(t, next)[0].date).toBe("2027-01-06");
});
it("tek haftalık taşıma", () => {
  const r = revise(s, w, b, true)!;
  expect(resolve(r, w, t)?.date).toBe("2027-01-01");
  expect(resolve(r, next, t)?.l).toEqual(a);
});
it("tek hafta silme", () => {
  const r = revise(s, w, null, true)!;
  expect(resolve(r, w, t)).toBeUndefined();
  expect(resolve(r, next, t)).toBeDefined();
});
it("diğer istisnaları korur", () => {
  const r = revise(revise(s, w, b, true)!, next, { ...a, start: 400 }, false)!;
  expect(resolve(r, w, t)?.l).toEqual(b);
  expect(resolve(r, next, t)?.l.start).toBe(400);
});
it("telafi tekrarlanmaz", () =>
  expect(resolve({ ...s, once: w }, next, t)).toBeUndefined());
it("iptal çakışmaz", () =>
  expect(overlaps(a, { ...a, cancelled: true })).toBe(false));
it("bitişik saatler", () =>
  expect(overlaps(a, { ...a, start: a.end, end: 800 })).toBe(false));
it("aynı günde çakışma", () =>
  expect(overlaps(a, { ...a, start: 541 })).toBe(true));
it("ileriki haftayla çakışma", () => {
  const other = { ...s, id: crypto.randomUUID(), once: next };
  expect(conflict({ ...t, slots: [other] }, s, w, false)?.date).toBe(
    "2027-01-06",
  );
  expect(conflict({ ...t, slots: [other] }, s, w, true)).toBeUndefined();
});
it("dönem sınırı", () =>
  expect(events({ ...t, until: "2026-12-29" }, w)).toEqual([]));
it("üst üste gelenleri yan yana yerleştirir", () =>
  expect(
    lanes(events({ ...t, slots: [s, s] }, w)).map((x) => [x.col, x.count]),
  ).toEqual([
    [0, 2],
    [1, 2],
  ]));
it("eski dönemleri aktarır", () => {
  const old = { ...fresh(), terms: [example("2026-12-30")] };
  const d = restore(old);
  expect(d.terms[0].slots).toHaveLength(6);
  expect(restore(d)).toEqual(d);
});
it("geçersiz süreyi reddeder", () =>
  expect(
    schedule.safeParse({
      ...initial(),
      terms: [{ ...t, slots: [{ ...s, base: { ...a, end: 20 } }] }],
    }).success,
  ).toBe(false));
it("gece yarısı", () => expect(clock(1440)).toBe("24:00"));
