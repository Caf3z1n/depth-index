import { validationSummary } from "./validation";
import { depthScope, venueContext } from "./depth-context";
import { grades } from "./metrics";
import { findings, ranked, categoryMedians } from "./findings";
import { date, pct, usd, pp, cgText, cgURL, gtText, gtURL } from "./format";
import type { Prior, Snapshot } from "./schema";
export interface Section {
  title: string;
  lines: string[];
  table?: { headers: string[]; rows: string[][] };
}
export const MOVER_CAP = 5_000_000;
export const MOVER_VOLUME = 25_000;
export const RANKING_CAP = 50_000_000;
export function eligibleMover(t: Snapshot["tokens"][number]) {
  return t.cap >= MOVER_CAP && t.avg7 !== null && t.avg7 >= MOVER_VOLUME;
}
export function report(s: Snapshot, prior: Prior | null) {
  const sections: Section[] = [];
  sections.push({
    title: "Which moves qualify",
    lines: [
      "Movers need at least " +
        usd(MOVER_CAP) +
        " in circulating market cap and " +
        usd(MOVER_VOLUME) +
        " in average daily Solana DEX volume over the last seven complete days.",
    ],
  });
  if (prior) {
    const prev = new Map(prior.tokens.map((t) => [t.mint, t]));
    const matched = s.tokens.flatMap((t) => {
      const p = prev.get(t.mint);
      return p ? [{ t, p }] : [];
    });
    const movers = matched
      .filter(
        ({ p, t }) =>
          eligibleMover(t) &&
          p.share !== null &&
          t.share !== null &&
          t.share !== p.share,
      )
      .map(({ p, t }) => ({ t, delta: (t.share! - p.share!) * 100 }))
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
      .slice(0, 5);
    sections.push({
      title: "Changes since " + date(prior.at),
      lines: movers.length
        ? movers.map(
            ({ t, delta }) =>
              t.name +
              " moved " +
              pp(delta) +
              " to " +
              pct(t.share) +
              " sellable share.",
          )
        : ["No qualifying change in sellable share."],
    });
    const reserves = matched
      .filter(
        ({ p, t }) =>
          eligibleMover(t) &&
          p.liquidity !== null &&
          t.liquidity !== null &&
          p.liquidity !== t.liquidity,
      )
      .map(({ p, t }) => ({ t, delta: t.liquidity! - p.liquidity! }))
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
      .slice(0, 5);
    sections.push({
      title: "Pool reserve movements",
      lines: reserves.length
        ? reserves.map(
            ({ t, delta }) =>
              t.name + " changed by " + usd(delta) + " in listed reserves.",
          )
        : ["No qualifying change in listed reserves."],
    });
    const fresh = s.tokens.filter((t) => !prev.has(t.mint));
    const changes = matched.filter(
      ({ p, t }) => p.grade && t.grade && p.grade !== t.grade,
    );
    sections.push(
      {
        title: "New entrants",
        lines: fresh.length
          ? fresh.map((t) => t.name + " (" + t.symbol + ")")
          : ["No new entrants."],
      },
      {
        title: "Solana DEX depth grade changes",
        lines: changes.length
          ? changes.map(
              ({ p, t }) =>
                t.name +
                " moved from " +
                p.grade +
                " to " +
                t.grade +
                "." +
                (t.cexShare == null
                  ? ""
                  : " " + venueContext(t.cexShare) + "."),
            )
          : ["No grade changes among comparable mints."],
      },
    );
  } else {
    sections.push({
      title: "First edition",
      lines: [
        "This is the first Solana-native edition. CoinGecko provides no historical pool reserves here. Depth movers, new entrants and grade changes need a prior edition. The history below measures market cap and trading volume.",
      ],
    });
    const caps = s.tokens
      .filter((t) => eligibleMover(t) && t.capChange !== null)
      .sort((a, b) => Math.abs(b.capChange!) - Math.abs(a.capChange!))
      .slice(0, 4);
    const volumes = s.tokens
      .filter((t) => eligibleMover(t) && t.volumeTrend !== null)
      .sort((a, b) => Math.abs(b.volumeTrend!) - Math.abs(a.volumeTrend!))
      .slice(0, 4);
    sections.push(
      {
        title: "Largest 30-day market-cap moves",
        lines: caps.length
          ? caps.map(
              (t) =>
                t.name +
                " changed " +
                pct(t.capChange) +
                " over the market chart window.",
            )
          : ["Unavailable. Insufficient 30-day history."],
      },
      {
        title: "Changes in trading activity",
        lines: volumes.length
          ? volumes.map(
              (t) =>
                t.name +
                " averaged " +
                usd(t.avg7) +
                " per day this week, " +
                pct(t.volumeTrend) +
                " versus its 30-day mean.",
            )
          : ["Unavailable. Insufficient complete daily volume history."],
      },
    );
  }
  const large = ranked(
    s.tokens.filter((t) => t.share !== null && t.cap >= RANKING_CAP),
  );
  sections.push({
    title: "Solana DEX depth grade distribution",
    lines: [...grades, "Unrated"].map(
      (g) =>
        g + ": " + s.tokens.filter((t) => (t.grade ?? "Unrated") === g).length,
    ),
  });
  for (const [title, rows] of [
    ["Deepest Solana DEX depth", large.slice(0, 5)],
    ["Shallowest Solana DEX depth", [...large].reverse().slice(0, 5)],
  ] as const) {
    sections.push({
      title: title + " among caps of " + usd(RANKING_CAP) + " or more",
      lines: rows.length
        ? rows.map(
            (t) =>
              t.name +
              " · " +
              pct(t.share) +
              " of " +
              usd(t.cap) +
              " sellable at 10% modeled impact (" +
              t.grade +
              ")." +
              (t.cexShare == null ? "" : " " + venueContext(t.cexShare) + "."),
          )
        : ["No rated tokens meet the market-cap threshold."],
    });
  }
  const categories = categoryMedians(s.tokens);
  sections.push(
    {
      title: "Median sellable share by category",
      lines: [
        "Each rated mint counts once per category. Categories can overlap.",
      ],
      table: {
        headers: [
          "Category",
          "Rated mints",
          "Median share at 10% modeled impact",
        ],
        rows: categories.map((c) => [c.label, String(c.count), pct(c.value)]),
      },
    },
    { title: "Jupiter validation", lines: [validationSummary(s.validation)] },
  );
  sections.push({
    title: "Findings",
    lines: findings(s).map((f) => f.headline + " " + f.method),
  });
  sections.push({
    title: "What to watch next edition",
    lines: [
      prior
        ? "Check whether this edition’s reserve changes persist and whether any mint crosses a grade boundary."
        : "The next native edition provides the first comparison of pool reserves. Track changes in Solana pool reserves for the largest caps graded Minimal.",
    ],
  });
  return {
    title: "The weekly depth report",
    scope: depthScope,
    subtitle: date(s.at) + " · " + s.tokens.length + " Solana mints",
    sections,
  };
}
export function reportMarkdown(s: Snapshot, prior: Prior | null) {
  const r = report(s, prior);
  return [
    "# " + r.title,
    r.subtitle,
    r.scope,
    ...r.sections.flatMap((section) => [
      "## " + section.title,
      section.lines.map((l) => "- " + l).join("\n"),
      ...(section.table
        ? [
            [
              section.table.headers,
              section.table.headers.map(() => "---"),
              ...section.table.rows,
            ]
              .map((row) => "| " + row.join(" | ") + " |")
              .join("\n"),
          ]
        : []),
    ]),
    "[" + cgText + "](" + cgURL + ") · [" + gtText + "](" + gtURL + ")",
    "",
  ].join("\n\n");
}
