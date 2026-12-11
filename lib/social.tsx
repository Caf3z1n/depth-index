import { ImageResponse } from "next/og";
import type { Snapshot, Token } from "./schema";
import { cgText, gtText, date, pct, usd } from "./format";
import { depthScope, venueContext } from "./depth-context";
import { findings } from "./findings";
export function card(s: Snapshot, t?: Token) {
  const title = t ? t.name : "How real is Solana’s market cap?";
  const detail = t
    ? t.share === null
      ? "Unavailable · " + (t.reasons.pools ?? "Missing pool reserves")
      : pct(t.share) + " of cap sellable at 10% impact · " + usd(t.sell10)
    : (findings(s)[0]?.headline ?? "Liquidity coverage unavailable");
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 60,
        background: "#f5f4ee",
        color: "#172e28",
        fontFamily: "sans-serif",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: 27,
        }}
      >
        <b>DEPTH INDEX</b>
        <span>{date(s.at)}</span>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          borderTop: "3px solid #146654",
          paddingTop: 34,
        }}
      >
        <div style={{ fontSize: title.length > 38 ? 55 : 78, lineHeight: 1.1 }}>
          {title}
        </div>
        <div style={{ fontSize: 24, marginTop: 10 }}>{depthScope}</div>
        {t && <div style={{ fontSize: 26, marginTop: 14 }}>
          {["Solana DEX depth: " + (t.grade ?? "Unrated"), venueContext(t.cexShare)].filter(Boolean).join(" · ")}
        </div>}
        <div style={{ fontSize: 34, color: "#146654", marginTop: 24 }}>
          {detail}
        </div>
      </div>
      <div style={{ display: "flex", fontSize: 21 }}>
        {cgText} · {gtText}
      </div>
    </div>,
    { width: 1200, height: 630 },
  );
}
