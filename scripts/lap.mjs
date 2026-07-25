// Runs the dev autopilot on a track until a lap completes (or timeout),
// reporting progress and the final lap time. Usage:
//   node scripts/lap.mjs <trackId> [timeoutSec] [shotPrefix]
import { chromium } from "playwright-core";

const [trackId = "monza", timeoutSec = "150", prefix = ""] = process.argv.slice(2);

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on("pageerror", (e) => console.log("[pageerror]", e.message));

await page.goto(`http://localhost:5199/?track=${trackId}&auto=1`, {
  waitUntil: "networkidle",
});

const deadline = Date.now() + Number(timeoutSec) * 1000;
let lastDist = -1;
let stuckCount = 0;
let shots = 0;

while (Date.now() < deadline) {
  await page.waitForTimeout(1000);
  const s = await page.evaluate(() => {
    const g = window.__game?.();
    if (!g) return null;
    return {
      state: g.state,
      dist: Math.round(g.locator.update(g.physics.position).dist),
      speed: Math.round(g.physics.speed * 3.6),
      current: g.timer?.currentMs ?? 0,
      lastLap: g.timer?.lastLapMs ?? null,
      len: Math.round(g.track.length),
    };
  });
  if (!s) continue;
  if (s.lastLap != null) {
    console.log(
      `LAP COMPLETE ${trackId}: ${(s.lastLap / 1000).toFixed(3)}s (track ${s.len} m)`
    );
    if (prefix) await page.screenshot({ path: `${prefix}-done.png` });
    await browser.close();
    process.exit(0);
  }
  console.log(
    `${trackId} state=${s.state} dist=${s.dist}/${s.len} speed=${s.speed}km/h t=${(s.current / 1000).toFixed(1)}s`
  );
  if (prefix && s.state === "running" && ++shots % 12 === 0)
    await page.screenshot({ path: `${prefix}-${shots}.png` });
  if (s.dist === lastDist && s.state === "running" && s.speed < 5) {
    if (++stuckCount > 6) {
      console.log("STUCK — capturing screenshot");
      if (prefix) await page.screenshot({ path: `${prefix}-stuck.png` });
      await browser.close();
      process.exit(2);
    }
  } else stuckCount = 0;
  lastDist = s.dist;
}
console.log("TIMEOUT without lap");
if (prefix) await page.screenshot({ path: `${prefix}-timeout.png` });
await browser.close();
process.exit(3);
