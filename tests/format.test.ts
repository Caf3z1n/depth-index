import { describe, it, expect } from "vitest";
import { days, poolAge, pp, pct, usd } from "../lib/format";

describe("publication precision", () => {
  it.each([
    [null, "Unavailable"],
    [0, "0%"],
    [0.1, "10%"],
    [-0.127, "-13%"],
    [0.01, "1.0%"],
    [-0.03787, "-3.8%"],
    [0.000813, "0.081%"],
    [0.000802, "0.080%"],
    [0.0000229, "0.0023%"],
  ] as const)("formats share %s as %s", (v, expected) =>
    expect(pct(v)).toBe(expected),
  );
  it("rounds USD to at most three significant digits", () => {
    expect([5.4e9, 679999, 37833, -0.00023458, null].map(usd)).toEqual([
      "$5.4B",
      "$680K",
      "$37.8K",
      "-$0.000235",
      "Unavailable",
    ]);
  });
  it("distinguishes magnitude from signed error", () => {
    expect(pp(-1.86)).toBe("-1.9 pp");
    expect(pp(2, false)).toBe("2.0 pp");
    expect(pp(2)).toBe("+2.0 pp");
    expect(pp(null)).toBe("Unavailable");
  });
  it("uses days for exits and years for older pools", () => {
    expect([0.9, 1, 5.37, 10.22, null].map(days)).toEqual([
      "< 1 day",
      "1.0 day",
      "5.4 days",
      "10 days",
      "Unavailable",
    ]);
    expect([1.2, 364, 365, 1424, null].map(poolAge)).toEqual([
      "1 day",
      "364 days",
      "1.0 year",
      "3.9 years",
      "Unavailable",
    ]);
  });
});
