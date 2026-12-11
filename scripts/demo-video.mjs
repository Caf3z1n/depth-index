// Records the demo video (1920x1080, English captions burned in) against a running Depth Index server.
// Usage: node scripts/demo-video.mjs [baseUrl]  -> docs/demo/raw.webm, then:
//   ffmpeg -i docs/demo/raw.webm -c:v libx264 -crf 23 -pix_fmt yuv420p -movflags +faststart docs/demo.mp4
// Needs playwright-core and a Chromium (PLAYWRIGHT_CHROMIUM or the default ms-playwright path).
// Captions only describe what is on screen; every number shown comes from data/snapshot.json.
import { chromium } from "playwright-core";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const base = process.argv[2] ?? "http://localhost:3000";
const exe = process.env.PLAYWRIGHT_CHROMIUM ?? path.join(os.homedir(), "AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe");
const outDir = path.resolve(import.meta.dirname, "../docs/demo");
fs.mkdirSync(outDir, { recursive: true });
const snap = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, "../data/snapshot.json"), "utf8"));
// The token to open: the largest cap with Minimal Solana DEX depth in this edition (computed, not hard-coded).
const rated = snap.tokens.filter((t) => t.grade === "Minimal");
const minimal = rated.sort((a, b) => (b.cap ?? 0) - (a.cap ?? 0))[0];
const minimalMint = minimal?.mint;

const browser = await chromium.launch({ executablePath: exe });
const ctx = await browser.newContext({
  // 1080p video; the page is zoomed 4/3 (layout width 1440 CSS px) so editorial text stays readable.
  viewport: { width: 1920, height: 1080 },
  deviceScaleFactor: 1,
  recordVideo: { dir: outDir, size: { width: 1920, height: 1080 } },
});
await ctx.addInitScript(() => {
  window.addEventListener("DOMContentLoaded", () => {
    document.documentElement.style.zoom = "1.3333";
    const style = document.createElement("style");
    style.textContent = `
      #demo-cap { position: fixed; left: 50%; bottom: 20px; transform: translateX(-50%); z-index: 99999; max-width: 1000px;
        background: rgba(18,32,28,.93); color: #fff; font: 500 20px/1.35 "Inter Variable", system-ui, sans-serif;
        padding: 14px 26px; border-radius: 14px; text-align: center; pointer-events: none; }
      #demo-cap:empty { opacity: 0; }
      #demo-cursor { position: fixed; z-index: 100000; width: 18px; height: 18px; margin: -9px 0 0 -9px; border-radius: 50%;
        background: rgba(14,107,92,.3); border: 2px solid #0e6b5c; pointer-events: none; transition: transform .12s; }
      #demo-cursor.down { transform: scale(.7); }
      nextjs-portal { display: none !important; }`;
    document.head.appendChild(style);
    const cap = document.createElement("div");
    cap.id = "demo-cap";
    document.body.appendChild(cap);
    const cur = document.createElement("div");
    cur.id = "demo-cursor";
    cur.style.left = "-40px";
    document.body.appendChild(cur);
    window.addEventListener("mousemove", (e) => { cur.style.left = e.clientX / 1.3333 + "px"; cur.style.top = e.clientY / 1.3333 + "px"; }, true);
    window.addEventListener("mousedown", () => cur.classList.add("down"), true);
    window.addEventListener("mouseup", () => cur.classList.remove("down"), true);
  });
});
const page = await ctx.newPage();
const wait = (ms) => page.waitForTimeout(ms);
const caption = (message) => page.evaluate((h) => { const c = document.getElementById("demo-cap"); if (c) c.textContent = h; }, message);
async function moveTo(loc) {
  await loc.scrollIntoViewIfNeeded();
  const b = await loc.boundingBox();
  if (b) await page.mouse.move(b.x + b.width / 2, b.y + Math.min(b.height / 2, 300), { steps: 25 });
  await wait(250);
}
async function click(loc) { await moveTo(loc); await loc.click(); }
async function smoothScroll(px, steps = 12) { for (let i = 0; i < steps; i++) { await page.mouse.wheel(0, px / steps); await wait(40); } }
const text = (sel) => page.locator(sel).first().innerText().catch(() => "");

// 1. Question and lede
await page.goto(base, { waitUntil: "networkidle" });
await page.mouse.move(960, 540);
await caption("A market cap is price × supply. It says nothing about how much could actually be sold.");
await wait(5000);
await caption("Depth Index models sales in listed Solana DEX pools. Centralized exchanges and other chains are outside the depth model.");
await wait(5500);
await moveTo(page.locator("text=Liquidity stress test").first());
await caption("The stress test: one $100K sale into each token's Solana pools. Amber squares cross 10% modeled price impact.");
await wait(6500);

// 2. Trust box and findings
await moveTo(page.locator("text=How far to trust these numbers").first());
await caption("Before any finding, the edition says how far to trust it: the model is checked against live Jupiter quotes.");
await wait(6000);
await moveTo(page.locator("article").nth(0));
await caption("Findings are computed from the data on every refresh, with a chart and a plain-language reading each.");
await wait(5500);
await moveTo(page.locator("article").nth(2));
await caption("The bars compare modeled Solana DEX sale capacity across token categories.");
await wait(5500);
await moveTo(page.locator("article").nth(5));
await caption("The chart compares the median share of market cap sellable in Solana DEX pools across cap ranges.");
await wait(5500);

// 3. League table
await click(page.getByRole("link", { name: "League table" }).first());
await page.waitForSelector("table");
await caption("The league table ranks tokens from deepest to shallowest Solana DEX depth.");
await wait(4500);
await click(page.getByRole("button", { name: "Meme" }));
await caption("Filter by category or launchpad, search by name or mint, sort any column.");
await wait(4500);
await click(page.getByRole("button", { name: "All" }));
await wait(600);

// 4. Token file
if (minimalMint) {
  await page.goto(`${base}/token/${minimalMint}`, { waitUntil: "networkidle" });
  await page.mouse.move(700, 300, { steps: 10 });
  const name = (await text("h1")) || "this token";
  const context = minimal.cexShare > 0.5
    ? " Most of its reported ticker volume trades on centralized exchanges."
    : "";
  await caption(name + " has the largest market cap among tokens whose Solana DEX depth grades Minimal." + context);
  await wait(6500);
  const src = page.locator("button.source-trigger").first();
  await click(src);
  await caption("Every number opens its source: provider, endpoint, request URL and fetch time.");
  await wait(5500);
  await page.keyboard.press("Escape");
  await moveTo(page.locator("text=Where a $100k sale goes").first());
  await caption("The depth curve and the sale split come from each pool's reserves, as listed by the CoinGecko API.");
  await wait(6000);
  await moveTo(page.locator("h2", { hasText: "Turnover and ownership" }));
  await caption("Turnover and ownership: Solana DEX vs reported volume, days to exit 1% of supply, holder concentration.");
  await wait(6000);
  await moveTo(page.locator("h2", { hasText: "Verify the mint" }));
  await caption("Solana: supply, decimals and mint/freeze authority are read from the mint account over RPC and compared with CoinGecko.");
  await wait(6500);
  await moveTo(page.locator("h2", { hasText: "Jupiter quote check" }));
  await caption("Sampled tokens show the model next to an executable Jupiter quote (read-only, never traded).");
  await wait(5500);
  const ta = page.locator("textarea").first();
  if (await ta.count()) {
    await moveTo(ta);
    await caption("Each chart is embeddable with one iframe, and each token has a share card.");
    await wait(4500);
    await page.goto(`${base}/embed/${minimalMint}`, { waitUntil: "networkidle" });
    await wait(3500);
  }
}

// 5. Weekly report
await page.goto(`${base}/report`, { waitUntil: "networkidle" });
await page.mouse.move(600, 300, { steps: 10 });
await caption("The weekly report writes itself from the snapshot, ready for a newsletter. Markdown export included.");
await wait(5500);
await smoothScroll(900);
await caption("The report shows the deepest and shallowest Solana DEX depth among caps of $50M or more, with trading venue context where available.");
await wait(6000);

// 6. Methodology
await page.goto(`${base}/methodology`, { waitUntil: "networkidle" });
await page.mouse.move(600, 300, { steps: 10 });
await caption("The methodology shows the formulas, the grades, the validation numbers and every excluded token with its reason.");
await wait(6000);
await smoothScroll(1400, 20);
await caption("Only Solana-native tokens: bridged assets are excluded, because their market cap lives on other chains.");
await wait(6000);
await caption("Depth Index. On-chain data provided by GeckoTerminal. Powered by CoinGecko API.");
await wait(5000);
await caption("");
await wait(600);

const video = page.video();
await ctx.close();
await browser.close();
const raw = path.join(outDir, "raw.webm");
fs.renameSync(await video.path(), raw);
console.log("video:", raw);
