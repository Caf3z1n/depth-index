import { readFile } from "node:fs/promises";
import { parseEdition } from "../lib/read-edition";
import { atomic, Collector } from "./source";
import { withEditionLock } from "./edition-lock";
import { enrichTickers } from "./tickers";

withEditionLock(async () => {
  if (!process.env.COINGECKO_API_KEY) throw Error("Missing COINGECKO_API_KEY");
  const file = "data/snapshot.json";
  const edition = parseEdition(await readFile(file, "utf8"));
  const c = new Collector(".cache/venue-" + edition.started.replace(/:/g, "-"));
  await c.open();
  const before = c.calls.CoinGecko ?? 0;
  const sources = await enrichTickers(c, edition.tokens);
  edition.sources = edition.sources
    .filter((s) => !s.endpoint.startsWith("/exchanges/"))
    .concat(sources);
  const total = c.calls.CoinGecko ?? 0;
  const added =
    edition.tickerEnrichmentCalls === undefined ? total : total - before;
  edition.calls.CoinGecko += added;
  edition.tickerEnrichmentCalls = (edition.tickerEnrichmentCalls ?? 0) + added;
  await atomic(file, edition);
  console.log(
    "Exchange and ticker network attempts this run:",
    total - before,
    "· cumulative enrichment attempts:",
    edition.tickerEnrichmentCalls,
  );
}).catch((e) => {
  console.error(e instanceof Error ? e.message : "Enrichment failed");
  process.exitCode = 1;
});
