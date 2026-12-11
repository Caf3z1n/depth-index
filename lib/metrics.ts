import type { Input } from "../scripts/collect";
import {
  num,
  completedDays,
  parseOhlcv,
  parsePools,
  parseInfo,
  parseTopHolders,
  parseHoldersChart,
  top10Unlabelled,
} from "./shared/parse";
import {
  dropMigratedCurves,
  estimateSale,
  maxSellWithinImpact,
  priceImpact,
  daysToExit,
  riskFlags,
} from "./shared/model";
import type { Chain, Grade, Point, Token } from "./schema";

export const grades: Grade[] = ["Deep", "Solid", "Thin", "Minimal"];
export function grade(share: number | null): Grade | null {
  if (share === null) return null;
  return share >= 0.01
    ? "Deep"
    : share >= 0.001
      ? "Solid"
      : share >= 0.0001
        ? "Thin"
        : "Minimal";
}
export function ratio(a: number | null, b: number | null) {
  return a !== null && b !== null && b > 0 ? a / b : null;
}
export function parseAccount(account: any): Chain | null {
  const parsed = account?.data?.parsed,
    a = parsed?.info;
  if (
    parsed?.type !== "mint" ||
    !/^\d+$/.test(a?.supply ?? "") ||
    !Number.isInteger(a.decimals) ||
    !("mintAuthority" in a) ||
    !("freezeAuthority" in a)
  )
    return null;
  return {
    supply: a.supply,
    decimals: a.decimals,
    mintAuthority: a.mintAuthority,
    freezeAuthority: a.freezeAuthority,
    owner: account.owner,
    program: account.data.program,
  };
}
const day = 86400000;
function points(rows: unknown): Point[] {
  if (!Array.isArray(rows)) return [];
  return rows
    .filter(
      (r) =>
        Array.isArray(r) &&
        Number.isFinite(r[0]) &&
        Number.isFinite(r[1]) &&
        r[1] >= 0,
    )
    .map((r): Point => [r[0], r[1]])
    .sort((a, b) => a[0] - b[0]);
}
export function periodChange(rows: Point[]) {
  const last = rows.at(-1);
  if (!last) return null;
  const target = last[0] - 30 * day;
  const start = rows.reduce((a, b) =>
    Math.abs(b[0] - target) < Math.abs(a[0] - target) ? b : a,
  );
  return Math.abs(start[0] - target) <= day && start[1] > 0
    ? last[1] / start[1] - 1
    : null;
}
export function dailyMean(rows: Point[], n: number, asOf: number) {
  const end = Math.floor(asOf / day) * day;
  const byDay = new Map(rows);
  let sum = 0;
  for (let i = 1; i <= n; i++) {
    const value = byDay.get(end - i * day);
    if (value === undefined) return null;
    sum += value;
  }
  return sum / n;
}
export function compute(x: Input): Token {
  const { candidate: k } = x,
    a = k.market,
    on = x.token.body;
  const asOf = Date.parse(x.pools.source.fetchedAt);
  const sources = {
    market: k.marketSource,
    tags: k.details,
    token: x.token.source,
    rpc: x.rpc.source,
    pools: x.pools.source,
    info: x.info.source,
    holders: x.holders.source,
    holderHistory: x.holdersHistory.source,
    candles: x.candles.source,
    history: x.history.source,
  };
  const reasons: Record<string, string> = {};
  for (const [key, src] of Object.entries(sources))
    if (src.error) reasons[key] = src.error;
  const rawPools = x.pools.body?.data;
  const complete =
    Array.isArray(rawPools) &&
    rawPools.length > 0 &&
    rawPools.every((p) => num(p.attributes?.reserve_in_usd) !== null);
  const { pools, dropped } = dropMigratedCurves(
    complete ? parsePools(x.pools.body, k.mint) : [],
  );
  const usable = complete && pools.some((p) => p.reserveUsd > 0);
  pools.sort((a, b) => b.reserveUsd - a.reserveUsd);
  const liquidity = usable ? pools.reduce((s, p) => s + p.reserveUsd, 0) : null;
  if (!usable)
    reasons.pools ??= "No usable pools with complete, positive reserve data";
  const age = (s: string | null) =>
    s && Number.isFinite(Date.parse(s))
      ? Math.max(0, (asOf - Date.parse(s)) / day)
      : null;
  const ages = pools.map((p) => age(p.createdAt)).filter((n) => n !== null);
  const sell2 = usable ? maxSellWithinImpact(pools, 0.02) : null,
    sell10 = usable ? maxSellWithinImpact(pools, 0.1) : null;
  const impact100 = usable ? priceImpact(100000, pools) : null;
  const info = parseInfo(x.info.body);
  const holderRows = parseTopHolders(x.holders.body);
  const unlabelled = holderRows.filter((h) => !h.label).length;
  const validHolders = x.holders.body?.data?.attributes?.holders?.every(
    (h: any) => num(h.percentage) !== null,
  );
  const holderShare =
    validHolders && unlabelled >= 10 ? top10Unlabelled(holderRows) : null;
  if (holderShare === null)
    reasons.holders ??=
      "Fewer than ten unlabelled addresses with reported percentages";
  const holderHistory = points(
    parseHoldersChart(x.holdersHistory.body).map((h) => [
      Date.parse(h.date),
      h.holders,
    ]),
  );
  const capHistory = points(x.history.body?.market_caps),
    totalVolumeHistory = points(x.history.body?.total_volumes);
  const candlesTime = Date.parse(x.candles.source.fetchedAt);
  const candles = completedDays(parseOhlcv(x.candles.body), candlesTime);
  const onchainHistory = points(
    candles.map((r) => [r.ts * 1000, r.volumeUsd]),
  ).slice(-30);
  const avg7 = dailyMean(onchainHistory, 7, candlesTime),
    avg30 = dailyMean(onchainHistory, 30, candlesTime);
  if (avg7 === null || avg30 === null)
    reasons.candles ??=
      "Daily candle coverage is incomplete for the selected window";
  const chain = parseAccount(x.rpc.body);
  if (!chain) reasons.rpc ??= "RPC returned no parsed mint account";
  if (!on) reasons.token ??= "Token absent from batch response";
  const share = ratio(sell10, a.market_cap);
  const exit = avg7 !== null ? daysToExit(a.market_cap * 0.01, avg7) : null;
  if (exit === Infinity)
    reasons.exitDays =
      "Zero seven-day average volume; no finite exit at this participation rate";
  const split = usable
    ? estimateSale(100000, pools).allocations.map((p) => ({
        name: p.pool.name,
        dex: p.pool.dex,
        address: p.pool.address,
        sold: p.sellUsd,
        out: p.receiveUsd,
      }))
    : [];
  const maxSize = Math.max(100000, (sell10 ?? 0) * 2);
  const curve = usable
    ? Array.from({ length: 32 }, (_, i): Point => {
        const size = maxSize * (i / 31) ** 2;
        return [size, priceImpact(size, pools)];
      })
    : [];
  const flags = riskFlags({
    pools,
    info: x.info.body
      ? {
          ...info,
          top10Pct: holderShare,
          top10Source: "top-holders-unlabelled",
        }
      : null,
    positionUsd: 100000,
    dailyVolumes: null,
    topPool24hVolume: null,
    now: new Date(asOf),
  }).filter(
    (f) =>
      f.id !== "no-pools" || (Array.isArray(rawPools) && rawPools.length === 0),
  );
  const vol = num(on?.volume_usd?.h24),
    trend = ratio(avg7, avg30);
  return {
    id: k.id,
    mint: k.mint,
    name: a.name,
    symbol: a.symbol.toUpperCase(),
    rank: num(a.market_cap_rank),
    image: a.image ?? null,
    tags: k.tags,
    discovery: k.discovery,
    multiChain: k.multiChain,
    cap: a.market_cap,
    fdv: num(a.fully_diluted_valuation),
    circulating: num(a.circulating_supply),
    supply: num(a.total_supply),
    volume: num(a.total_volume),
    spot: num(on?.price_usd),
    decimals: num(on?.decimals),
    cgMint: info.mintAuthority,
    cgFreeze: info.freezeAuthority,
    chain,
    pools,
    dropped,
    liquidity,
    poolCount: usable ? pools.length : null,
    deepestShare: ratio(pools[0]?.reserveUsd ?? null, liquidity),
    deepestAge: age(pools[0]?.createdAt ?? null),
    oldestAge: ages.length ? Math.max(...ages) : null,
    sell2,
    sell10,
    share2: ratio(sell2, a.market_cap),
    share,
    grade: grade(share),
    impact100,
    over10: impact100 === null ? null : impact100 > 0.1,
    chainVolume: vol,
    volumeShare: ratio(vol, num(a.total_volume)),
    avg7,
    avg30,
    volumeTrend: trend === null ? null : trend - 1,
    exitDays: exit !== null && Number.isFinite(exit) ? exit : null,
    holders: info.holdersCount,
    holderShare,
    unlabelled,
    holderChange: periodChange(holderHistory),
    holderWindow: holderHistory.length
      ? (holderHistory.at(-1)![0] - holderHistory[0][0]) / day
      : null,
    capChange: periodChange(capHistory),
    capHistory,
    totalVolumeHistory,
    onchainHistory,
    holderHistory,
    curve,
    split,
    flags,
    quotes: [],
    sources,
    reasons,
  };
}
