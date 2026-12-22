import sharp from "sharp";
import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
const btn = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
const ready = async (p: Page) => expect(btn(p, "Сохранить открытку")).toBeEnabled();
async function png(p: Page) {
  const download = p.waitForEvent("download");
  await btn(p, "Сохранить открытку").click();
  return readFile(await (await download).path());
}
test("separate drafts, transformations, layers, recovery", async ({ page: p }) => {
  await p.goto("/");
  await ready(p);
  await btn(p, "Университет").click();
  await p.locator(".createOwn").click();
  await p.waitForSelector(".paperBoard canvas");
  await ready(p);
  await btn(p, "Красный шар").click();
  await ready(p);
  const box = (await p.locator(".paperBoard").boundingBox())!;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + 60, y + 60, { steps: 8 });
  await p.mouse.up();
  await expect
    .poll(() =>
      p.evaluate(
        () =>
          new Promise<number>((resolve) => {
            const db = indexedDB.open("fmgu-custom-2027");
            db.onsuccess = () => {
              const req = db.result.transaction("studio").objectStore("studio").get("draft");
              req.onsuccess = () => resolve(req.result.items[0].x);
            };
          }),
      ),
    )
    .toBeGreaterThan(550);
  await btn(p, "Дублировать").click();
  await btn(p, "Ниже ↓").click();
  await p.locator(".layerRow input").first().check();
  await btn(p, "Сгруппировать").click();
  await btn(p, "Закрепить").click();
  await btn(p, "Разблокировать").click();
  await btn(p, "Разгруппировать").click();
  await btn(p, "Удалить").click();
  await expect(p.locator(".layerRow")).toHaveCount(0);
  await btn(p, "Отменить").click();
  await expect(p.locator(".layerRow")).toHaveCount(2);
  await btn(p, "Повторить").click();
  await btn(p, "Отменить").click();
  await p.getByText("Готовые открытки", { exact: true }).click();
  await ready(p);
  await expect(btn(p, "Университет")).toHaveAttribute("aria-pressed", "true");
  await p.locator(".createOwn").click();
  await p.waitForSelector(".paperBoard canvas");
  await ready(p);
  await p.reload();
  await expect(p.locator(".layerRow")).toHaveCount(2);
});
test("Cyrillic, format PNG, encrypted read-only view and tampering", async ({
  page: p,
  browser,
}) => {
  await p.goto("/studio");
  await btn(p, "Фоны").click();
  await btn(p, "Лёд").click();
  await btn(p, "Декор").click();
  await btn(p, "Снежинка").click();
  await btn(p, "Текст").click();
  await btn(p, "＋ Свой текст").click();
  await p.getByLabel("Содержимое").fill("С Новым годом, Анна!");
  await p.getByLabel("Начертание").selectOption("600");
  await p.getByLabel("Выравнивание").selectOption("left");
  await p.getByRole("slider", { name: "Размер шрифта" }).press("ArrowLeft");
  for (const [fmt, h] of Object.entries({ stories: 1920, post: 1350, square: 1080 })) {
    await p.getByLabel("Формат холста").selectOption(fmt);
    const data = await png(p);
    expect(data.readUInt32BE(16)).toBe(1080);
    expect(data.readUInt32BE(20)).toBe(h);
  }
  await btn(p, "Увеличить").click();
  const image = await png(p);
  await btn(p, "Поделиться").click();
  const telegram = p.locator("a[href*='t.me']");
  await expect(telegram).toBeVisible();
  const url = new URL((await telegram.getAttribute("href"))!).searchParams.get("url")!;
  expect(url).toContain("/studio/view#s1.");
  expect(decodeURIComponent(url)).not.toContain("Анна");
  const q = await browser.newPage();
  await q.goto(url);
  await expect(q.locator(".tray")).toHaveCount(0);
  const copy = await png(q);
  const rgba = (data: Buffer) => sharp(data).ensureAlpha().raw().toBuffer();
  expect((await rgba(copy)).equals(await rgba(image))).toBe(true);
  await q.goto(url.slice(0, -3) + "BAD");
  await expect(q.getByText(/Ссылка повреждена/)).toBeVisible();
  await q.close();
});
test("local photo, crop, reload and PNG fallback", async ({ page: p }) => {
  await p.goto("/studio");
  await btn(p, "Фото").click();
  await p.locator("input[type=file]").setInputFiles("public/brand/emblem-blue.png");
  await p.getByRole("slider", { name: "Кадрирование" }).press("ArrowRight");
  await p.getByRole("slider", { name: "По вертикали" }).press("ArrowLeft");
  await ready(p);
  await p.reload();
  await ready(p);
  await expect(p.locator(".layerRow")).toHaveCount(1);
  await btn(p, "Поделиться").click();
  await expect(p.getByText(/Для фото и больших/)).toBeVisible();
  await expect(btn(p, "Скопировать ссылку")).toBeDisabled();
  await expect(btn(p, "Сохранить изображение")).toBeEnabled();
});
test("mobile catalog and properties at narrow widths", async ({ page: p }) => {
  await p.setViewportSize({ width: 320, height: 568 });
  await p.goto("/studio");
  for (const width of [320, 375, 390, 430, 768]) {
    await p.setViewportSize({ width, height: width === 320 ? 568 : 812 });
    await btn(p, "Фигуры").click();
    await btn(p, "Круг").click();
    await p.locator(".openSettings").click();
    await expect(p.locator(".settings")).toBeVisible();
    await btn(p, "Закрыть свойства").click();
    await expect(p.locator(".paperBoard")).toBeInViewport({ ratio: 0.98 });
    expect(await p.locator(".libraryNav").evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0);
    await expect(btn(p, "Поделиться")).toBeInViewport();
  }
});
test("asset failure blocks stale export until retry", async ({ page: p }) => {
  await p.goto("/studio");
  await ready(p);
  await p.route("**/assets/campus.webp", (r) => r.abort());
  await btn(p, "Университет").click();
  await expect(p.locator(".problem")).toBeVisible();
  await expect(btn(p, "Сохранить открытку")).toBeDisabled();
  await p.unroute("**/assets/campus.webp");
  await p.locator(".problem").click();
  await ready(p);
});
test("mobile pinch changes only viewport zoom", async ({ browser, browserName }) => {
  test.skip(browserName !== "chromium", "Chromium touch input via CDP");
  const p = await browser.newPage({
    baseURL: test.info().project.use.baseURL,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  await p.goto("/studio");
  await p.locator(".libraryNav button").first().tap();
  await btn(p, "Университет").tap();
  await ready(p);
  const c = await p.context().newCDPSession(p);
  await c.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [
      { x: 130, y: 340 },
      { x: 250, y: 340 },
    ],
  });
  await c.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [
      { x: 70, y: 340 },
      { x: 310, y: 340 },
    ],
  });
  await c.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(p.locator(".magnify")).toContainText("200%");
  await btn(p, "Вписать в окно").tap();
  await expect(p.locator(".magnify")).toContainText("100%");
  await ready(p);
  await p.close();
});

test("winter illustrations are available as studio layers", async ({ page }) => {
  await page.goto("/studio");
  await ready(page);
  for (const name of ["Какао для двоих", "Дед Мороз с дипломом"]) {
    await btn(page, name).click();
    await ready(page);
  }
  await expect(page.locator(".layerRow")).toHaveCount(2);
});

test("winter stickers, recolored vectors and dusk survive reload and sharing", async ({page, browser}) => {
  await page.goto("/studio");
  await ready(page);
  await btn(page, "Снеговик").click();
  await btn(page, "Фоны").click();
  await btn(page, "Зимние сумерки").click();
  await btn(page, "Декор").click();
  await btn(page, "Еловая ветка").click();
  await btn(page, "Гирлянда").click();
  await btn(page, "Фигуры").click();
  await btn(page, "Сугроб").click();
  await btn(page, "Цвет #c11316").click();
  await page.getByLabel("Формат холста").selectOption("square");
  await ready(page);
  const image = await png(page);
  const pixels = await sharp(image).removeAlpha().raw().toBuffer();
  expect([...pixels.subarray(-3)]).toEqual([193, 19, 22]);
  await page.reload();
  await expect(page.locator(".layerRow")).toHaveCount(4);
  await ready(page);
  await btn(page, "Поделиться").click();
  const telegram = await page.locator("a[href*='t.me']").getAttribute("href");
  const other = await browser.newPage();
  await other.goto(new URL(telegram!).searchParams.get("url")!);
  await ready(other);
  const copy = await sharp(await png(other)).removeAlpha().raw().toBuffer();
  expect(copy.equals(pixels)).toBe(true);
  await other.close();
});
