import { depthScope } from "@/lib/depth-context";
import Link from "next/link";
import type { Point, Token } from "@/lib/schema";
import type { Finding } from "@/lib/findings";
import { stress } from "@/lib/findings";
import { date, fmt, pct, pp, usd } from "@/lib/format";
import { Credit } from "./commons";

export function Matrix({ tokens }: { tokens: Token[] }) {
  const rows = stress(tokens),
    tested = rows.filter((t) => t.impact100 !== null),
    failed = tested.filter((t) => t.impact100! > 0.1);
  const colors = (t: Token) =>
    t.impact100 === null
      ? "#617c73"
      : t.impact100 > 0.1
        ? "#e8c177"
        : "#9ad2bc";
  const cols = 20,
    height = Math.ceil(rows.length / cols) * 15;
  return (
    <figure className="matrix">
      <div className="matrix-top">
        <span className="eyebrow">Liquidity stress test</span>
        <span className="matrix-unit">USD</span>
      </div>
      <div className="matrix-number">{usd(100000)}</div>
      <figcaption>One sale into each token’s listed pools. {depthScope}</figcaption>
      <svg
        viewBox={"0 0 300 " + Math.max(15, height)}
        role="img"
        aria-label={
          failed.length +
          " over 10% impact out of " +
          tested.length +
          " measured tokens"
        }
      >
        {rows.map((t, i) => (
          <rect
            key={t.mint}
            x={(i % cols) * 15}
            y={Math.floor(i / cols) * 15}
            width="10"
            height="10"
            rx="2"
            fill={colors(t)}
          >
            <title>{t.name + " · " + pct(t.impact100) + " impact"}</title>
          </rect>
        ))}
      </svg>
      <div className="matrix-legend">
        {[
          [failed.length, "Over 10%", "warm"],
          [tested.length - failed.length, "Within 10%", "cool"],
          [rows.length - tested.length, "Unavailable", "unk"],
        ].map(([count, label, color]) => (
          <span key={label}>
            <i className={String(color)} />
            {label} <b>{count}</b>
          </span>
        ))}
      </div>
    </figure>
  );
}
export function Bars({ chart }: { chart: Finding["chart"] }) {
  const max = Math.max(...chart.rows.map((r) => r.value), 0);
  const format = (n: number) =>
    chart.unit.includes("%")
      ? pct(n)
      : chart.unit.includes("USD")
        ? usd(n)
        : chart.unit === "percentage points"
          ? pp(n, false)
          : fmt(n);
  return (
    <div className="bars" aria-label={chart.unit}>
      <div className="axis">{chart.unit}</div>
      {chart.rows.map((r, i) => (
        <div className="bar-row" key={r.label}>
          <span title={r.label}>
            {r.mint ? (
              <Link href={"/token/" + r.mint}>{r.label}</Link>
            ) : (
              r.label
            )}
          </span>
          <svg
            viewBox="0 0 240 12"
            preserveAspectRatio="none"
            role="img"
            aria-label={r.label + " " + format(r.value)}
          >
            <rect width="240" height="12" rx="3" fill="#eeeee7" />
            <rect
              width={max > 0 ? (r.value / max) * 240 : 0}
              height="12"
              rx="3"
              fill={
                r.label === "Minimal"
                  ? "#b6863f"
                  : i === 0
                    ? "#146854"
                    : "#92b6a5"
              }
            />
          </svg>
          <b>{format(r.value)}</b>
        </div>
      ))}
    </div>
  );
}
export function Series({
  points,
  title,
  y = "USD",
  x = "Date",
  bars = false,
  reason,
}: {
  points: Point[];
  title: string;
  y?: string;
  x?: string;
  bars?: boolean;
  reason?: string;
}) {
  const W = 550,
    H = 170,
    L = 64,
    R = 18,
    T = 16,
    B = 135;
  const xFmt = (n: number) =>
    x === "Date" ? new Date(n).toISOString().slice(5, 10) : usd(n);
  const yFmt = (n: number) =>
    y === "USD" ? usd(n) : y === "Impact" ? pct(n) : fmt(n);
  const first = points[0],
    last = points.at(-1),
    xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]);
  const x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    y0 = 0,
    y1 = Math.max(...ys, 0);
  const X = (n: number) => L + ((W - L - R) * (n - x0)) / (x1 - x0 || 1),
    Y = (n: number) => B - ((B - T) * (n - y0)) / (y1 - y0 || 1);
  const path = points
    .map(
      ([x, y], i) => (i ? "L" : "M") + X(x).toFixed(2) + " " + Y(y).toFixed(2),
    )
    .join(" ");
  return (
    <figure className="series">
      <figcaption>
        <b>{title}</b>
        <span className="axis">
          {y} / {x === "Date" ? "UTC day" : x}
        </span>
      </figcaption>
      {first && last ? (
        <svg
          viewBox={"0 0 " + W + " " + H}
          role="img"
          aria-label={
            title +
            " from " +
            (x === "Date" ? date(first[0]) : xFmt(first[0])) +
            " to " +
            xFmt(last[0]) +
            ". Latest " +
            yFmt(last[1])
          }
        >
          {[0, 0.5, 1].map((f) => (
            <g key={f}>
              <line
                x1={L}
                x2={W - R}
                y1={Y(y1 * f)}
                y2={Y(y1 * f)}
                stroke="#d9ddd5"
                strokeDasharray="3 4"
              />
              <text x={L - 7} y={Y(y1 * f) + 4} textAnchor="end">
                {yFmt(y1 * f)}
              </text>
            </g>
          ))}
          {bars ? (
            points.map(([x, v], i) => (
              <rect
                key={i}
                x={X(x) - 2}
                y={Y(v)}
                width={Math.min(8, ((W - L - R) / points.length) * 0.6)}
                height={B - Y(v)}
                rx="2"
                fill={i === points.length - 1 ? "#125d50" : "#8bb29e"}
              >
                <title>{xFmt(x) + " · " + yFmt(v)}</title>
              </rect>
            ))
          ) : (
            <>
              <path
                d={
                  path +
                  " L" +
                  X(last[0]) +
                  " " +
                  B +
                  " L" +
                  X(first[0]) +
                  " " +
                  B +
                  " Z"
                }
                fill="#e6eee5"
              />
              <path d={path} fill="none" stroke="#176c57" strokeWidth="2.5" />
              <circle cx={X(last[0])} cy={Y(last[1])} r="3.5" fill="#176c57" />
            </>
          )}
          {y === "Impact" && y1 >= 0.1 && (
            <g>
              <line
                x1={L}
                x2={W - R}
                y1={Y(0.1)}
                y2={Y(0.1)}
                stroke="#9b702e"
                strokeDasharray="5 3"
              />
              <rect
                x={W - R - 74}
                y={Y(0.1) - 14}
                width="74"
                height="14"
                rx="6"
                fill="#f3e5cb"
              />
              <text x={W - R - 37} y={Y(0.1) - 4} textAnchor="middle">
                10% impact
              </text>
            </g>
          )}
          <text x={L} y={158}>
            {xFmt(first[0])}
          </text>
          <text x={W - R} y={158} textAnchor="end">
            {xFmt(last[0])}
          </text>
        </svg>
      ) : (
        <p className="empty">
          Unavailable · {reason ?? "No observations returned for this series."}
        </p>
      )}
      <Credit />
    </figure>
  );
}
