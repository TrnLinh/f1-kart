// Screenshot helper for visual verification during development.
// Usage: node scripts/shot.mjs <url> <outfile> [waitMs] [keys...]
// Each key spec is "Key:holdMs" (e.g. "ArrowUp:2000") pressed sequentially
// (held via down/up) before the screenshot, or "click:x,y".
import { chromium } from "playwright-core";

const [url, out, waitMs = "1500", ...actions] = process.argv.slice(2);

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on("console", (m) => {
  if (m.type() === "error") console.log("[console.error]", m.text());
});
page.on("pageerror", (e) => console.log("[pageerror]", e.message));

await page.goto(url, { waitUntil: "networkidle" });
await page.waitForTimeout(Number(waitMs));

for (const spec of actions) {
  if (spec.startsWith("click:")) {
    const [x, y] = spec.slice(6).split(",").map(Number);
    await page.mouse.click(x, y);
    await page.waitForTimeout(300);
  } else {
    const [key, hold = "500"] = spec.split(":");
    await page.keyboard.down(key);
    await page.waitForTimeout(Number(hold));
    await page.keyboard.up(key);
  }
}

await page.screenshot({ path: out });
await browser.close();
console.log("saved", out);
