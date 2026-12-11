import { createHash, randomUUID } from "node:crypto";
import {
  appendFile,
  mkdir,
  readFile,
  rename,
  writeFile,
} from "node:fs/promises";

export type Provider = "CoinGecko" | "GeckoTerminal" | "Solana RPC" | "Jupiter";
export interface Source {
  provider: Provider;
  endpoint: string;
  url: string;
  fetchedAt: string;
  error?: string;
}
// Untrusted JSON is parsed in the dedicated provider adapters. Never serialize request headers.
export interface ResponseData {
  source: Source;
  body: any;
}
export const pause = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));
export async function atomic(path: string, data: unknown) {
  const temp = path + "." + randomUUID() + ".tmp";
  await writeFile(temp, JSON.stringify(data));
  await rename(temp, path);
}
export async function mapLimit<T, R>(
  rows: T[],
  limit: number,
  fn: (row: T, index: number) => Promise<R>,
) {
  const output: R[] = new Array(rows.length);
  let next = 0;
  async function worker() {
    while (next < rows.length) {
      const i = next++;
      output[i] = await fn(rows[i], i);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(limit, rows.length) }, worker),
  );
  return output;
}
const demo = process.env.COINGECKO_PLAN === "demo";
const base = "https://" + (demo ? "api" : "pro-api") + ".coingecko.com/api/v3";
const gap =
  60_000 /
  Number(process.env.COINGECKO_RATE_PER_MIN || (demo ? 100 : Infinity));
export class Collector {
  calls: Record<string, number> = {};
  slots: Record<string, number> = {};
  blocked: Record<string, number> = {};
  hits = 0;
  constructor(public dir: string) {}
  async open() {
    await mkdir(this.dir, { recursive: true });
    let log = "";
    try {
      log = await readFile(this.dir + "/calls.log", "utf8");
    } catch {}
    for (const p of log
      .trim()
      .split(/\r?\n/)
      .filter(Boolean)
      .map((p) => p.replace("Solana_RPC", "Solana RPC")))
      this.calls[p] = (this.calls[p] ?? 0) + 1;
  }
  cg(path: string) {
    const provider = path.startsWith("/onchain/")
      ? "GeckoTerminal"
      : "CoinGecko";
    return this.read(provider, base + path, path.split("?")[0]);
  }
  rpc(mints: string[]) {
    const url =
      process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
    return this.read("Solana RPC", url, "getMultipleAccounts", {
      jsonrpc: "2.0",
      id: 1,
      method: "getMultipleAccounts",
      params: [mints, { encoding: "jsonParsed", commitment: "confirmed" }],
    });
  }
  quote(query: URLSearchParams) {
    return this.read(
      "Jupiter",
      "https://lite-api.jup.ag/swap/v1/quote?" + query,
      "/swap/v1/quote",
    );
  }
  private async read(
    provider: Provider,
    url: string,
    endpoint: string,
    body?: unknown,
  ): Promise<ResponseData> {
    const cg = provider === "CoinGecko" || provider === "GeckoTerminal";
    const key = createHash("sha256")
      .update(url + JSON.stringify(body ?? ""))
      .digest("hex");
    const path = this.dir + "/" + key + ".json";
    try {
      const cached = JSON.parse(await readFile(path, "utf8"));
      this.hits++;
      return cached;
    } catch {}
    const host = cg ? "cg" : provider;
    // Custom RPC providers sometimes put access tokens in the path, query or hostname.
    const publicUrl =
      provider === "Solana RPC" && process.env.SOLANA_RPC_URL
        ? "https://solana.com/docs/rpc/http/getmultipleaccounts"
        : url;
    const source: Source = {
      provider,
      endpoint,
      url: publicUrl,
      fetchedAt: "",
    };
    for (let attempt = 0; attempt < 3; attempt++) {
      const earliest = Math.max(
        Date.now(),
        this.slots[host] ?? 0,
        this.blocked[host] ?? 0,
      );
      this.slots[host] =
        earliest + (cg ? gap : provider === "Jupiter" ? 1050 : 1200);
      await pause(Math.max(0, earliest - Date.now()));
      while ((this.blocked[host] ?? 0) > Date.now())
        await pause(this.blocked[host] - Date.now());
      source.fetchedAt = new Date().toISOString();
      if (Object.values(this.calls).reduce((a, b) => a + b, 0) >= 2280) {
        source.error = "Refresh request budget reached";
        break;
      }
      this.calls[provider] = (this.calls[provider] ?? 0) + 1;
      await appendFile(this.dir + "/calls.log", provider + "\n");
      const headers: Record<string, string> = {};
      if (cg)
        headers[demo ? "x-cg-demo-api-key" : "x-cg-pro-api-key"] =
          process.env.COINGECKO_API_KEY || "";
      if (body) headers["Content-Type"] = "application/json";
      try {
        const r = await fetch(url, {
          headers,
          redirect: "error",
          signal: AbortSignal.timeout(15000),
          ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
        });
        if (!r.ok) {
          source.error = "HTTP " + r.status;
          if (r.status !== 429 && r.status < 500) break;
          const value = r.headers.get("retry-after");
          const delay = value
            ? Number.isFinite(Number(value))
              ? Number(value) * 1000
              : Date.parse(value) - Date.now()
            : 0;
          this.blocked[host] = Math.max(
            this.blocked[host] ?? 0,
            Date.now() + Math.max(delay || 0, 1000 * 2 ** attempt),
          );
          continue;
        }
        const json = await r.json();
        if (body && json.error) {
          source.error = "RPC error " + Number(json.error.code);
          break;
        }
        delete source.error;
        const result = { source, body: json };
        await atomic(path, result);
        return result;
      } catch (e) {
        const err = e as { name?: string; cause?: { code?: string } };
        source.error =
          err.name === "TimeoutError"
            ? "Request timed out"
            : "Connection failed" +
              (err.cause?.code && /^[A-Z_0-9]+$/.test(err.cause.code)
                ? " (" + err.cause.code + ")"
                : "");
        await pause(400 * 2 ** attempt);
      }
    }
    return { source, body: null };
  }
}
