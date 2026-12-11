# Depth Index

**Live:** https://depth-index.vercel.app · **Demo video (2:21):** https://youtu.be/IQE2MB1XaM0

**How real is each Solana token’s market cap?** Depth measures on-chain DEX pools on Solana only. Centralized-exchange and other-chain liquidity is excluded.

An editorial liquidity review for Solana investors sizing an exit, analysts comparing tokens, and journalists checking a valuation. The front page turns one frozen edition into six reproducible findings. Each mint links back to its measurements.

The 11 December 2026 edition covers **157 Solana-native mints**. It includes 150 selected by circulating cap and 7 new/trending discoveries. Of the 100 largest caps, 94 had usable reserves. A $100K sale exceeded 10% modeled impact for **56 of those 94**. Across the 147 rated tokens, the median modeled sellable share was 0.33%. Pyth Network has the largest market cap among tokens whose Solana DEX depth grades Minimal. 97.5% of its reported ticker volume trades on centralized exchanges (122 tickers).

## Quick start

Use Node.js 22.13+ and npm. From the project root:

```sh
npm install
npm run dev
```

Open [the front page](http://localhost:3000). The included `data/snapshot.json`, dated history and bundled fonts are sufficient to run the publication without credentials or external data services.

| Route | Reader action |
| --- | --- |
| `/` | Read the edition and inspect the sell test. Each square is one mint, ordered by market cap. |
| `/table` | Search by name, ticker or mint, filter by category/launchpad, and sort the complete ranking. Screened exclusions appear below it and are grouped by reason on the methodology page. |
| `/token/[mint]` | Inspect reserve assumptions, sale allocation, historical observations, RPC facts, flags and matched or refused Jupiter quotes. Open **Source details** beside a metric. |
| `/embed/[mint]` | Standalone attributed chart. Copy the iframe from a mint’s page. |
| `/report`, `/report.md` | Read or download the same weekly briefing. |
| `/methodology` | Check grade thresholds, coverage rules, provider endpoints and quote validation. |

```sh
npm run typecheck
npm test
npm run build
npm start
```

The production build prerenders the front page, table, methodology, report, Markdown download, all mint files, embeds and Open Graph images. The home card lives at `/opengraph-image` and each mint has `/token/[mint]/opengraph-image`.

## Refresh and environment

To collect a new edition, configure a local `.env` using the variable names in `.env.example`. Run:

```sh
npm run refresh
```

| Variable | Purpose |
| --- | --- |
| `COINGECKO_API_KEY` | Required only by the collector. Sent in the CoinGecko API header. |
| `COINGECKO_PLAN` | `pro` (default) uses the Pro host and header. `demo` uses the public API host and demo header. Plan entitlements affect on-chain coverage. |
| `COINGECKO_RATE_PER_MIN` | Optional request-start limit. Demo defaults to 100/min. Pro uses up to six concurrent reads. |
| `SOLANA_RPC_URL` | Optional read-only Solana endpoint. Defaults to the public mainnet RPC. Custom endpoint credentials are omitted from provenance. |
| `UNIVERSE_SIZE` | Ranked target, default 150, supported range 1–180. |
| `DISCOVERY_LIMIT` | Additional eligible mints, default 30, range 0–30. |
| `VALIDATION_SIZE` | Number of mints sampled for paired quotes, default 40, range 0–40. |
| `NEXT_PUBLIC_SITE_URL` | Public origin for share metadata and iframes at build time. Without it, static HTML uses a relative image path and the browser resolves image and iframe URLs against its current origin. Set this for social crawlers that require absolute URLs before JavaScript runs. |

The collector caches successful JSON reads under `.cache/`. An interrupted run with the same edition settings resumes within six hours. A completed refresh starts a new edition on its next invocation. Requests have timeouts, a bounded retry policy for transient failures, and provider-wide Retry-After handling. Jupiter requests start at least 1.05 seconds apart. The tracked refresh budget is 2,280 network attempts. Batch reads reduce RPC and token calls.

To migrate existing edition files and enrich the current snapshot without a full collection, run:

```sh
node scripts/migrate-grades.mjs
node --env-file=.env scripts/enrich-tickers.mjs
```

The migration changes legacy grade values in the snapshot and dated history. The loader also accepts legacy history directly. Enrichment adds ticker counts, venue shares, source URLs and retrieval times to the current snapshot. It reuses the edition’s successful reads in `.cache/`. A full refresh includes ticker enrichment before publishing both edition files.

The pipeline computes the edition in memory, writes a dated JSON file under `data/history/` and replaces `data/snapshot.json` atomically. Filenames use UTC timestamps with filesystem-safe hyphens. History contains the published metrics, provenance and chart series. Raw responses stay in the ignored cache, apart from a few parser fixtures. Depth comparisons require an earlier snapshot using the same universe definition. The older mixed-chain snapshot is archived and excluded from native-edition history. Rebuild after refreshing to serve the new static pages.

## How CoinGecko API is used

The universe is **Solana-native only**. We page the market-cap-ordered category lists, merge them by CoinGecko ID, and select positive circulating caps in descending order. A coin needs a Solana mint and either Solana as its only nonempty platform key or a cached `/coins/{id}` response with `asset_platform_id === "solana"`. All base and quote mints from trending/new pools pass the same test. We deduplicate by mint. Jupiter (JUP), for example, qualifies by its native platform despite other listings.

We also exclude stablecoins, native/wrapped/liquid-staked SOL and explicitly classified bridged or wrapped representations. Some bridged receipts have a dedicated CoinGecko ID with Solana as its only platform. Native yield tokens and funds remain eligible and stay unrated without usable pool reserves. CoinGecko’s global **circulating market cap** is the denominator. The token page separately compares the verified Solana mint supply to global **total supply**. Methodology lists all screened exclusions with counts, reasons and source links.

| Read endpoint | Feeds |
| --- | --- |
| `/coins/categories/list` | Verified category IDs, including `artificial-intelligence` and `ai-agents`. |
| `/coins/list?include_platform=true` | ID-to-Solana-mint mapping and multiple-platform indication. |
| `/coins/markets` by category/page or discovery IDs | Ranking, circulating cap, FDV, supply, global trading volume and token identity. |
| `/coins/{id}` | Eligibility screening and category/launchpad tags. |
| `/coins/{id}/tickers?include_exchange_logo=false&depth=false&page=…` | All returned 24h ticker pages for Thin and Minimal grades. `converted_volume.usd` weights each market. |
| `/exchanges/{id}` | Match `market.identifier` to the exchange’s boolean `centralized` flag. A venue is fetched once per edition. |
| `/coins/{id}/market_chart` | Daily market cap and global volume, plus 30-day cap change. |
| `/onchain/networks/solana/trending_pools`, `new_pools` | Additional base/quote mints outside the ranked selection. |
| `/onchain/networks/solana/tokens/multi/{mints}` | Batched spot, decimals, Solana 24h volume and fresh token/USDC spot inputs for validation. |
| `/onchain/networks/solana/tokens/{mint}/pools` | Reserves, pool age, venue, share of liquidity and modeled impact. |
| `…/{mint}/info` | Holder count and provider authority status. |
| `…/{mint}/top_holders?holders=20` | Concentration among the ten largest unlabelled accounts in the returned list. |
| `…/{mint}/holders_chart?days=30` | Holder history and change when the observation window is sufficient. |
| `…/{mint}/ohlcv/day?limit=31` | Completed UTC-day Solana DEX volumes. Requests include empty intervals. |

The edition ledger records 847 market API calls and 969 on-chain API calls. The original collection used 700 market API calls. Enriching this edition used **147 additional calls**: 31 ticker pages covering 28 mints, 115 distinct exchange detail requests, and one exploratory `/exchanges` list page. Cached reads are excluded. Source notes carry the public request URL and the original retrieval timestamp.

[Powered by CoinGecko API](https://www.coingecko.com/en/api/?utm_source=depth-index&utm_medium=referral) · [On-chain data provided by GeckoTerminal](https://www.geckoterminal.com?utm_source=depth-index&utm_medium=referral)

## How Solana is used

The mint address is the identity of every row, token file and embed. Batched `getMultipleAccounts` with `jsonParsed` and confirmed commitment reads each mint’s raw integer supply, decimals, mint authority, freeze authority and owning token program. This supplies the same account facts as individual `getAccountInfo` reads. The token page compares amounts and authority status against CoinGecko and keeps the raw supply available for verification.

The shipped collection verified all 157 mint accounts. The ledger includes 11 Solana RPC requests and 156 Jupiter requests across the preliminary and final validation passes, for **1,983 provider calls** in total. Jupiter returns proposed USDC proceeds. The project handles market reads and quotes only.

## Method

- Assign half of each listed pool’s USD reserve to each side of a constant-product pool. Remove old pump.fun curves when a migration venue exists. Water-filling allocates sales so that incremental proceeds match across used pools.
- Let `D` be total one-sided reserve and `p` the target average impact excluding fees. Gross sale size at spot is `D × p / (1 − p)`. **Realizable share** is that input size at 10% impact divided by global circulating cap. It measures modeled capacity in this Solana pool set.
- Grades are **Deep** ≥1%, **Solid** ≥0.1% and <1%, **Thin** ≥0.01% and <0.1%, and **Minimal** <0.01%. Missing pool data is **Unrated**. Grades describe Solana DEX depth relative to global circulating cap.
- Exit days are `(cap × 0.01) / (7-day average Solana DEX volume × 0.10)`. Both volume means require all completed UTC days in their windows. On-chain volume share uses two rolling 24h feeds. Top-holder concentration requires ten unlabelled accounts with valid percentages.
- Compare stored editions by mint to identify depth changes, reserve movements, new entrants and grade changes. The first native edition uses 30-day cap changes and the 7-day versus 30-day volume comparison. Movers require at least $5M in circulating cap and $25K in mean daily Solana DEX volume over seven completed days. The weekly report also lists the five highest and five lowest modeled sellable shares among rated caps of $50M or more.

The tested math lives in `lib/shared/`. `lib/metrics.ts`, `lib/findings.ts`, `lib/validation.ts` and `lib/report.ts` compute the publication. The HTML report and Markdown share a single editorial model.

## Validation

**Measured on 11 December 2026.** The final check sampled 40 mints (11 Deep, 11 Solid, 10 Thin and all 8 Minimal). Jupiter returned 65 comparable quotes across 34 mints from 80 sale sizes. Signed error is model cost minus quoted cost, in percentage points.

| Sale size | Comparable / sampled | Median absolute error | Median signed error | Within ±2 pp |
| --- | ---: | ---: | ---: | ---: |
| Modeled 2% impact size | 34 / 40 | 1.3 pp | -0.5 pp | 27 / 34 (79%) |
| $100K at spot | 31 / 40 | 4.2 pp | -0.5 pp | 9 / 31 (29%) |
| Both | 65 / 80 | 1.8 pp | -0.5 pp | 36 / 65 (55%) |

The model underestimated quoted cost at the median. Observed cost compares quoted USDC proceeds valued in USD with the spot value of the same raw input. The comparison includes assumed pool fees and uses quoted `outAmount`. Thirteen final requests returned HTTP 400, and two sale sizes lacked spot or decimal inputs.

## Limitations

- Depth measures on-chain DEX pools on Solana only. Centralized-exchange and other-chain liquidity is excluded.
- The CEX percentage uses the sum of USD volume on centralized venues divided by the total USD volume in the returned coin tickers. A missing page, missing USD value, unclassified positive-volume venue or zero total leaves the percentage unavailable. The ticker feed and the global market feed can differ in coverage and time. CEX share is trading context and never changes the grade.

- CoinGecko global circulating cap and total supply can include other chains. Solana reserve and account data cover the local representation. Tag membership indicates CoinGecko’s classification.
- The first 20 pools can omit executable routes. Constant product approximates concentrated and dynamic liquidity. Assumed pool fees are 0.25% on recognized Raydium venues/PumpSwap and 0.30% elsewhere. Transfer taxes, network fees, CEX books and cross-chain exits are outside the model.
- The 24h on-chain/global volume ratio can exceed 100% when reporting windows and venue coverage differ. Labels are incomplete and multiple addresses can share a beneficial owner.
- In this edition, 10 mints had insufficient usable reserves for a grade, 3 OHLCV requests returned HTTP 404, and the longest observed holder-history window was 27 days. Token files show observed holder changes separately from an unavailable 30-day change.
- CoinGecko does not supply historical pool reserves through these endpoints. Pool-depth comparisons start with the next stored edition. Quote sample errors describe the matched cases. Rejected quotes have separate reasons.

## Three-minute demo

1. **0:00–0:40 — Front page.** Read the $100K sell test. The matrix shows 56 mints over 10% modeled impact, 38 within it and six without a measurement.
2. **0:40–1:15 — League table.** Open Pyth Network ($319M), the largest market cap among tokens whose Solana DEX depth grades Minimal. Centralized exchanges account for 97.5% of its reported ticker volume. Compare its modeled sellable share and peer rank, then inspect its pool sources and mint supply.
3. **1:15–2:05 — Test the model.** Read “How far to trust these numbers” and follow the methodology link. Compare median error on the two sale sizes. Check why bridged assets were excluded.
4. **2:05–2:35 — Explain an unavailable result.** Open an unrated mint or inspect the holder chart. Show the observed time window and the corresponding source.
5. **2:35–3:00 — Share the research.** Copy a mint chart’s iframe, open its share card, then download the first weekly edition as Markdown.

## Demo video and screenshots

Record the walkthrough with `node scripts/demo-video.mjs http://localhost:3000` (requires `playwright-core` and Chromium). The script selects the largest cap with Minimal Solana DEX depth in the snapshot. The ffmpeg command at the top of the script converts `docs/demo/raw.webm` to the untracked `docs/demo.mp4`.

| | |
| --- | --- |
| ![Front page](docs/screenshots/1-front-page.png) | ![Findings](docs/screenshots/2-findings.png) |
| ![League table, Pyth Network search](docs/screenshots/3-league-table.png) | ![Token file](docs/screenshots/4-token-file.png) |
| ![Source details popover](docs/screenshots/5-provenance.png) | ![Mint verification over Solana RPC](docs/screenshots/6-verify-mint.png) |
| ![Weekly report](docs/screenshots/7-weekly-report.png) | ![Methodology](docs/screenshots/9-methodology.png) |
| ![Embeddable chart](docs/screenshots/8-embed.png) | ![Share card](docs/screenshots/10-share-card.png) |

## Built during the hackathon

All code in this repository was written during the Long Tail hackathon. The first commit is dated 2026-12-11; the data snapshot was collected the same day. Shared depth math in `lib/shared/` was adapted from the author's own Haircut submission, built earlier in the same hackathon.

## License

Project code is licensed under [MIT](LICENSE). Market data and third-party fonts retain their respective terms.

