import { mkdir, readFile, writeFile } from "node:fs/promises";
import { Collector, atomic, mapLimit, type ResponseData } from "./source";
import { UniverseUnavailable, universe, type Candidate } from "./universe";
export function setting(
  key: string,
  fallback: number,
  min: number,
  max: number,
) {
  const n = Number(process.env[key] ?? fallback);
  if (!Number.isInteger(n) || n < min || n > max)
    throw Error(key + " must be an integer between " + min + " and " + max);
  return n;
}
export async function session() {
  if (!process.env.COINGECKO_API_KEY)
    throw Error("COINGECKO_API_KEY is required for refresh.");
  if (
    process.env.COINGECKO_PLAN &&
    !["pro", "demo"].includes(process.env.COINGECKO_PLAN)
  )
    throw Error("Invalid COINGECKO_PLAN");
  if (
    process.env.COINGECKO_RATE_PER_MIN &&
    !(Number(process.env.COINGECKO_RATE_PER_MIN) > 0)
  )
    throw Error("Invalid COINGECKO_RATE_PER_MIN");
  const size = setting("UNIVERSE_SIZE", 150, 1, 180),
    extra = setting("DISCOVERY_LIMIT", 30, 0, 30),
    validation = setting("VALIDATION_SIZE", 40, 0, 40);
  const config = [
    "native-v2",
    size,
    extra,
    validation,
    process.env.COINGECKO_PLAN || "pro",
  ].join("-");
  await mkdir(".cache", { recursive: true });
  let pending: { started: string; config: string } | null = null;
  try {
    pending = JSON.parse(await readFile(".cache/pending.json", "utf8"));
  } catch {}
  if (
    pending?.config !== config ||
    Date.now() - Date.parse(pending.started) > 6 * 3600_000
  ) {
    pending = { config, started: new Date().toISOString() };
    await atomic(".cache/pending.json", pending);
  }
  const c = new Collector(".cache/" + pending.started.replace(/:/g, "-"));
  await c.open();
  return { c, size, extra, validation, started: pending.started };
}
export interface Input {
  candidate: Candidate;
  token: ResponseData;
  rpc: ResponseData;
  pools: ResponseData;
  info: ResponseData;
  holders: ResponseData;
  holdersHistory: ResponseData;
  candles: ResponseData;
  history: ResponseData;
}
export async function collect(s: Awaited<ReturnType<typeof session>>) {
  const { c } = s;
  const u = await universe(c, s.size, s.extra);
  console.log(
    "Universe:",
    u.selected.length,
    "eligible mints;",
    u.excluded.length,
    "excluded candidates.",
  );
  if (!u.selected.length)
    throw new UniverseUnavailable(
      "No verified eligible market caps.",
      [...u.sources, ...u.excluded.map((e) => e.source)].filter((s) => s.error),
    );
  const multi = new Map<string, ResponseData>(),
    rpc = new Map<string, ResponseData>();
  for (let i = 0; i < u.selected.length; i += 30) {
    const mints = u.selected.slice(i, i + 30).map((t) => t.mint);
    const [t, r] = await Promise.all([
      c.cg("/onchain/networks/solana/tokens/multi/" + mints.join(",")),
      c.rpc(mints),
    ]);
    for (const [j, mint] of mints.entries()) {
      const token = t.body?.data?.find(
        (d: any) => d.attributes?.address === mint,
      );
      const account = r.body?.result?.value?.[j];
      multi.set(mint, { source: t.source, body: token?.attributes ?? null });
      rpc.set(mint, { source: r.source, body: account ?? null });
    }
    if (i === 0 && r.body?.result) await fixture("mint-accounts", r.body);
  }
  let completed = 0;
  const inputs = await mapLimit(u.selected, 6, async (candidate, i) => {
    const root = "/onchain/networks/solana/tokens/" + candidate.mint;
    const pools = await c.cg(root + "/pools");
    const info = await c.cg(root + "/info");
    const holders = await c.cg(root + "/top_holders?holders=20");
    const holdersHistory = await c.cg(root + "/holders_chart?days=30");
    const candles = await c.cg(
      root + "/ohlcv/day?limit=31&include_empty_intervals=true",
    );
    const history = await c.cg(
      "/coins/" +
        candidate.id +
        "/market_chart?vs_currency=usd&days=30&interval=daily",
    );
    if (i === 0)
      for (const [name, r] of Object.entries({
        holders,
        holdersHistory,
        history,
      }))
        if (r.body) await fixture(name, r.body);
    completed++;
    if (completed % 30 === 0)
      console.log("Collected", completed, "/", u.selected.length);
    return {
      candidate,
      token: multi.get(candidate.mint)!,
      rpc: rpc.get(candidate.mint)!,
      pools,
      info,
      holders,
      holdersHistory,
      candles,
      history,
    };
  });
  return { inputs, excluded: u.excluded, sources: u.sources };
}
async function fixture(name: string, data: unknown) {
  await mkdir("tests/fixtures/captured", { recursive: true });
  try {
    await writeFile(
      "tests/fixtures/captured/" + name + ".json",
      JSON.stringify(data),
      { flag: "wx" },
    );
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
  }
}
