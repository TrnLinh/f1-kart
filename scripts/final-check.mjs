// End-to-end check: autopilot a Monza lap, screenshot the sector toast right
// after S1, then after the lap reload into the menu and confirm the saved
// best shows on the card.
import { chromium } from "playwright-core";

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on("pageerror", (e) => console.log("[pageerror]", e.message));

await page.goto("http://localhost:5199/?track=monza&auto=1", {
  waitUntil: "networkidle",
});

// Wait for S1 crossing, then screenshot the toast
await page.waitForFunction(
  () => {
    const g = window.__game?.();
    if (!g || g.state !== "running") return false;
    return g.timer.sectorDone[0];
  },
  undefined,
  { timeout: 90000 }
);
await page.waitForTimeout(400);
await page.screenshot({ path: "scratch/t10-sector.png" });
console.log("sector toast captured");

// Wait for the lap
await page.waitForFunction(
  () => window.__game?.()?.timer?.lastLapMs != null,
  undefined,
  { timeout: 120000 }
);
const lap = await page.evaluate(() => window.__game().timer.lastLapMs);
console.log("lap:", (lap / 1000).toFixed(3), "s");

// Reload into menu — the card must show the persisted best
await page.goto("http://localhost:5199/", { waitUntil: "networkidle" });
await page.waitForTimeout(800);
const bestShown = await page.evaluate(
  () => document.querySelector(".track-card-best.has")?.textContent ?? null
);
console.log("menu best shown:", bestShown);
await page.screenshot({ path: "scratch/t10-menu-best.png" });
await browser.close();
if (!bestShown) process.exit(1);
