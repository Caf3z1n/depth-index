import { depthScope } from "@/lib/depth-context";
import { snapshot } from "@/lib/data";
import { endpoints, thresholds } from "@/lib/method";
import { Pill, Credit } from "@/components/commons";
import { ValidationText } from "@/components/validation";
import { stamp, pp } from "@/lib/format";
import { median } from "@/lib/shared/model";
export const metadata = { title: "Methodology" };
export default function Methodology() {
  const s = snapshot();
  const groups = new Map<string, typeof s.excluded>();
  for (const e of s.excluded)
    groups.set(e.reason, [...(groups.get(e.reason) ?? []), e]);
  return (
    <article className="reading wide">
      <div className="page-title">
        <span className="eyebrow">Research notes · {stamp(s.at)}</span>
        <h1>Methodology</h1>
        <p>
          {depthScope} Depth Index asks how large a sale Solana pools could absorb at a
          specified average execution loss. A market cap prices every
          circulating token at the last price. It says little about the next
          large order.
        </p>
      </div>
      <section>
        <h2>Building the universe</h2>
        <p>
          We rank the union of the Solana ecosystem, meme, AI, DePIN, tokenized
          asset and launchpad category markets by global circulating cap,
          require a listed SPL mint and deduplicate by address. The target is{" "}
          {s.config.size} mints, plus up to {s.config.extra} new or trending
          discoveries with caps. Every candidate passes the same native-chain
          check. CoinGecko must list Solana as the only platform, or identify
          Solana as the asset’s native platform in its coin details. We exclude
          stablecoins and native, wrapped or liquid-staked SOL. Listings
          explicitly classified as bridged or wrapped representations are also
          excluded, even when their only listed contract is on Solana. Native
          yield tokens and funds stay eligible. They remain unrated if they have
          no usable pools.
        </p>
        <p>
          Market cap uses CoinGecko’s circulating supply across all platforms.
          Each mint file compares its on-chain supply with the reported total
          supply.
        </p>
        <h3>Screened exclusions ({s.excluded.length})</h3>
        {[...groups]
          .sort((a, b) => b[1].length - a[1].length)
          .map(([reason, entries]) => (
            <details key={reason}>
              <summary>
                {reason} ({entries.length})
              </summary>
              <ul>
                {entries.map((e) => (
                  <li key={e.id}>
                    <a href={e.source.url}>{e.name}</a>
                  </li>
                ))}
              </ul>
            </details>
          ))}
      </section>
      <section>
        <h2>From reserves to an exit</h2>
        <p>
          Each pool has two sides worth half its listed reserve. With sale size{" "}
          <i>x</i>, one-sided depth <i>D</i> and fee <i>f</i>, expected proceeds
          are <code>D × x(1−f) / [D + x(1−f)]</code>. Water-filling splits sales
          until the marginal proceeds of the last dollar match across active
          pools. We remove migrated pump.fun curves when a PumpSwap or Raydium
          pool exists.
        </p>
        <p>
          For headline impact, fees are set to zero. At threshold <i>p</i>,
          gross sellable size equals <code>ΣD × p / (1−p)</code>. We divide that
          size by circulating market cap to grade each mint. This is a modeled
          order size at spot, before costs. The grade measures Solana exit
          capacity relative to a global valuation.
        </p>
        <div className="thresholds">
          {thresholds.map(([g, label]) => (
            <div key={g}>
              <Pill grade={g} />
              <b>{label}</b>
            </div>
          ))}
        </div>
        <p>
          Unrated means the pool endpoint returned no usable set of reserves.
          Missing values are excluded from finding denominators.
        </p>
      </section>
      <section>
        <h2>Trading and ownership</h2>
        <p>
          For Minimal and Thin grades, we compare trading venues using all pages of
          CoinGecko’s 24h tickers. We match each market identifier to the exchange’s
          centralized flag and divide centralized USD volume by total returned USD
          volume. An incomplete page set, missing USD amount, unclassified positive
          volume or zero total leaves the share unavailable. Trading volume provides
          context and does not enter the depth calculation.
        </p>
        <p>
          Exit days = 1% of circulating cap ÷ (10% × the average daily on-chain
          volume for the last seven completed UTC days). Zero turnover has no
          finite exit. We also compare the 7-day mean with the 30-day mean and
          divide rolling Solana DEX volume by global 24h volume. Different venue
          coverage and timing can put that ratio above 100%.
        </p>
        <p>
          We sum the percentages of the ten highest-ranked unlabelled addresses
          in the top 20. An absent label cannot establish individual ownership.
          If ten are unavailable, the figure stays unavailable. Holder and
          market-cap changes require observations within one day of a 30-day
          lookback. The plotted history shows the actual returned window.
        </p>
      </section>
      <section id="validation">
        <h2>Checking the model against Jupiter</h2>
        <ValidationText v={s.validation} />
        <p>
          We allocate samples round-robin across represented grades and spread
          picks across each grade’s market-cap ranks. For each mint, we compare
          its modeled 2% size and a $100k sale. We convert spot USD to raw token
          units, value quoted USDC at its sampled USD price, and use quoted
          outAmount after routing fees. Observed cost is one minus output USD
          divided by input spot USD. Model cost includes assumed fees. Signed
          error equals model minus quote in percentage points. The 50 bps
          execution tolerance is excluded from both costs.
        </p>
        <table>
          <thead>
            <tr>
              <th>Sale size</th>
              <th>Matched</th>
              <th>Median absolute error</th>
              <th>Median signed error</th>
            </tr>
          </thead>
          <tbody>
            {["2% size", "$100k"].map((k) => {
              const q = s.tokens
                .flatMap((t) => t.quotes)
                .filter((q) => q.case === k);
              const e = q.map((q) => q.errorPP).filter((x) => x !== null);
              return (
                <tr key={k}>
                  <td>{k}</td>
                  <td>
                    {e.length} / {q.length}
                  </td>
                  <td>{pp(median(e.map(Math.abs)), false)}</td>
                  <td>{pp(median(e))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p>
          Validation reflects routes that returned quotes. Rejected sizes and
          unavailable pairs appear in each sampled token’s file. Spot drift, fee
          assumptions, unlisted venues and concentrated liquidity can all
          contribute to error. Quotes carry no execution guarantee.
        </p>
      </section>
      <section>
        <h2>Limits of the lens</h2>
        <p>
          The model uses the first 20 listed pools, assumes equal-value sides
          and approximates CLMM/DLMM curves with constant product. Real
          liquidity can be concentrated near or far from spot. Jupiter can route
          through additional pools. Modeled fees are 0.25% for recognized
          Raydium variants and PumpSwap, and 0.30% for other venues. Network
          fees, transfer taxes, order books, CEX liquidity and cross-chain exits
          are outside the model.
        </p>
        <p>
          These endpoints supply current pool reserves. CoinGecko does not
          publish a historical pool-reserve series here. The weekly comparison
          starts with our second stored snapshot. A refresh captures sources at
          different times during collection.
        </p>
      </section>
      <section>
        <h2>Data sources and provenance</h2>
        <p>
          Each metric links to its provider, endpoint, public request URL and
          retrieval time. RPC pages identify the mint and its account batch. For
          a private RPC URL, the link opens the public method documentation. A
          failed request keeps its status. Refreshes cache successful reads,
          pace public services, retry transient failures and append dated
          editions.
        </p>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Read endpoint</th>
                <th>Use in the index</th>
              </tr>
            </thead>
            <tbody>
              {endpoints.map(([e, d]) => (
                <tr key={e}>
                  <td>
                    <code>{e}</code>
                  </td>
                  <td>{d}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Credit />
        {s.sources.some((x) => x.error) && (
          <details>
            <summary>Edition source failures</summary>
            {s.sources
              .filter((x) => x.error)
              .map((x, i) => (
                <p key={i}>
                  {x.endpoint} · {x.error}
                </p>
              ))}
          </details>
        )}
      </section>
    </article>
  );
}
