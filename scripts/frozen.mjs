// Capture production UI evidence without placing review material in public/.
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
const out = "review/frozen";
const origin = "http://127.0.0.1:3027";
await mkdir(out, { recursive: true });
const browser = await chromium.launch();
const metrics = [];
const sizes = [
  [320, 568],
  [375, 812],
  [390, 844],
  [430, 932],
  [768, 1024],
  [1024, 768],
  [1440, 900],
  [1920, 1080],
];
try {
  for (const reducedMotion of ["no-preference", "reduce"]) {
    const prefix = reducedMotion === "reduce" ? "still" : "motion";
    const p = await browser.newPage({ reducedMotion });
    const button = (name) => p.getByRole("button", { name, exact: true });
    p.setDefaultTimeout(10000);
    await p.goto(origin);
    await p.waitForSelector(".actions:enabled .primary");
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(450);
      await p.screenshot({ path: out + "/" + prefix + "-" + width + ".png" });
      const data = await p.evaluate(() => {
        const visible = [...document.querySelectorAll("button, a,select")].filter(
          (e) => e.checkVisibility() && e.getBoundingClientRect().height > 0,
        );
        const small = visible
          .filter((e) => e.offsetWidth < 44 || e.offsetHeight < 44)
          .map((e) => [
            e.getAttribute("aria-label") || e.textContent.trim().slice(0, 24),
            e.offsetWidth,
            e.offsetHeight,
          ]);
        const hits = visible
          .filter((e) => {
            const r = e.getBoundingClientRect();
            if (r.y < 0 || r.bottom > innerHeight || !e.closest(".artboard,.tools,.dock,header"))
              return false;
            return !e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
          })
          .map((e) => e.className);
        return {
          overflow: document.documentElement.scrollWidth > innerWidth,
          small,
          hits,
          animated: document.querySelector(".winterScene").getAnimations({ subtree: true }).length,
          lite: document.querySelector("main").hasAttribute("data-lite"),
        };
      });
      metrics.push({ width, height, prefix, ...data });
      assert.equal(data.overflow, false);
      if (prefix === "still") assert.equal(data.animated, 0);
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await button("Стиль").click();
    await p.waitForTimeout(500);
    await p.screenshot({ path: out + "/" + prefix + "-sheet.png" });
    await button("Свернуть панель").click();
    await button("Ещё").click();
    await button("Выключить эффекты").click();
    assert.equal(await p.locator(".winterScene").isVisible(), false);
    await p.close();
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      reducedMotion,
      recordVideo: { dir: "test-results/ice-video", size: { width: 390, height: 844 } },
    });
    const v = await context.newPage();
    const video = v.video();
    await v.goto(origin);
    await v.waitForSelector(".actions:enabled .primary");
    await v.waitForTimeout(650);
    const client = await context.newCDPSession(v);
    for (let i = 0; i < 2; i++) {
      await client.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x: 282, y: 315 }],
      });
      for (let x = 264; x > 93; x -= 30)
        await client.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x, y: 315 }],
        });
      await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await v.waitForTimeout(240);
    }
    await v.waitForSelector(".actions:enabled .primary");
    assert.match(await v.locator(".caption").innerText(), /Зимняя ночь/);
    for (const name of [
      "Стиль",
      "Текст",
      "Подпись",
      "Формат",
      "Свернуть панель",
      "Сохранить открытку",
    ]) {
      await v.getByRole("button", { name, exact: true }).tap();
      await v.waitForTimeout(580);
    }
    await v.waitForTimeout(600);
    await context.close();
    await video.saveAs(out + "/" + prefix + ".webm");
  }
} finally {
  await browser.close();
  await writeFile(out + "/viewports.json", JSON.stringify(metrics, null, 2) + "\n");
  console.log(metrics.filter((m) => m.hits.length || m.small.length).slice(0, 3));
}
