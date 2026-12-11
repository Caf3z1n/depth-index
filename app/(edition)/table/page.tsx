import { depthScope } from "@/lib/depth-context";
import { snapshot } from "@/lib/data";
import { ranked } from "@/lib/findings";
import { stamp } from "@/lib/format";
import { row } from "@/components/league";
import { Explorer } from "@/components/explorer";
import { Credit } from "@/components/commons";
export const metadata = { title: "League table" };
export default function Table() {
  const s = snapshot();
  return (
    <>
      <div className="page-title">
        <span className="eyebrow">The index · {stamp(s.at)}</span>
        <h1>League table</h1>
        <p>
          Ranked by the share of circulating market cap sellable on Solana
          within 10% modeled impact. {depthScope}
        </p>
      </div>
      <Explorer rows={ranked(s.tokens).map(row)} />
      <Credit />
      <details className="exclusions">
        <summary>Excluded candidates ({s.excluded.length})</summary>
        <ul>
          {s.excluded.map((t) => (
            <li key={t.id}>
              <a href={t.source.url}>{t.name}</a> · {t.reason}
            </li>
          ))}
        </ul>
      </details>
    </>
  );
}
