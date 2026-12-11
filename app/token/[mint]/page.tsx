import { depthScope } from "@/lib/depth-context";
import { notFound } from "next/navigation";
import Link from "next/link";
import { siteOrigin } from "@/lib/site";
import { ranked } from "@/lib/findings";
import { byMint, reserveHistory, snapshot } from "@/lib/data";
import { abbr, fmt, usd, pct, pp, stamp, days, poolAge } from "@/lib/format";
import type { Token } from "@/lib/schema";
import { Series, Bars } from "@/components/charts";
import { Pill, Credit, SourceNote } from "@/components/commons";
import { Backing } from "@/components/backing";
import { EmbedCode } from "@/components/embed-code";

export const dynamicParams = false;
type Props = { params: Promise<{ mint: string }> };
export async function generateMetadata({ params }: Props) {
  const t = byMint((await params).mint);
  const images =
    t && siteOrigin
      ? [siteOrigin + "/token/" + t.mint + "/opengraph-image"]
      : [];
  return {
    title: t ? t.name + " liquidity file" : "Token file",
    openGraph: { images },
    twitter: { card: "summary_large_image", images },
  };
}
type Datum = [label: string, value: string, keys: string[], reason?: string];
function Facts({ t, title, rows }: { t: Token; title: string; rows: Datum[] }) {
  return (
    <section className="fact-section">
      <h2>{title}</h2>
      <dl className="facts">
        {rows.map(([label, value, keys, reason]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
            {value === "Unavailable" && (
              <small>
                {reason ??
                  (keys
                    .map((k) => t.reasons[k])
                    .filter(Boolean)
                    .join(" · ") ||
                    "Value missing or observations do not span the required interval.")}
              </small>
            )}
            <SourceNote sources={keys.map((k) => t.sources[k])} />
          </div>
        ))}
      </dl>
    </section>
  );
}
function authority(cg: string | null, rpc: string | null | undefined) {
  if (cg === null || rpc === undefined) return "Unavailable";
  const off = ["no", "none", "null", "revoked"].includes(cg.toLowerCase());
  return (off ? rpc === null : rpc !== null)
    ? "Status agrees"
    : "Status differs";
}
export default async function TokenPage({ params }: Props) {
  const t = byMint((await params).mint);
  if (!t) notFound();
  const rated = ranked(snapshot().tokens.filter((item) => item.grade));
  const rank = rated.findIndex((item) => item.mint === t.mint) + 1;
  const tickerSources = Object.entries(t.sources)
    .filter(([key]) => key.startsWith("tickers"))
    .map(([, source]) => source);
  const chain = t.chain,
    scale = chain ? Number(chain.supply) / 10 ** chain.decimals : null;
  const holds = t.holderHistory,
    change =
      holds.length > 1 && holds[0][1] > 0
        ? holds.at(-1)![1] / holds[0][1] - 1
        : null;
  return (
    <>
      <div className="dateline">
        <Link href="/table">← League table</Link>
        <time>{stamp(snapshot().at)}</time>
      </div>
      <div className="token-head">
        <div>
          <span className="eyebrow">{t.symbol} / Solana mint</span>
          <h1>{t.name}</h1>
          <p>{depthScope}</p>
          <p className="mint">{t.mint}</p>
          <p>
            {t.tags.join(" · ")}
            {t.multiChain ? " · Multichain listing" : ""}
            {t.discovery ? " · Discovery pool" : ""}
          </p>
        </div>
        <div className="token-mark">
          <Pill grade={t.grade} cexShare={t.cexShare} scoped />
          {rank > 0 && (
            <span>
              #{rank} of {rated.length} rated
            </span>
          )}
          {t.grade ? (
            <>
              <strong>{pct(t.share)}</strong>
              <span>of global cap sellable at 10% modeled impact</span>
            </>
          ) : (
            <span>No usable pools for a depth grade</span>
          )}
          <SourceNote sources={[t.sources.pools, t.sources.market, ...tickerSources]} />
        </div>
      </div>
      <Backing t={t} />
      <Facts
        t={t}
        title="The balance sheet"
        rows={[
          ["Market cap", usd(t.cap), ["market"]],
          ["Fully diluted valuation", usd(t.fdv), ["market"]],
          ["Listed DEX liquidity", usd(t.liquidity), ["pools"]],
          ["Usable pools", fmt(t.poolCount), ["pools"]],
          ["Deepest pool share", pct(t.deepestShare), ["pools"]],
          ["Deepest pool age", poolAge(t.deepestAge), ["pools"]],
          ["Oldest pool age", poolAge(t.oldestAge), ["pools"]],
          ["Sellable at 2% impact", usd(t.sell2), ["pools"]],
          ["Share of cap at 2%", pct(t.share2), ["pools", "market"]],
          ["Sellable at 10% impact", usd(t.sell10), ["pools"]],
          ["$100k sale impact", pct(t.impact100), ["pools"]],
          [
            "Above 10% on $100k",
            t.over10 === null ? "Unavailable" : t.over10 ? "Yes" : "No",
            ["pools"],
          ],
        ]}
      />
      <Credit />
      <div className="chart-grid">
        <div>
          <Series
            points={t.curve}
            title="The depth curve"
            y="Impact"
            x="Sale size (USD)"
            reason={t.reasons.pools}
          />
          <SourceNote sources={[t.sources.pools]} />
        </div>
        <div className="split">
          <h3>Where a $100k sale goes</h3>
          {t.split.length ? (
            <>
              <Bars
                chart={{
                  unit: "USD sold",
                  rows: t.split.slice(0, 4).map((p) => ({
                    label: p.dex + " · " + abbr(p.address),
                    value: p.sold,
                  })),
                }}
              />
              <details>
                <summary>All {t.split.length} allocations</summary>
                <ul>
                  {t.split.map((p) => (
                    <li key={p.address}>
                      {p.name} · {p.dex} · {abbr(p.address)} · {usd(p.sold)} in
                      / {usd(p.out)} out
                    </li>
                  ))}
                </ul>
              </details>
            </>
          ) : (
            <p>Unavailable · {t.reasons.pools ?? "No routable reserves."}</p>
          )}
          <Credit />
          <SourceNote sources={[t.sources.pools]} />
        </div>
      </div>
      <Facts
        t={t}
        title="Turnover and ownership"
        rows={[
          ["Solana DEX volume (24h)", usd(t.chainVolume), ["token"]],
          ["Global volume (24h)", usd(t.volume), ["market"]],
          ["On-chain share of volume", pct(t.volumeShare), ["market", "token"]],
          ["7-day mean DEX volume", usd(t.avg7), ["candles"]],
          ["30-day mean DEX volume", usd(t.avg30), ["candles"]],
          ["7-day vs 30-day mean", pct(t.volumeTrend), ["candles"]],
          [
            "Days to exit 1% of circulating supply",
            days(t.exitDays),
            ["candles", "market"],
            t.reasons.exitDays,
          ],
          ["30-day cap change", pct(t.capChange), ["history"]],
          ["Holders", fmt(t.holders), ["info"]],
          [
            "Top 10 unlabelled holders",
            t.holderShare === null ? "Unavailable" : pct(t.holderShare / 100),
            ["holders"],
          ],
          [
            "30-day holder change",
            pct(t.holderChange),
            ["holderHistory"],
            t.holderWindow === null
              ? undefined
              : "Returned observations span " + days(t.holderWindow) + ".",
          ],
          [
            "Observed holder change (" + days(t.holderWindow) + ")",
            pct(change),
            ["holderHistory"],
          ],
        ]}
      />
      <div className="chart-grid">
        {(
          [
            [t.capHistory, "Global market cap", "USD", "history", false],
            [
              t.totalVolumeHistory,
              "Global trading volume",
              "USD",
              "history",
              true,
            ],
            [t.onchainHistory, "Solana DEX volume", "USD", "candles", true],
            [
              t.holderHistory,
              "Holder count",
              "Holders",
              "holderHistory",
              false,
            ],
          ] as const
        ).map(([points, title, y, key, bars]) => (
          <div key={title}>
            <Series
              points={points}
              title={title}
              y={y}
              bars={bars}
              reason={t.reasons[key]}
            />
            <SourceNote sources={[t.sources[key]]} />
          </div>
        ))}
      </div>
      <section>
        <h2>Reserve history</h2>
        {reserveHistory(t.mint).length >= 2 ? (
          <Series
            points={reserveHistory(t.mint)}
            title="Listed reserves across stored editions"
          />
        ) : (
          <p>
            {reserveHistory(t.mint).length === 1
              ? "One stored reserve observation. A second measured edition is needed to show a change."
              : "Unavailable · No stored reserve observation for this mint."}
          </p>
        )}
      </section>
      <section>
        <h2>Verify the mint</h2>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Fact</th>
                <th>CoinGecko</th>
                <th>Solana mint account</th>
              </tr>
            </thead>
            <tbody>
              {[
                [
                  "Circulating supply",
                  fmt(t.circulating),
                  "Not encoded on mint",
                ],
                ["Total supply", fmt(t.supply), fmt(scale)],
                ["Decimals", fmt(t.decimals), fmt(chain?.decimals ?? null)],
                [
                  "Mint authority",
                  t.cgMint,
                  chain ? (chain.mintAuthority ?? "Revoked") : null,
                ],
                [
                  "Freeze authority",
                  t.cgFreeze,
                  chain ? (chain.freezeAuthority ?? "Revoked") : null,
                ],
                ["Token program", "—", chain?.program],
                ["Program owner", "—", chain?.owner],
                ["Raw supply", "—", chain?.supply],
              ].map(([l, a, b]) => (
                <tr key={l}>
                  <th>{l}</th>
                  <td>{a ?? "Unavailable · field missing"}</td>
                  <td className="wrap">
                    {b ?? "Unavailable · " + (t.reasons.rpc ?? "field missing")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Mint authority · {authority(t.cgMint, chain?.mintAuthority)}. Freeze
          authority · {authority(t.cgFreeze, chain?.freezeAuthority)}.{" "}
          {scale !== null && t.supply !== null && t.supply > 0
            ? "This mint’s supply equals " +
              pct(scale / t.supply) +
              " of the reported global total."
            : ""}
        </p>
        <SourceNote
          sources={[
            t.sources.market,
            t.sources.info,
            t.sources.token,
            t.sources.rpc,
          ]}
        />
        <Credit />
      </section>
      <section>
        <h2>Jupiter quote check</h2>
        {t.quotes.length ? (
          t.quotes.map((q) => (
            <div className="quote" key={q.case}>
              <b>
                {q.case} · {usd(q.size)}
              </b>
              <p>
                {q.reason
                  ? "Unavailable · " + q.reason
                  : "Fee-inclusive model " +
                    pct(q.model) +
                    " · quoted cost " +
                    pct(q.observed) +
                    " · signed error " +
                    pp(q.errorPP) +
                    "."}
              </p>
              <SourceNote
                sources={[
                  q.spotSource,
                  ...(q.source ? [q.source] : []),
                  t.sources.pools,
                ]}
              />
            </div>
          ))
        ) : (
          <p>This mint was outside the stratified validation sample.</p>
        )}
        <Link href="/methodology#validation">Read the validation method ↗</Link>
      </section>
      <section>
        <h2>Flags and coverage</h2>
        {t.flags.length ? (
          <ul>
            {t.flags.map((f) => (
              <li key={f.id}>
                <b>{f.label}.</b> {f.detail}
              </li>
            ))}
          </ul>
        ) : (
          <p>No modeled flags triggered on available inputs.</p>
        )}
        {Object.keys(t.reasons).length > 0 && (
          <ul>
            {Object.entries(t.reasons).map(([k, v]) => (
              <li key={k}>
                <b>{k}</b> · Unavailable · {v}
              </li>
            ))}
          </ul>
        )}
        <SourceNote sources={Object.values(t.sources)} />
      </section>
      <EmbedCode mint={t.mint} />
    </>
  );
}
