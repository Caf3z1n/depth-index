import "server-only";
import fs from "node:fs";
import path from "node:path";
import { cache } from "react";
import type { Prior, Source, Snapshot } from "./schema";
import { parseEdition } from "./read-edition";
const folder = path.join(process.cwd(), "data");
export const snapshot = cache((): Snapshot =>
  parseEdition(fs.readFileSync(path.join(folder, "snapshot.json"), "utf8")),
);
// The legacy cross-chain edition is retained on disk but uses a different universe.
const editions = cache(() =>
  fs
    .readdirSync(path.join(folder, "history"))
    .filter(
      (name) =>
        name.endsWith(".json") &&
        name <= snapshot().started.replace(/:/g, "-") + ".json",
    )
    .sort()
    .map((name): Snapshot =>
      parseEdition(fs.readFileSync(path.join(folder, "history", name), "utf8")),
    )
    .filter((edition) => edition.version === snapshot().version),
);
export const previous = cache(
  (): Prior | null =>
    editions()
      .filter((edition) => edition.started < snapshot().started)
      .at(-1) ?? null,
);
const liquiditySeries = cache(() => {
  const result = new Map<string, [number, number][]>();
  for (const s of editions()) {
    for (const t of s.tokens)
      if (t.liquidity !== null) {
        const series = result.get(t.mint) ?? [];
        series.push([Date.parse(s.at), t.liquidity]);
        result.set(t.mint, series);
      }
  }
  return result;
});
export const reserveHistory = (mint: string) =>
  liquiditySeries().get(mint) ?? [];
export const mints = () => snapshot().tokens.map(({ mint }) => ({ mint }));
export const byMint = (mint: string) =>
  snapshot().tokens.find((t) => t.mint === mint);

export function latestFailure(): {
  at: string;
  reason: string;
  sources: Source[];
} | null {
  const file = path.join(folder, "refresh-failure.json");
  if (!fs.existsSync(file)) return null;
  const status = JSON.parse(fs.readFileSync(file, "utf8"));
  return status.at > snapshot().at ? status : null;
}
