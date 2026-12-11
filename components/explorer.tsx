"use client";
import { useState } from "react";
import { League, type Row, type SortKey } from "./league";
import { grades } from "@/lib/metrics";
export function Explorer({ rows }: { rows: Row[] }) {
  const [q, search] = useState(""),
    [tag, filter] = useState("All"),
    [sort, setSort] = useState<SortKey>("share"),
    [desc, order] = useState(true);
  function toggle(k: SortKey) {
    order(k === sort ? !desc : !["name", "grade"].includes(k));
    setSort(k);
  }
  const subset = rows
    .filter(
      (t) =>
        (tag === "All" || t.tags.includes(tag)) &&
        [t.name, t.symbol, t.mint].some((v) =>
          v.toLowerCase().includes(q.trim().toLowerCase()),
        ),
    )
    .sort((a, b) => {
      const av = a[sort],
        bv = b[sort];
      if (av === null) return bv === null ? 0 : 1;
      if (bv === null) return -1;
      let cmp =
        typeof av === "number" && typeof bv === "number"
          ? av - bv
          : String(av).localeCompare(String(bv));
      if (sort === "grade")
        cmp = grades.indexOf(a.grade!) - grades.indexOf(b.grade!);
      return desc ? -cmp : cmp;
    });
  return (
    <>
      <div className="tools">
        <input
          type="search"
          aria-label="Search tokens"
          placeholder="Search name, symbol or mint"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <span>
          {subset.length} of {rows.length} mints
        </span>
      </div>
      <div className="chips" aria-label="Filter by category or launchpad">
        {["All", ...new Set(rows.flatMap((r) => r.tags).sort())].map((t) => (
          <button key={t} aria-pressed={t === tag} onClick={() => filter(t)}>
            {t}
          </button>
        ))}
      </div>
      <League rows={subset} sort={sort} desc={desc} onSort={toggle} />
      {!subset.length && <p className="empty">No mints match this search.</p>}
    </>
  );
}
