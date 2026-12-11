import { mkdtemp, rm } from "node:fs/promises";
import path from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { Collector } from "../scripts/source";
import { universe, UniverseUnavailable } from "../scripts/universe";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it("retains safe endpoint failures when the universe cannot be established", async () => {
  const cg = vi.fn(async (endpoint: string) => ({
    source: {
      provider: "CoinGecko" as const,
      endpoint,
      url: "https://api.coingecko.com/api/v3" + endpoint,
      fetchedAt: new Date().toISOString(),
      error: "HTTP 403",
    },
    body: null,
  }));
  const error = await universe({ cg }, 2, 0).catch((e) => e);
  expect(error).toBeInstanceOf(UniverseUnavailable);
  expect(error.sources).toHaveLength(2);
  expect(error.message).toContain("HTTP 403");
});
it("reuses a successful RPC read across restarts without saving private endpoint details", async () => {
  const dir = await mkdtemp(path.resolve(".collector-test-"));
  try {
    vi.stubEnv("SOLANA_RPC_URL", "https://example.test/private-path");
    const fetch = vi.fn(async () => Response.json({ result: { value: [] } }));
    vi.stubGlobal("fetch", fetch);
    const first = new Collector(dir);
    await first.open();
    const result = await first.rpc(["mint"]);
    const resumed = new Collector(dir);
    await resumed.open();
    expect(await resumed.rpc(["mint"])).toEqual(result);
    expect(JSON.stringify(result)).not.toContain("private-path");
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(resumed.calls["Solana RPC"]).toBe(1);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

it("fills the ranked universe after native-chain screening and verifies both discovery sides", async () => {
  const ids = [
    "bridge",
    "unknown",
    "native",
    "stable",
    "staked",
    "wrapper",
    "fund",
    "discovered",
    "foreign",
  ];
  const mint = (id: string) => "A".repeat(31) + (ids.indexOf(id) + 1);
  const markets = ids.map((id, i) => ({ id, name: id, market_cap: 100 - i }));
  const cg = async (endpoint: string) => {
    let body: unknown;
    if (endpoint === "/coins/categories/list")
      body = [{ category_id: "solana-ecosystem" }];
    else if (endpoint.startsWith("/coins/list?"))
      body = ids.map((id) => ({
        id,
        platforms: {
          solana: mint(id),
          ...(["native", "unknown", "bridge", "foreign"].includes(id)
            ? { ethereum: "0x1" }
            : {}),
        },
      }));
    else if (endpoint.includes("category=")) body = markets.slice(0, 7);
    else if (endpoint.includes("ids=")) body = markets.slice(7);
    else if (endpoint.includes("trending_pools"))
      body = {
        data: [
          {
            relationships: {
              base_token: { data: { id: "solana_" + mint("discovered") } },
              quote_token: { data: { id: "solana_" + mint("foreign") } },
            },
          },
        ],
      };
    else if (endpoint.includes("new_pools")) body = { data: [] };
    else {
      const id = endpoint.split("/")[2].split("?")[0];
      body = {
        asset_platform_id:
          id === "native"
            ? "solana"
            : ["bridge", "foreign"].includes(id)
              ? "ethereum"
              : null,
        categories:
          id === "wrapper"
            ? ["Bridged-Tokens"]
            : id === "stable"
              ? ["USD Stablecoin"]
              : id === "staked"
                ? ["Solana Liquid Staking Tokens"]
                : [],
      };
    }
    return {
      source: {
        provider: "CoinGecko" as const,
        endpoint,
        url: "https://example.test",
        fetchedAt: "2026-12-01",
      },
      body,
    };
  };
  const u = await universe({ cg }, 2, 2);
  expect(u.selected.map((x) => [x.id, x.discovery])).toEqual([
    ["native", false],
    ["fund", false],
    ["discovered", true],
  ]);
  expect(
    Object.fromEntries(u.excluded.map((x) => [x.id, x.reason])),
  ).toMatchObject({
    bridge: expect.stringContaining("Native chain: ethereum"),
    foreign: expect.stringContaining("Native chain: ethereum"),
    wrapper: expect.stringContaining("Bridged or wrapped"),
    unknown: expect.stringContaining("unknown"),
    stable: expect.stringContaining("Stablecoin"),
    staked: expect.stringContaining("staked SOL"),
  });
});
