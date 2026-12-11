import { sample } from "../lib/validation";
import type { Token, Quote } from "../lib/schema";
import { num } from "../lib/shared/parse";
import { estimateSale } from "../lib/shared/model";
import { Collector } from "./source";

const usdc = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export async function validate(c: Collector, tokens: Token[], n: number) {
  for (const t of sample(tokens, n)) {
    const basis = await c.cg(
      "/onchain/networks/solana/tokens/multi/" + t.mint + "," + usdc,
    );
    const attrs = (mint: string) =>
      basis.body?.data?.find((d: any) => d.attributes?.address === mint)
        ?.attributes;
    const spot = num(attrs(t.mint)?.price_usd),
      usdcSpot = num(attrs(usdc)?.price_usd);
    const decimals = t.chain?.decimals ?? num(attrs(t.mint)?.decimals);
    for (const [label, size] of [
      ["2% size", t.sell2!],
      ["$100k", 100000],
    ] as const) {
      const q: Quote = {
        case: label,
        size,
        raw: null,
        spot,
        usdcSpot,
        output: null,
        model: null,
        observed: null,
        errorPP: null,
        source: null,
        spotSource: basis.source,
        reason: null,
      };
      t.quotes.push(q);
      if (
        !spot ||
        !usdcSpot ||
        decimals === null ||
        !Number.isInteger(decimals) ||
        decimals < 0 ||
        decimals > 30
      ) {
        q.reason =
          basis.source.error ?? "Spot price or token decimals unavailable";
        continue;
      }
      const raw = BigInt(Math.floor((size / spot) * 10 ** decimals));
      q.raw = raw.toString();
      q.size = (Number(raw) / 10 ** decimals) * spot;
      if (raw < 1n || raw > 18446744073709551615n) {
        q.reason = "Amount outside the SPL raw-unit range";
        continue;
      }
      q.model = estimateSale(q.size, t.pools).costPct;
      const r = await c.quote(
        new URLSearchParams({
          inputMint: t.mint,
          outputMint: usdc,
          amount: q.raw,
          slippageBps: "50",
          swapMode: "ExactIn",
        }),
      );
      q.source = r.source;
      if (
        r.source.error ||
        r.body?.inputMint !== t.mint ||
        r.body?.outputMint !== usdc ||
        r.body?.inAmount !== q.raw ||
        !(Number(r.body?.outAmount) > 0)
      ) {
        q.reason = r.source.error ?? "No matching ExactIn quote returned";
        continue;
      }
      q.output = (Number(r.body.outAmount) / 1e6) * usdcSpot;
      q.observed = 1 - q.output / q.size;
      q.errorPP = (q.model - q.observed) * 100;
    }
  }
}
