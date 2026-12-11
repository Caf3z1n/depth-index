import type { PoolLiquidity, RiskFlag } from "./shared/types";
export interface Source {
  provider: "CoinGecko" | "GeckoTerminal" | "Solana RPC" | "Jupiter";
  endpoint: string;
  url: string;
  fetchedAt: string;
  error?: string;
}
export type Grade = "Deep" | "Solid" | "Thin" | "Minimal";
export type Point = [number, number];
export interface Chain {
  supply: string;
  decimals: number;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  owner: string;
  program: string;
}
export interface Quote {
  case: "2% size" | "$100k";
  size: number;
  raw: string | null;
  spot: number | null;
  usdcSpot: number | null;
  output: number | null;
  model: number | null;
  observed: number | null;
  errorPP: number | null;
  source: Source | null;
  spotSource: Source;
  reason: string | null;
}
export interface Token {
  id: string;
  mint: string;
  name: string;
  symbol: string;
  rank: number | null;
  image: string | null;
  tags: string[];
  discovery: boolean;
  multiChain: boolean;
  cap: number;
  fdv: number | null;
  circulating: number | null;
  supply: number | null;
  volume: number | null;
  spot: number | null;
  decimals: number | null;
  cgMint: string | null;
  cgFreeze: string | null;
  chain: Chain | null;
  pools: PoolLiquidity[];
  dropped: number;
  liquidity: number | null;
  poolCount: number | null;
  deepestShare: number | null;
  deepestAge: number | null;
  oldestAge: number | null;
  sell2: number | null;
  sell10: number | null;
  share2: number | null;
  share: number | null;
  grade: Grade | null;
  cexShare?: number | null;
  tickerCount?: number | null;
  impact100: number | null;
  over10: boolean | null;
  chainVolume: number | null;
  volumeShare: number | null;
  avg7: number | null;
  avg30: number | null;
  volumeTrend: number | null;
  exitDays: number | null;
  holders: number | null;
  holderShare: number | null;
  holderChange: number | null;
  holderWindow: number | null;
  unlabelled: number;
  capChange: number | null;
  capHistory: Point[];
  totalVolumeHistory: Point[];
  onchainHistory: Point[];
  holderHistory: Point[];
  curve: Point[];
  split: {
    name: string;
    dex: string;
    address: string;
    sold: number;
    out: number;
  }[];
  flags: RiskFlag[];
  quotes: Quote[];
  sources: Record<string, Source>;
  reasons: Record<string, string>;
}
export interface Validation {
  sampled: number;
  attempts: number;
  valid: number;
  tokens: number;
  mae: number | null;
  bias: number | null;
  within: number | null;
}
export interface Snapshot {
  version: 1 | 2;
  started: string;
  at: string;
  config: { size: number; extra: number; validation: number };
  calls: Record<string, number>;
  tickerEnrichmentCalls?: number;
  tokens: Token[];
  excluded: {
    id: string;
    mint: string;
    name: string;
    reason: string;
    source: Source;
  }[];
  sources: Source[];
  validation: Validation;
}
export interface Prior {
  at: string;
  tokens: Pick<Token, "mint" | "name" | "grade" | "share" | "liquidity">[];
}
