import { Collector, mapLimit, type Source } from "./source";

const groups: Record<string, string> = {
  "solana-ecosystem": "",
  "solana-meme-coins": "Meme",
  "pump-fun": "pump.fun",
  "letsbonk-fun-ecosystem": "letsbonk.fun",
  depin: "DePIN",
  "tokenized-stock": "RWA",
  "xstocks-ecosystem": "RWA",
  launchpad: "Launchpad",
  "artificial-intelligence": "AI",
  "ai-agents": "AI",
  "real-world-assets-rwa": "RWA",
};
export interface Candidate {
  id: string;
  mint: string;
  market: any;
  marketSource: Source;
  tags: string[];
  details: Source;
  categories: string[];
  discovery: boolean;
  multiChain: boolean;
}
export class UniverseUnavailable extends Error {
  constructor(
    message: string,
    readonly sources: Source[],
  ) {
    super(message);
  }
}
export async function universe(
  c: Pick<Collector, "cg">,
  size: number,
  extra: number,
) {
  const sources: Source[] = [];
  const [catalog, list] = await Promise.all([
    c.cg("/coins/categories/list"),
    c.cg("/coins/list?include_platform=true"),
  ]);
  sources.push(catalog.source, list.source);
  if (!Array.isArray(catalog.body) || !Array.isArray(list.body)) {
    const failed = [catalog, list]
      .filter((r) => !Array.isArray(r.body))
      .map((r) => ({
        ...r.source,
        error: r.source.error ?? "Missing catalog rows",
      }));
    throw new UniverseUnavailable(
      failed.map((s) => s.endpoint + " · " + s.error).join(", "),
      failed,
    );
  }
  const platforms = new Map<string, { mint: string; multi: boolean }>();
  const idsByMint = new Map<string, string>();
  for (const row of list.body) {
    const mint = row.platforms?.solana;
    if (mint && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(mint)) {
      platforms.set(row.id, {
        mint,
        multi:
          Object.keys(row.platforms).filter((key) => key.trim()).length > 1,
      });
      idsByMint.set(mint, row.id);
    }
  }
  const markets = new Map<
    string,
    { market: any; source: Source; tags: Set<string> }
  >();
  function add(rows: any[], source: Source, tag: string) {
    for (const row of rows) {
      if (!(row.market_cap > 0) || !platforms.has(row.id)) continue;
      const old = markets.get(row.id);
      if (old) {
        if (tag) old.tags.add(tag);
      } else
        markets.set(row.id, {
          market: row,
          source,
          tags: new Set(tag ? [tag] : []),
        });
    }
  }
  const categories = catalog.body
    .map((x: { category_id: string }) => x.category_id)
    .filter((id: string) => id in groups) as string[];
  // Scan each sorted category until exhaustion or the first page ending in unranked coins.
  await mapLimit(categories, 6, async (id) => {
    for (let page = 1; ; page++) {
      const r = await c.cg(
        "/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&category=" +
          id +
          "&page=" +
          page,
      );
      sources.push(r.source);
      if (!Array.isArray(r.body)) break;
      add(r.body, r.source, groups[id]);
      if (r.body.length < 250 || !(r.body.at(-1)?.market_cap > 0)) break;
    }
  });
  const excluded: {
    id: string;
    name: string;
    mint: string;
    reason: string;
    source: Source;
  }[] = [];
  const selected: Candidate[] = [];
  const checked = new Set<string>();
  const seen = new Set<string>();
  async function inspect(id: string, discovery: boolean) {
    const entry = markets.get(id)!;
    const platform = platforms.get(id)!;
    const details = await c.cg(
      "/coins/" +
        encodeURIComponent(id) +
        "?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false&sparkline=false",
    );
    const cats: string[] =
      details.body?.categories?.filter((s: unknown) => typeof s === "string") ??
      [];
    const names = cats.join("|");
    let reason = "";
    const native = details.body?.asset_platform_id;
    if (!details.body || !Array.isArray(details.body.categories))
      reason =
        "Eligibility unavailable: " +
        (details.source.error ?? "missing categories");
    else if (platform.multi && native !== "solana")
      reason =
        typeof native === "string" && native.trim()
          ? "Native chain: " +
            native +
            ". Its global market cap is not comparable with Solana pool depth."
          : "Native chain unknown. Solana origin could not be verified.";
    else if (cats.some((s) => /stablecoins?$|pegged fiat/i.test(s)))
      reason = "Stablecoin or stablecoin receipt";
    else if (
      /liquid staked sol|solana liquid staking tokens/i.test(names) ||
      /wrapped solana|wrapped sol\b|staked sol\b/i.test(entry.market.name) ||
      id === "solana" ||
      id === "wrapped-solana"
    )
      reason = "Native, wrapped or liquid-staked SOL";
    else if (
      cats.some((category) => /^(bridged|wrapped)[ -]tokens?$/i.test(category))
    )
      reason = "Bridged or wrapped representation of another asset";
    if (reason)
      return {
        excluded: {
          id,
          name: entry.market.name,
          mint: platform.mint,
          reason,
          source: details.source,
        },
      };
    const tags = new Set(entry.tags);
    for (const [pattern, tag] of [
      [/meme/i, "Meme"],
      [/artificial intelligence|ai agents/i, "AI"],
      [/depin/i, "DePIN"],
      [/real.world assets|tokenized stock|xstocks/i, "RWA"],
      [/pump\.fun/i, "pump.fun"],
      [/letsbonk/i, "letsbonk.fun"],
    ] as const)
      if (pattern.test(names)) tags.add(tag);
    return {
      candidate: {
        id,
        mint: platform.mint,
        market: entry.market,
        marketSource: entry.source,
        tags: [...tags].length ? [...tags].sort() : ["Other"],
        details: details.source,
        categories: cats,
        discovery,
        multiChain: platform.multi,
      },
    };
  }
  async function select(ids: string[], limit: number, discovery: boolean) {
    for (let i = 0; i < ids.length && selected.length < limit; i += 6) {
      const batch = ids.slice(i, i + 6).filter((id) => !checked.has(id));
      const rows = await mapLimit(batch, 6, (id) => inspect(id, discovery));
      for (const [index, r] of rows.entries()) {
        if (selected.length >= limit) break;
        checked.add(batch[index]);
        if (r.excluded) excluded.push(r.excluded);
        if (r.candidate && !seen.has(r.candidate.mint)) {
          selected.push(r.candidate);
          seen.add(r.candidate.mint);
        }
      }
    }
  }
  await select(
    [...markets.keys()].sort(
      (a, b) =>
        markets.get(b)!.market.market_cap - markets.get(a)!.market.market_cap,
    ),
    size,
    false,
  );
  if (extra) {
    const discoveryIds = new Set<string>();
    for (const feed of ["trending_pools", "new_pools"]) {
      const r = await c.cg("/onchain/networks/solana/" + feed);
      sources.push(r.source);
      for (const p of r.body?.data ?? [])
        for (const side of ["base_token", "quote_token"]) {
          const id = idsByMint.get(
            p.relationships?.[side]?.data?.id?.replace(/^solana_/, ""),
          );
          if (id && !checked.has(id)) discoveryIds.add(id);
        }
    }
    if (discoveryIds.size) {
      const r = await c.cg(
        "/coins/markets?vs_currency=usd&per_page=250&ids=" +
          [...discoveryIds].map(encodeURIComponent).join(","),
      );
      sources.push(r.source);
      if (Array.isArray(r.body)) {
        add(r.body, r.source, "");
        await select(
          r.body.map((x: any) => x.id).filter((id: string) => markets.has(id)),
          size + extra,
          true,
        );
      }
    }
  }
  return { selected, excluded, sources };
}
