import { describe, expect, it } from "vitest";
import {
  compute,
  dailyMean,
  grade,
  parseAccount,
  periodChange,
} from "../lib/metrics";
import type { Input } from "../scripts/collect";
import type { ResponseData } from "../scripts/source";
import { findings, ranked } from "../lib/findings";
import { report, reportMarkdown } from "../lib/report";
import { sample, validationStats } from "../lib/validation";
import type { Snapshot, Token, Point } from "../lib/schema";
import rpcFixture from "./fixtures/captured/mint-accounts.json";
import holderFixture from "./fixtures/captured/holders.json";
import holderHistory from "./fixtures/captured/holdersHistory.json";
import marketChart from "./fixtures/captured/history.json";
import { parseTopHolders, parseHoldersChart } from "../lib/shared/parse";
import { cgURL, gtURL } from "../lib/format";

const at = "2026-12-11T12:00:00Z",
  day = 86400000;
const src = {
  provider: "CoinGecko",
  endpoint: "/test",
  url: "https://example.test",
  fetchedAt: at,
} as const;
function response(body: unknown): ResponseData {
  return { source: src, body };
}
const input: Input = {
  candidate: {
    id: "example",
    mint: "SAMPLE",
    market: {
      name: "Specimen",
      symbol: "SP",
      market_cap: 1e7,
      total_volume: 1000,
    },
    tags: ["AI"],
    multiChain: false,
    discovery: false,
    marketSource: src,
    details: src,
    categories: [],
  },
  token: response({ volume_usd: { h24: 500 } }),
  pools: response({
    data: [
      {
        attributes: {
          address: "pool",
          name: "Example / USDC",
          reserve_in_usd: "1800000",
          pool_created_at: "2026-12-01T12:00:00Z",
        },
        relationships: { dex: { data: { id: "orca" } } },
      },
    ],
  }),
  rpc: response(null),
  info: response(null),
  candles: response({
    data: {
      attributes: {
        ohlcv_list: Array.from({ length: 31 }, (_, i) => [
          (Date.UTC(2026, 11, 11) / day - i) * 86400,
          0,
          0,
          0,
          1,
          i === 0 ? 1e8 : 100000,
        ]),
      },
    },
  }),
  history: response(marketChart),
  holders: response(holderFixture),
  holdersHistory: response(holderHistory),
};
function edition(tokens: Token[]): Snapshot {
  return {
    version: 1,
    at,
    started: at,
    config: { size: tokens.length, extra: 0, validation: 0 },
    tokens,
    validation: validationStats(tokens),
    excluded: [],
    sources: [],
    calls: {},
  };
}
describe("metrics and captured provider formats", () => {
  it("normalizes parsed SPL accounts without rounding the raw supply", () => {
    const r = rpcFixture.result.value[0];
    expect(parseAccount(r)).toMatchObject({
      decimals: 8,
      supply: "10482898822",
      program: "spl-token",
    });
    expect(parseAccount(null)).toBeNull();
  });
  it("reads captured holder rankings, chronology and market-cap pairs", () => {
    expect(parseTopHolders(holderFixture)[0].percentage).toBe(36.2495);
    expect(parseHoldersChart(holderHistory)[0]).toEqual({
      date: "2026-11-14",
      holders: 7843,
    });
    expect(compute(input).capHistory[0]).toEqual(marketChart.market_caps[0]);
  });
  it("uses half-reserve depth and excludes today from exit capacity", () => {
    const t = compute(input);
    expect(t.sell10).toBeCloseTo(100000, 3);
    expect(t.share).toBeCloseTo(0.01, 8);
    expect(t.impact100).toBeCloseTo(0.1, 7);
    expect(t.deepestAge).toBe(10);
    expect(t.avg7).toBe(100000);
    expect(t.exitDays).toBe(10);
    expect(t.volumeShare).toBe(0.5);
    expect(t.split[0].sold).toBe(100000);
  });
  it("keeps failed pools ungraded and retains their source reason", () => {
    const t = compute({
      ...input,
      pools: { source: { ...src, error: "HTTP 403" }, body: null },
    });
    expect(t.grade).toBeNull();
    expect(t.over10).toBeNull();
    expect(t.reasons.pools).toBe("HTTP 403");
  });
  it("leaves mints with only zero-reserve pools unrated", () => {
    const empty = compute({
      ...input,
      pools: response({ data: [{ attributes: { reserve_in_usd: "0" } }] }),
    });
    expect(empty.grade).toBeNull();
    expect(empty.share).toBeNull();
    expect(empty.reasons.pools).toContain("No usable pools");
  });
  it("requires calendar coverage for averages and changes", () => {
    const points: Point[] = [
      [0, 5],
      [day, 7],
      [30 * day, 10],
    ];
    expect(periodChange(points)).toBe(1);
    expect(periodChange(points.slice(0, 2))).toBeNull();
    expect(dailyMean(points, 7, 31 * day)).toBeNull();
  });
  it.each([
    [null, null],
    [0, "Minimal"],
    [0.00009999, "Minimal"],
    [0.0001, "Thin"],
    [0.001, "Solid"],
    [0.01, "Deep"],
  ] as const)("grades %s as %s", (share, g) => expect(grade(share)).toBe(g));
});
describe("publication from a synthetic edition", () => {
  const base = compute(input);
  const tokens = [
    {
      ...base,
      name: "A",
      mint: "a",
      share: 0.002,
      grade: grade(0.002),
      over10: true,
      impact100: 0.13,
    },
    {
      ...base,
      name: "B",
      mint: "b",
      share: 0.00001,
      grade: grade(0.00001),
      over10: false,
      impact100: 0.01,
    },
    {
      ...base,
      name: "C",
      mint: "c",
      share: null,
      grade: null,
      over10: null,
      impact100: null,
    },
  ];
  const s = edition(tokens);
  it("changes its headline and counts only observed rows", () => {
    expect(findings(s)[0].headline).toContain("1 of 2");
    expect(findings(edition(tokens.slice(1)))[0].headline).toContain("0 of 1");
    expect(findings(edition([]))).toEqual([]);
    expect(ranked(tokens).map((t) => t.name)).toEqual(["A", "B", "C"]);
  });
  it("names the largest Minimal cap and uses measured venue context in finding five", () => {
    const minimal = {
      ...tokens[1],
      name: "Pyth Network",
      cap: 100,
      cexShare: 0.9748,
      volumeShare: 0.028,
    };
    const headline = (t: Token) =>
      findings(
        edition(
          [tokens[1], t].map((r, i) => ({ ...r, cap: i === 0 ? 1 : r.cap })),
        ),
      ).find((f) => f.id === "minimal")?.headline;
    const title =
      "Pyth Network has the largest market cap among tokens whose Solana DEX depth grades Minimal.";
    expect(headline(minimal)).toBe(
      title +
        " 97.5% of its reported ticker volume trades on centralized exchanges.",
    );
    expect(headline({ ...minimal, cexShare: null })).toBe(
      title + " Solana DEXes account for 2.8% of its reported volume.",
    );
    expect(headline({ ...minimal, cexShare: 0 })).toContain(
      " 0% of its reported ticker volume",
    );
    expect(headline({ ...minimal, cexShare: null, volumeShare: null })).toBe(
      title,
    );
  });
  it("renders first-edition evidence and exact attribution in Markdown", () => {
    const md = reportMarkdown(s, null);
    expect(md).toContain("## First edition");
    expect(md).toContain("[Powered by CoinGecko API](" + cgURL + ")");
    expect(md).toContain(
      "[On-chain data provided by GeckoTerminal](" + gtURL + ")",
    );
    for (const section of report(s, null).sections)
      for (const line of section.lines) expect(md).toContain(line);
  });
  it("pairs by mint and reports entrants, reserve movements and grade changes", () => {
    const md = reportMarkdown(s, {
      at: "2026-12-04T12:00:00Z",
      tokens: [
        { ...tokens[0], grade: "Thin", share: 0.0008, liquidity: 1000000 },
      ],
    });
    expect(md).toContain("A moved from Thin to Solid");
    expect(md).toContain("A moved +0.1 pp");
    expect(md).toContain("## New entrants\n\n- B");
    expect(md).not.toContain("## First edition");
  });
  it("computes cap-bucket medians and omits groups with fewer than three rated mints", () => {
    const caps = [1e6, 2e6, 3e6, 1e7, 1e9, 2e9, 3e9];
    const rows = caps.map((cap, i) => ({ ...base, cap, share: i / 100 }));
    const story = findings(edition(rows)).find((f) => f.id === "cap-buckets");
    expect(story?.chart.rows.map((r) => r.value)).toEqual([0.01, 0.05]);
    expect(story?.headline).toContain("1.0%");
    expect(story?.headline).toContain("5.0%");
    expect(
      findings(edition(rows.slice(1))).some((f) => f.id === "cap-buckets"),
    ).toBe(false);
  });
  it("applies both inclusive mover thresholds in first and comparison editions", () => {
    const rows = [
      [5e6, 25000],
      [5e6 - 1, 25000],
      [5e6, 24999],
      [9e6, null],
    ].map(([cap, avg7], i) => ({
      ...base,
      cap: cap!,
      avg7,
      name: "Case " + i,
      mint: String(i),
      capChange: 10,
      volumeTrend: 10,
    }));
    const current = edition(rows);
    const prev = {
      at,
      tokens: rows.map((t) => ({ ...t, share: 0, liquidity: 0 })),
    };
    for (const [prior, titles] of [
      [
        null,
        ["Largest 30-day market-cap moves", "Changes in trading activity"],
      ],
      [prev, ["Changes since", "Pool reserve movements"]],
    ] as const) {
      for (const title of titles) {
        const lines = report(current, prior).sections.find((v) =>
          v.title.startsWith(title),
        )?.lines;
        expect(lines).toHaveLength(1);
        expect(lines?.[0]).toContain("Case 0");
      }
    }
  });
  it("ranks only measured large caps and includes category sample sizes in markdown", () => {
    const rows = tokens.map((t, i) => ({
      ...t,
      cap: i === 0 ? 50e6 : i === 1 ? 49e6 : 60e6,
    }));
    const current = edition(rows);
    const rankings = report(current, null).sections.filter((v) =>
      /^(Deepest|Shallowest) Solana DEX depth/.test(v.title),
    );
    expect(rankings).toHaveLength(2);
    for (const section of rankings) {
      expect(section.lines).toHaveLength(1);
      expect(section.lines[0]).toMatch(/^A ·/);
    }
    expect(reportMarkdown(current, null)).toContain("| AI | 2 |");
  });
  it("samples distinct mints by grade and excludes failed quotes from error stats", () => {
    expect(
      sample(tokens, 2)
        .map((t) => t.mint)
        .sort(),
    ).toEqual(["a", "b"]);
    const q = {
      case: "2% size",
      size: 100,
      raw: "100",
      spot: 1,
      usdcSpot: 1,
      output: 99,
      model: 0.02,
      observed: 0.01,
      errorPP: 1,
      source: src,
      spotSource: src,
      reason: null,
    } as const;
    expect(
      validationStats([
        { ...base, quotes: [q, { ...q, errorPP: null, reason: "HTTP 400" }] },
      ]),
    ).toMatchObject({
      attempts: 2,
      valid: 1,
      sampled: 1,
      mae: 1,
      within: 1,
      bias: 1,
    });
  });
});
