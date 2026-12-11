export const cgURL =
  "https://www.coingecko.com/en/api/?utm_source=depth-index&utm_medium=referral";
export const gtURL =
  "https://www.geckoterminal.com?utm_source=depth-index&utm_medium=referral";
export const cgText = "Powered by CoinGecko API",
  gtText = "On-chain data provided by GeckoTerminal";
const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumSignificantDigits: 3,
});
const money = new Intl.NumberFormat("en-US", {
  notation: "compact",
  style: "currency",
  currency: "USD",
  maximumSignificantDigits: 3,
});
const integer = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const small = new Intl.NumberFormat("en-US", {
  minimumSignificantDigits: 2,
  maximumSignificantDigits: 2,
});
const missing = "Unavailable";
export const fmt = (v: number | null) =>
  v === null ? missing : compact.format(v);
export const usd = (v: number | null) =>
  v === null ? missing : money.format(v);
export function pct(v: number | null) {
  if (v === null) return missing;
  if (v === 0) return "0%";
  const p = v * 100;
  const formatter =
    Math.abs(p) >= 10 ? integer : Math.abs(p) >= 1 ? decimal : small;
  return formatter.format(p) + "%";
}
export function pp(v: number | null, signed = true) {
  return v === null
    ? missing
    : (signed && v > 0 ? "+" : "") + decimal.format(v) + " pp";
}
export function days(v: number | null) {
  if (v === null) return missing;
  if (v < 1) return "< 1 day";
  return (v < 10 ? decimal : integer).format(v) + (v === 1 ? " day" : " days");
}
export function poolAge(v: number | null) {
  if (v === null) return missing;
  if (v >= 365) {
    const years = decimal.format(v / 365);
    return years + (years === "1.0" ? " year" : " years");
  }
  return integer.format(v) + (Math.round(v) === 1 ? " day" : " days");
}
export const date = (s: string | number) =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(s));
export const stamp = (s: string) =>
  s.slice(0, 10) + " · " + s.slice(11, 16) + " UTC";
export const abbr = (s: string) => s.slice(0, 5) + "…" + s.slice(-5);
