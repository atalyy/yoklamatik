import { it, expect } from "vitest";
import {
  blank,
  initial,
  restore,
  revise,
  type Period,
  type Slot,
} from "./schedule";
import { fresh, example, add } from "./model";
import { report, ratios, prepare, record } from "./tracking";
const from = "2026-12-07",
  today = add(from, 14);
const s: Slot = {
  id: crypto.randomUUID(),
  base: { ...blank(0), name: "Fizik" },
  exceptions: {},
};
const t: Period = { name: "Güz", from, until: add(from, 27), slots: [s] };
const course = (term: Period) => report(term, today).courses[0];
it.each([
  [0, 0],
  [59, 0],
  [60, 1],
  [79, 1],
  [80, 2],
  [99, 2],
  [100, 3],
  [120, 3],
])("hak kullanımı %i", (n, i) => expect(ratios(500, n, 100).level).toBe(i));
it("sıfır hak", () => {
  expect(ratios(0, 0, 0).level).toBe(0);
  expect(ratios(120, 1, 0).level).toBe(3);
});
it("oranlar, geçmiş düzenleme, iptal ve geri alma", () => {
  const [first, second] = course(t).sessions;
  const a = record(record(t, first, "absent"), second, "present");
  expect(course(a)).toMatchObject({
    percent: 70,
    total: 360,
    logged: 180,
    missed: 90,
    limit: 108,
    absence: 25,
    level: 2,
  });
  expect(course(a).usage).toBeCloseTo(83.33);
  expect(report(a, today).risk).toBe(1);
  const b = record(a, first, "cancel");
  expect(course(b)).toMatchObject({
    total: 270,
    logged: 90,
    missed: 0,
    limit: 81,
  });
  expect(course(record(b, course(b).sessions[0], "cancel")).missed).toBe(90);
  expect(course(record(a, first, "present")).missed).toBe(0);
  expect(course(record(a, first, "clear")).logged).toBe(90);
});
it("gelecek ve boş kayıtları saymaz", () => {
  expect(course(record(t, course(t).sessions[3], "absent"))).toMatchObject({
    logged: 0,
    missed: 0,
    total: 360,
  });
});
it("haftalık taşıma, süre, silme ve telafi", () => {
  const marked = record(t, course(t).sessions[0], "absent").slots[0];
  const moved = revise(marked, from, { ...s.base, day: 1, end: 600 }, true)!;
  const changed = {
    ...t,
    slots: [
      revise(moved, add(from, 7), null, true)!,
      { ...s, id: crypto.randomUUID(), once: from },
    ],
  };
  expect(report(changed, today).courses).toHaveLength(1);
  expect(course(changed)).toMatchObject({ total: 330, missed: 60, logged: 60 });
  expect(course(changed).sessions[1].date).toBe(add(from, 1));
});
it("v1 kısmi katılım ve manuel hak, v2 geri yükleme", () => {
  const old = { ...fresh(), terms: [example(today)] };
  const state = restore(old);
  const c = report(state.terms[0], today).courses.find(
    (c) => c.lesson.name === "Matematik II",
  )!;
  expect(c).toMatchObject({ missed: 300, limit: 480 });
  const slot = state.terms[0].slots[1];
  delete slot.marks;
  delete slot.manual;
  delete slot.percent;
  prepare(state, JSON.stringify(old));
  expect(slot.manual).toBe(8);
  expect(restore(JSON.parse(JSON.stringify(state)))).toEqual(state);
  expect(
    report(state.terms[0], today).courses.find(
      (c) => c.lesson.name === "Matematik II",
    )?.missed,
  ).toBe(300);
});
it("tarihsiz dönem için sabit 14 hafta", () => {
  const data = initial();
  data.terms[0].slots = [s];
  prepare(data, null, today);
  expect(course(data.terms[0]).sessions).toHaveLength(14);
  const later = add(today, 105);
  expect(report(data.terms[0], later).courses[0].sessions.at(-1)?.date).toBe(
    later,
  );
});
