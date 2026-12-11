import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { parseEdition } from "../lib/read-edition";
import { tickerShare, enrichTickers } from "../scripts/tickers";
import type { Token } from "../lib/schema";
import tickers from "./fixtures/captured/pyth-tickers.json";
import orca from "./fixtures/captured/orca-exchange.json";

describe("ticker volume", () => {
  const venues = new Map([
    ["binance", true],
    ["orca", orca.body.centralized],
  ]);
  it("weights captured USD volume by the exchange flag", () => {
    expect(tickerShare(tickers.body.tickers, venues)).toBeCloseTo(
      967371 / (967371 + 167560),
      12,
    );
    expect(tickerShare(tickers.body.tickers.slice(1), venues)).toBe(0);
    expect(tickerShare(tickers.body.tickers, new Map())).toBeNull();
    expect(tickerShare([], venues)).toBeNull();
    expect(tickerShare([{ converted_volume: { usd: 0 } }], venues)).toBeNull();
    expect(tickerShare([{}, ...tickers.body.tickers], venues)).toBeNull();
  });
  it("withholds partial page results and retains the failed page source", async () => {
    const t = {
      id: "pyth-network",
      grade: "Minimal",
      sources: {},
      reasons: {},
    } as Token;
    const urls: string[] = [];
    await enrichTickers(
      {
        cg: async (url) => {
          urls.push(url);
          const source = {
            provider: "CoinGecko" as const,
            endpoint: "/coins/pyth-network/tickers",
            url,
            fetchedAt: tickers.source.fetchedAt,
          };
          return urls.length === 1
            ? {
                body: { tickers: Array(100).fill(tickers.body.tickers[0]) },
                source,
              }
            : { body: null, source: { ...source, error: "HTTP 503" } };
        },
      },
      [t],
    );
    expect(urls).toHaveLength(2);
    expect(t).toMatchObject({
      cexShare: null,
      tickerCount: null,
      sources: { tickersPage2: { error: "HTTP 503" } },
    });
  });
});

it("migrates only grade values byte-for-byte and loads legacy editions", () => {
  const sample =
    '{ "tokens": [ { "grade" : "Paper", "name": "Paper" }, {"grade":"Thin"} ] }\n';
  const expected = sample.replace('"grade" : "Paper"', '"grade" : "Minimal"');
  expect(parseEdition(sample)).toEqual(JSON.parse(expected));
  fs.mkdirSync(".cache", { recursive: true });
  const dir = fs.mkdtempSync(".cache/test-grades-");
  try {
    fs.mkdirSync(path.join(dir, "data/history"), { recursive: true });
    const files = ["data/snapshot.json", "data/history/earlier.json"].map((f) =>
      path.join(dir, f),
    );
    for (const file of files) fs.writeFileSync(file, sample);
    for (let run = 0; run < 2; run++) {
      execFileSync(
        process.execPath,
        [path.resolve("scripts/migrate-grades.mjs")],
        { cwd: dir },
      );
      for (const file of files)
        expect(fs.readFileSync(file, "utf8")).toBe(expected);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
