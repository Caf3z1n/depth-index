export interface PoolLiquidity {
  address: string;
  name: string;
  dex: string;
  reserveUsd: number;
  volume24hUsd: number;
  feeRate: number;
  feeAssumed: boolean;
  createdAt: string | null;
  tokenIsBase: boolean;
}
export interface TokenInfo {
  mintAuthority: string | null;
  freezeAuthority: string | null;
  isHoneypot: boolean | string | null;
  holdersCount: number | null;
  top10Pct: number | null;
  gtScore: number | null;
  top10Source?: string;
}
export interface RiskFlag {
  id: string;
  severity: "low" | "medium" | "high";
  label: string;
  detail: string;
}
export interface PoolAllocation {
  pool: PoolLiquidity;
  sellUsd: number;
  receiveUsd: number;
}
export interface SaleEstimate {
  sellUsd: number;
  receiveUsd: number;
  costPct: number;
  allocations: PoolAllocation[];
}
export interface CalibrationPoint {
  txHash: string;
  time: string;
  sizeUsd: number;
  observedSlippage: number;
  modelSlippage: number;
}
export interface Calibration {
  depthFactor: number | null;
  poolAddress: string;
  sellsConsidered: number;
  points: CalibrationPoint[];
  medianObserved: number | null;
  medianModel: number | null;
  ratio: number | null;
  note: string;
}
