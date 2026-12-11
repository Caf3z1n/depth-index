import Link from "next/link";
import type { Token } from "@/lib/schema";
import { Pill } from "./commons";
import { usd, pct } from "@/lib/format";
export type Row = Pick<
  Token,
  | "mint"
  | "name"
  | "symbol"
  | "cap"
  | "sell10"
  | "share"
  | "impact100"
  | "cexShare"
  | "grade"
  | "tags"
>;
export function row(t: Token): Row {
  const {
    mint,
    name,
    symbol,
    cap,
    sell10,
    share,
    impact100,
    grade,
    cexShare,
    tags,
  } = t;
  return {
    mint,
    name,
    symbol,
    cap,
    sell10,
    share,
    impact100,
    grade,
    cexShare,
    tags,
  };
}
export const columns = [
  ["name", "Token"],
  ["cap", "Market cap"],
  ["sell10", "Sellable at 10%"],
  ["share", "Share of cap"],
  ["impact100", "$100k impact"],
  ["grade", "Solana DEX depth"],
] as const;
export type SortKey = (typeof columns)[number][0];
export function League({
  rows,
  onSort,
  sort,
  desc,
}: {
  rows: Row[];
  onSort?: (k: SortKey) => void;
  sort?: SortKey;
  desc?: boolean;
}) {
  return (
    <div className="scroll">
      <table className="league">
        <thead>
          <tr>
            {columns.map(([key, name]) => (
              <th
                key={key}
                aria-sort={
                  sort === key ? (desc ? "descending" : "ascending") : undefined
                }
              >
                {onSort ? (
                  <button onClick={() => onSort(key)}>
                    {name}
                    {sort === key ? (desc ? " ↓" : " ↑") : ""}
                  </button>
                ) : (
                  name
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => (
            <tr key={t.mint}>
              <th>
                <Link href={"/token/" + t.mint}>{t.name}</Link>
                <small>{t.symbol}</small>
              </th>
              <td>{usd(t.cap)}</td>
              <td>{usd(t.sell10)}</td>
              <td className="accent">{pct(t.share)}</td>
              <td>{pct(t.impact100)}</td>
              <td>
                <Pill
                  grade={t.grade}
                  cexShare={(t.cexShare ?? 0) >= 0.5 ? t.cexShare : null}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
