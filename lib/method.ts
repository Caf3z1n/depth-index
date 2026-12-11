export const endpoints = [
  [
    "/coins/categories/list",
    "Discover live category IDs, including AI and launchpads.",
  ],
  [
    "/coins/list?include_platform=true",
    "Match CoinGecko IDs to Solana mint addresses.",
  ],
  [
    "/coins/markets",
    "Rank global circulating caps, FDV, supply and aggregate 24h volume.",
  ],
  ["/coins/{id}/tickers", "Reported USD ticker volume and exchange identifiers, paginated for Thin and Minimal grades."],
  ["/exchanges/{id}", "Verify whether each ticker venue is centralized."],
  ["/coins/{id}", "Verify the native asset platform, check categories and record exclusions."],
  [
    "/coins/{id}/market_chart",
    "Daily market cap and global volume over 30 days.",
  ],
  [
    "/onchain/networks/solana/{trending_pools,new_pools}",
    "Find additional mints with a reported circulating market cap.",
  ],
  [
    "/onchain/networks/solana/tokens/multi/{mints}",
    "Read Solana spot, decimals and 24h DEX volume in batches. Refresh spot for each quote pair.",
  ],
  [
    "/onchain/networks/solana/tokens/{mint}/pools",
    "Model the first page of up to 20 pools and their reported USD reserves.",
  ],
  [
    "/onchain/networks/solana/tokens/{mint}/info",
    "Provider authority status and holder count.",
  ],
  [
    "/onchain/networks/solana/tokens/{mint}/top_holders",
    "Top 20 holders, provider labels and supply percentages.",
  ],
  [
    "/onchain/networks/solana/tokens/{mint}/holders_chart",
    "Daily holder observations within the requested 30-day window.",
  ],
  [
    "/onchain/networks/solana/tokens/{mint}/ohlcv/day",
    "Compute Solana daily volume using completed UTC candles across pools.",
  ],
  [
    "Solana RPC · getMultipleAccounts",
    "Batched getAccountInfo equivalent. Read owner, decimals, authorities and raw supply from parsed mint accounts.",
  ],
  [
    "Jupiter · /swap/v1/quote",
    "Read-only ExactIn quotes from each mint into Solana USDC.",
  ],
] as const;
export const thresholds = [
  ["Deep", "1% or more"],
  ["Solid", "0.1% to under 1%"],
  ["Thin", "0.01% to under 0.1%"],
  ["Minimal", "Below 0.01%"],
] as const;
