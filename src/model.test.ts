import { it, expect } from "vitest";
import {
  blank,
  compute,
  level,
  attendance,
  example,
  fresh,
  schema,
  week,
} from "./model";
const c = blank("2026-01-05"),
  p = c.parts[0];
const run = (
  marks: Record<string, number> = {},
  holidays: Record<string, string> = {},
) => compute(c, { ...p, marks }, holidays);
it("14 hafta ve aşağı yuvarlama", () =>
  expect(run()).toMatchObject({ total: 42, limit: 12, logged: 0, used: 0 }));
it("kısmi ve tam devamsızlık", () =>
  expect(
    run({ "2026-01-05": 1, "2026-01-12": 3, "2026-01-19": 0 }),
  ).toMatchObject({ used: 4, logged: 9, left: 8 }));
it("tatil ve iptal", () =>
  expect(
    run({ "2026-01-05": -1, "2026-01-12": 2 }, { "2026-01-12": "Tatil" }),
  ).toMatchObject({ total: 36, limit: 10, logged: 0, used: 0 }));
it("manuel sıfır", () =>
  expect(compute(c, { ...p, manual: 0 }, {})).toMatchObject({
    limit: 0,
    level: 2,
  }));
it.each([
  [0, 0],
  [6, 1],
  [8, 2],
  [10, 2],
  [11, 3],
])("%i saat risk düzeyi", (h, r) => expect(level(h, 10)).toBe(r));
it("katılım", () => {
  expect(attendance(0, 0)).toBe("—");
  expect(attendance(3, 1)).toBe("%66,7");
});
it("yıl geçişi", () => expect(week("2026-01-01")).toBe("2025-12-29"));
it("yedek doğrulama", () => {
  const d = { ...fresh(), terms: [example("2026-01-01")] };
  expect(schema.parse(d)).toEqual(d);
  d.terms[0].courses[0].parts[0].hours = 0;
  expect(schema.safeParse(d).success).toBe(false);
});
it("ayrı sınırlar", () =>
  expect(compute(c, { ...p, percent: 80 }, {}).limit).toBe(8));
