import { pp, pct } from "./format";
import { median } from "./shared/model";
import type { Token, Validation } from "./schema";
import { grades } from "./metrics";

export function sample(tokens: Token[], n: number) {
  const groups = grades.map((g) =>
    tokens
      .filter((t) => t.grade === g && (t.sell2 ?? 0) > 0)
      .sort((a, b) => b.cap - a.cap),
  );
  const counts = groups.map(() => 0);
  for (let allocated = 0; allocated < n;) {
    const before = allocated;
    groups.forEach((rows, i) => {
      if (allocated < n && counts[i] < rows.length) {
        counts[i]++;
        allocated++;
      }
    });
    if (allocated === before) break;
  }
  return groups.flatMap((rows, i) =>
    Array.from(
      { length: counts[i] },
      (_, j) => rows[Math.floor(((j + 0.5) * rows.length) / counts[i])],
    ),
  );
}
export function validationStats(tokens: Token[]): Validation {
  const sampled = tokens.filter((t) => t.quotes.length),
    quotes = sampled.flatMap((t) => t.quotes);
  const errors = quotes
    .map((q) => q.errorPP)
    .filter((v): v is number => v !== null && Number.isFinite(v));
  return {
    sampled: sampled.length,
    attempts: quotes.length,
    valid: errors.length,
    tokens: sampled.filter((t) => t.quotes.some((q) => q.errorPP !== null))
      .length,
    mae: median(errors.map(Math.abs)),
    bias: median(errors),
    within: errors.length
      ? errors.filter((v) => Math.abs(v) <= 2).length / errors.length
      : null,
  };
}

export function validationSummary(v: Validation) {
  if (!v.valid)
    return (
      "No comparable Jupiter quotes from " + v.attempts + " sampled sale sizes."
    );
  const direction =
    v.bias === 0 ? "matched" : v.bias! < 0 ? "underestimated" : "overestimated";
  return (
    v.valid +
    " comparable Jupiter quotes from " +
    v.attempts +
    " sale sizes across " +
    v.sampled +
    " sampled mints. Median absolute error was " +
    pp(v.mae, false) +
    " and " +
    pct(v.within) +
    " were within ±2 pp. The model " +
    direction +
    " quoted cost at the median (" +
    pp(v.bias) +
    ")."
  );
}
