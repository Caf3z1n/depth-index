import { depthScope } from "@/lib/depth-context";
import { notFound } from "next/navigation";
import { byMint, mints } from "@/lib/data";
import { pct } from "@/lib/format";
import { Series } from "@/components/charts";
import { Pill } from "@/components/commons";
export const generateStaticParams = mints;
export const dynamicParams = false;
export default async function Embed({
  params,
}: {
  params: Promise<{ mint: string }>;
}) {
  const t = byMint((await params).mint);
  if (!t) notFound();
  return (
    <main className="embed">
      <a
        href={"/token/" + t.mint}
        target="_blank"
        rel="noreferrer"
        className="eyebrow accent"
      >
        Depth Index ↗
      </a>
      <div className="embed-head">
        <h1>{t.name}</h1>
        <div><Pill grade={t.grade} cexShare={t.cexShare} scoped /></div>
      </div>
      <p>{pct(t.share)} of market cap sellable within 10% modeled impact. {depthScope}</p>
      <Series
        points={t.curve}
        x="Sale size (USD)"
        y="Impact"
        title="Solana depth curve"
        reason={t.reasons.pools}
      />
    </main>
  );
}
