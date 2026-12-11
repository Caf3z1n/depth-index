import type { Snapshot, Token } from "./schema";
import { median } from "./shared/model";
import { venuePercent } from "./depth-context";
import { pct } from "./format";
export interface Bar {
  label: string;
  value: number;
  mint?: string;
}
export interface Finding {
  id: string;
  section: string;
  headline: string;
  explanation: string;
  method: string;
  chart: { unit: string; rows: Bar[] };
}
export function ranked(tokens: Token[]) {
  return [...tokens].sort(
    (a, b) => (b.share ?? -1) - (a.share ?? -1) || b.cap - a.cap,
  );
}
export function stress(tokens: Token[]) {
  return [...tokens].sort((a, b) => b.cap - a.cap).slice(0, 100);
}
export function categoryMedians(tokens: Token[]) {
  const groups = new Map<string, number[]>();
  for (const token of tokens) {
    if (token.share === null) continue;
    for (const tag of new Set(token.tags)) {
      const values = groups.get(tag) ?? [];
      values.push(token.share);
      groups.set(tag, values);
    }
  }
  return [...groups]
    .map(([label, values]) => ({
      label,
      count: values.length,
      value: median(values)!,
    }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
}

export function findings(s: Pick<Snapshot, "tokens">): Finding[] {
  const out: Finding[] = [];
  const top = stress(s.tokens),
    tested = top.filter((t) => t.impact100 !== null),
    failed = tested.filter((t) => t.impact100! > 0.1);
  if (tested.length)
    out.push({
      id: "stress",
      section: "The sell test",
      headline:
        failed.length +
        " of " +
        tested.length +
        " measured tokens exceed 10% modeled price impact on a $100K sale.",
      explanation:
        failed.length === 0
          ? "Every measured token stayed within the modeled impact limit for this order size. Larger orders can face a different outcome."
          : "For these tokens, the average modeled sale price falls more than a tenth below spot. The estimate uses the reserves listed for each Solana DEX pool.",
      method:
        "Largest " +
        top.length +
        " caps in this edition. " +
        tested.length +
        " have measurable pool reserves. Each token receives equal weight. Impact excludes fees.",
      chart: {
        unit: "tokens",
        rows: [
          { label: "Over 10%", value: failed.length },
          { label: "Within 10%", value: tested.length - failed.length },
        ],
      },
    });
  const measured = s.tokens.filter((t) => t.share !== null);
  const typical = median(measured.map((t) => t.share!));
  if (typical !== null) {
    const rows = ["Deep", "Solid", "Thin", "Minimal"].map((label) => ({
      label,
      value: measured.filter((t) => t.grade === label).length,
    }));
    out.push({
      id: "grades",
      section: "Market structure",
      headline:
        "For the median rated token, Solana pools could absorb " +
        pct(typical) +
        " of its cap within 10% modeled impact.",
      explanation:
        "This is the spot value of tokens the modeled Solana pools can absorb in one sale. The gap matters when a position is large relative to local reserves.",
      method:
        "Median of " +
        measured.length +
        " measured mints. The denominator is the global circulating market cap.",
      chart: { unit: "tokens", rows },
    });
  }
  const cats = categoryMedians(measured).filter((g) => g.count >= 3);
  if (cats.length >= 2)
    out.push({
      id: "sectors",
      section: "Sector comparison",
      headline:
        cats[0].label +
        " has the highest median modeled sellable share among measured groups at " +
        pct(cats[0].value) +
        ".",
      explanation:
        "Each bar shows the middle token in a group. A higher share means its pools could absorb more of its valuation at the same modeled price impact.",
      method:
        "Groups with at least three measured mints. Category and launchpad memberships may overlap. Ties share the lead.",
      chart: { unit: "% of cap", rows: cats },
    });
  const vol = s.tokens.filter((t) => t.volumeShare !== null),
    v = median(vol.map((t) => t.volumeShare!));
  if (v !== null)
    out.push({
      id: "volume",
      section: "Trading venues",
      headline:
        "Solana DEX volume is " +
        pct(v) +
        " of reported volume for the median token.",
      explanation:
        "An investor comparing exchange activity with an on-chain exit should check where trading happens. The feeds can cover different venues, chains and reporting windows.",
      method:
        vol.length +
        " matched rolling 24h observations. The ratio can exceed 100%. The denominator includes centralized exchanges.",
      chart: {
        unit: "tokens",
        rows: [
          {
            label: "Under 10%",
            value: vol.filter((t) => t.volumeShare! < 0.1).length,
          },
          {
            label: "10–50%",
            value: vol.filter(
              (t) => t.volumeShare! >= 0.1 && t.volumeShare! < 0.5,
            ).length,
          },
          {
            label: "50–100%",
            value: vol.filter(
              (t) => t.volumeShare! >= 0.5 && t.volumeShare! <= 1,
            ).length,
          },
          {
            label: "Over 100%",
            value: vol.filter((t) => t.volumeShare! > 1).length,
          },
        ],
      },
    });
  const minimal = measured
    .filter((t) => t.grade === "Minimal")
    .sort((a, b) => b.cap - a.cap);
  const largest = minimal[0];
  if (largest) {
    const context =
      largest.cexShare != null
        ? " " +
          venuePercent(largest.cexShare) +
          " of its reported ticker volume trades on centralized exchanges."
        : largest.volumeShare !== null
          ? " Solana DEXes account for " +
            pct(largest.volumeShare) +
            " of its reported volume."
          : "";
    out.push({
      id: "minimal",
      section: "Trading depth by venue",
      headline:
        largest.name +
        " has the largest market cap among tokens whose Solana DEX depth grades Minimal." +
        context,
      explanation:
        "For each token shown, a sale worth less than 0.01% of its global circulating cap reaches 10% modeled impact in the listed Solana pools.",
      method:
        "The chart shows up to five tokens, ordered by global circulating cap.",
      chart: {
        unit: "USD cap",
        rows: minimal
          .slice(0, 5)
          .map((t) => ({ label: t.name, value: t.cap, mint: t.mint })),
      },
    });
  }
  const bounds = [0, 1e7, 1e8, 1e9, Infinity];
  const labels = ["Under $10M", "$10M–<$100M", "$100M–<$1B", "$1B and above"];
  const buckets = labels.flatMap((label, i) => {
    const values = measured
      .filter((t) => t.cap >= bounds[i] && t.cap < bounds[i + 1])
      .map((t) => t.share!);
    return values.length >= 3
      ? [{ label, value: median(values)!, count: values.length }]
      : [];
  });
  if (buckets.length >= 2) {
    const low = buckets[0],
      high = buckets[buckets.length - 1];
    const range = (bucket: typeof low) =>
      bucket.label === labels[0]
        ? "caps under $10M"
        : bucket.label === labels[3]
          ? "caps of $1B or more"
          : bucket.label === labels[1]
            ? "caps from $10M to under $100M"
            : "caps from $100M to under $1B";
    out.push({
      id: "cap-buckets",
      section: "Depth by market cap",
      headline:
        "Median modeled sellable share was " +
        pct(low.value) +
        " for " +
        range(low) +
        " and " +
        pct(high.value) +
        " for " +
        range(high) +
        ".",
      explanation:
        "These are the smallest and largest cap groups with enough observations. Their medians describe this edition and do not predict the depth of an individual token.",
      method:
        "At least three rated mints per group. Each token counts once. Sample sizes: " +
        buckets.map((b) => b.label + " (" + b.count + ")").join(", ") +
        ".",
      chart: { unit: "% of cap", rows: buckets },
    });
  }
  return out;
}
