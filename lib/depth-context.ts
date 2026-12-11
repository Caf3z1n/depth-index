export const depthScope =
  "Depth measures on-chain DEX pools on Solana only. Centralized-exchange and other-chain liquidity is excluded.";

const percent = new Intl.NumberFormat("en-US", {
  style: "percent",
  maximumFractionDigits: 1,
});
export const venuePercent = (share: number) => percent.format(share);

export function venueContext(share: number | null | undefined) {
  if (share == null) return "";
  if (share > 0.5) return "Mostly traded on CEXs (" + venuePercent(share) + ")";
  return venuePercent(share) + " of reported ticker volume on CEXs";
}
