// Run against each local revision with the same browser and five isolated edits.
// Usage: CHROMIUM_PATH=/usr/bin/chromium node scripts/benchmark-png-ready.mjs http://127.0.0.1:3391
import { chromium } from "@playwright/test";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const origin = new URL(process.argv[2] ?? "http://127.0.0.1:3391");
if (!["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname)) throw Error("Use a local test deployment");
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
try {
  for (const studio of [false, true]) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
    await page.goto(new URL(studio ? "/studio" : "/", origin).href);
    const save = page.getByRole("button", { name: "Сохранить открытку", exact: true });
    const ready = () => page.waitForFunction(() => {
      const b = document.querySelector('button[aria-label="Сохранить открытку"]');
      return b && !b.matches(":disabled");
    }, undefined, { timeout: 90000 });
    await ready();
    const brandAssets = await page.evaluate(() => performance.getEntriesByType("resource")
      .filter((res) => new URL(res.name).pathname.startsWith("/brand/"))
      .map((res) => ({ path: new URL(res.name).pathname, bodyBytes: res.encodedBodySize })));
    if (studio) {
      await page.getByRole("button", { name: "Текст", exact: true }).click();
      await page.getByRole("button", { name: /＋ Свой текст/ }).click();
    } else {
      await page.getByRole("button", { name: "Свой текст", exact: true }).click();
    }
    const field = page.locator("textarea:visible").first();
    await field.fill("С Новым годом! Это тестовая открытка.");
    await ready();
    const times = [];
    for (let i = 0; i < 5; i++) {
      // Isolated edits are distinct from an active typing burst.
      await new Promise((resolve) => setTimeout(resolve, 350));
      await field.evaluate((el) => {
        el.addEventListener("input", () => {
          const start = performance.now(), b = document.querySelector('button[aria-label="Сохранить открытку"]');
          let disabled = false;
          window.__pngEdit = new Promise((resolve) => {
            const obs = new MutationObserver(() => {
              if (b.matches(":disabled")) disabled = true;
              else if (disabled) {
                obs.disconnect();
                resolve(performance.now() - start);
              }
            });
            obs.observe(b.closest("fieldset"), { attributes: true, attributeFilter: ["disabled"] });
          });
        }, { once: true, capture: true });
      });
      await field.fill("С Новым годом! Проверяем сборку открытки " + (i+1) + ".");
      const elapsed = await page.evaluate(() => Promise.race([
        window.__pngEdit,
        new Promise((_, reject) => setTimeout(() => reject(Error("No ready transition")), 30000)),
      ]));
      if (!Number.isFinite(elapsed)) throw Error("Missing edit timing");
      times.push(Math.round(elapsed * 10) / 10);
    }
    const download = page.waitForEvent("download", { timeout: 30000 });
    await save.click();
    const png = await download;
    if (png.suggestedFilename() !== "fmgu-newyear-2027.png" || (await png.failure())) throw Error("PNG download failed");
    const pngSha256 = createHash("sha256").update(await readFile(await png.path())).digest("hex");
    const sorted = [...times].sort((a,b) => a-b);
    console.log(JSON.stringify({ route: studio ? "/studio" : "/", inputToDownloadReadyMs: times, medianMs: sorted[2], png: png.suggestedFilename(), pngSha256, brandAssets }));
    await page.close();
  }
} finally {
  await browser.close();
}
