import type { Source, Token } from "../lib/schema";
import { mapLimit, type Collector } from "./source";

interface Ticker {
  market?: { identifier?: string };
  converted_volume?: { usd?: number };
}

export function tickerShare(rows: Ticker[], venues: Map<string, boolean>) {
  let total = 0,
    centralized = 0;
  for (const row of rows) {
    const usd = row?.converted_volume?.usd;
    if (typeof usd !== "number" || !Number.isFinite(usd) || usd < 0)
      return null;
    if (usd === 0) continue;
    const kind = venues.get(row.market?.identifier ?? "");
    if (kind === undefined) return null;
    total += usd;
    if (kind) centralized += usd;
  }
  return total > 0 ? centralized / total : null;
}

export async function enrichTickers(c: Pick<Collector, "cg">, tokens: Token[]) {
  const selected = tokens.filter(
    (t) => t.grade === "Minimal" || t.grade === "Thin",
  );
  const pages = await mapLimit(selected, 4, async (t) => {
    const rows: Ticker[] = [];
    const seen = new Set<string>();
    t.cexShare = null;
    t.tickerCount = null;
    delete t.reasons.tickers;
    for (const key of Object.keys(t.sources)) {
      if (/^tickersPage\d+$/.test(key)) delete t.sources[key];
    }
    for (let page = 1; ; page++) {
      const { source, body } = await c.cg(
        "/coins/" +
          encodeURIComponent(t.id) +
          "/tickers?include_exchange_logo=false&depth=false&page=" +
          page,
      );
      t.sources[page === 1 ? "tickers" : "tickersPage" + page] = source;
      if (!Array.isArray(body?.tickers)) {
        t.reasons.tickers = source.error ?? "Ticker page unavailable";
        return [];
      }
      const fresh = body.tickers.filter((row: Ticker) => {
        const signature = JSON.stringify(row);
        if (seen.has(signature)) return false;
        seen.add(signature);
        return true;
      });
      rows.push(...fresh);
      if (body.tickers.length < 100) break;
      if (!fresh.length) {
        t.reasons.tickers = "Ticker pagination repeated a full page";
        return [];
      }
    }
    t.tickerCount = rows.length;
    return rows;
  });
  const ids = new Set(
    pages
      .flat()
      .flatMap((r) => (r?.market?.identifier ? [r.market.identifier] : [])),
  );
  const venues = new Map<string, boolean>();
  const sources: Source[] = await mapLimit([...ids].sort(), 4, async (id) => {
    const { source, body } = await c.cg("/exchanges/" + encodeURIComponent(id));
    if (typeof body?.centralized === "boolean")
      venues.set(id, body.centralized);
    return source;
  });
  for (const [i, t] of selected.entries()) {
    t.cexShare = tickerShare(pages[i], venues);
    if (t.cexShare === null)
      t.reasons.tickers ??=
        "No complete, classified positive USD ticker volume";
  }
  return sources;
}
