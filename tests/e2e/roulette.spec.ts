import { expect, test } from "@playwright/test";

test("roulette preview, chosen finale, replay and encrypted sharing", async ({ page, browser }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Рулетка", exact: true }).click();
  const modal = page.locator("dialog.roulette");
  const preview = modal.getByText("Предпросмотр");
  await modal.getByText("Снять выбор").click();
  await modal.locator(".rollPick").first().click();
  await expect(preview).toBeDisabled();
  await modal.locator(".rollPick").nth(1).click();
  await modal.getByText("Сделать финальной").click();
  await modal.getByText("Для каждой").click();
  await modal.locator("textarea").fill("Финал для проверки");
  await modal.locator(".rollPick").first().click();
  await modal.locator("textarea").fill("Первое пожелание");
  await modal.locator(".rollPick").nth(1).click();
  await expect(modal.locator("textarea")).toHaveValue("Финал для проверки");
  await modal.locator(".rollPick").first().click();
  await expect(modal.locator("textarea")).toHaveValue("Первое пожелание");
  const popup = page.waitForEvent("popup");
  await preview.click();
  const view = await popup;
  await expect(view.locator(".rolling canvas").first()).toBeVisible();
  await expect(view.locator("#description")).toContainText("Финал для проверки");
  await expect(view.locator("#description")).toContainText("Университет");
  await view.getByLabel("Повторить рулетку").click();
  await view.getByText("Показать итог сразу").click();
  await expect(view.getByLabel("Сохранить открытку")).toBeEnabled();
  await page.route("**/api/short-card", route => route.fulfill({ status: 503 }));
  await modal.getByText("Поделиться").click();
  await expect(page.locator('a[href*="t.me/"]').first()).toBeVisible();
  const href = await page.locator('a[href*="t.me/"]').first().getAttribute("href");
  const url = new URL(href!).searchParams.get("url")!;
  expect(decodeURIComponent(url)).not.toContain("Финал");
  const recipient = await browser.newPage({ reducedMotion: "reduce", viewport: { width: 320, height: 640 } });
  await recipient.goto(url);
  await expect(recipient.locator("#description")).toContainText("Финал для проверки");
  await expect(recipient.locator(".rolling")).toHaveCount(0);
  await recipient.close();
});

test("mobile roulette with all styles, shared wish and short link", async ({ page, browser }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const id = "test-ref-0123456";
  let record = {};
  let writes = 0;
  await page.route("**/api/short-card", route => {
    writes++;
    record = route.request().postDataJSON();
    return route.fulfill({ status: 201, json: { id } });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Стиль", exact: true }).click();
  await page.getByText("Рулетка", { exact: true }).click();
  const modal = page.locator("dialog.roulette");
  await expect(modal.locator(".rollGrid [aria-pressed=true]")).toHaveCount(16);
  await modal.locator(".rollPick").last().click();
  await modal.getByText("Сделать финальной").click();
  const wish = "Общее пожелание для всей ленты";
  await modal.locator("textarea").fill(wish);
  await modal.locator(".rollCheck").first().click();
  await expect(modal.locator(".rollCheck[aria-pressed=true]")).toHaveCount(15);
  await modal.locator(".rollCheck").first().click();
  await modal.getByLabel("Следующая открытка").click();
  await expect(modal.locator("textarea")).toHaveValue(wish);
  const share = modal.getByText("Поделиться");
  await share.click();
  const telegram = page.locator('a[href*="t.me/"]').first();
  await expect(telegram).toHaveAttribute("href", /test-ref-0123456/);
  const url = new URL((await telegram.getAttribute("href"))!).searchParams.get("url")!;
  await page.keyboard.press("Escape");
  await share.click();
  await expect(telegram).toHaveAttribute("href", /test-ref-0123456/);
  expect(writes).toBe(1);
  const recipient = await browser.newPage();
  await recipient.route("**/api/short-card/" + id, route => route.fulfill({ json: record }));
  await recipient.goto(url);
  const cards = recipient.locator(".rolling canvas");
  await expect(cards).toHaveCount(16);
  const ids = await cards.evaluateAll(nodes => nodes.map(node => node.getAttribute("data-style")));
  expect(new Set(ids).size).toBe(16);
  expect(ids.at(-1)).toBe("15");
  const before = await cards.first().boundingBox();
  await expect.poll(async () => (await cards.first().boundingBox())?.x).toBeLessThan(before!.x - 10);
  expect(await recipient.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(recipient.locator(".rolling")).toHaveCount(0, { timeout: 12000 });
  await expect(recipient.locator("#description")).toContainText("Красный диплом", { timeout: 12000 });
  await expect(recipient.locator("#description")).toContainText(wish);
  await recipient.close();
});

test("long individual roulette shortens and restores the finale in a fresh context", async ({ page, browser, baseURL }) => {
  const id = "test-ref-0123456";
  const messages = Array.from({ length: 16 }, (_, i) => String(i).padStart(2, "0") + "Я".repeat(218));
  await page.addInitScript(() => Object.defineProperty(window, "CompressionStream", { value: undefined }));
  let record: { design: string; tail: string; version: string };
  await page.route("**/api/short-card", route => {
    record = route.request().postDataJSON();
    return route.fulfill({ status: 201, json: { id } });
  });
  await page.goto("/");
  await page.getByText("Рулетка", {exact:true}).click();
  const modal = page.locator("dialog.roulette");
  await modal.getByText("Для каждой").click();
  for (const [i, text] of messages.entries()) {
    await modal.locator(".rollPick").nth(i).click();
    await modal.locator("textarea").fill(text);
  }
  await modal.getByText("Поделиться").click();
  const telegram = page.locator('a[href*="t.me/"]').first();
  await expect(telegram).toHaveAttribute("href", /test-ref-0123456/);
  const url = new URL(new URL((await telegram.getAttribute("href"))!).searchParams.get("url")!);
  expect(url.href.length).toBe(baseURL!.length + 44);
  expect(record!.tail.length).toBeGreaterThan(2048);
  expect(record!.tail).not.toContain(url.hash.slice(1));
  const recipient = await browser.newPage({ viewport: {width:390, height:844} });
  try {
    await recipient.route("**/api/short-card/" + id, route => route.fulfill({ json: record }));
    await recipient.goto(url.href);
    await expect(recipient.locator(".rolling canvas")).toHaveCount(16);
    await recipient.getByText("Показать итог сразу").click();
    await expect(recipient.locator("#description")).toContainText(messages[0]);
    await expect(recipient.getByLabel("Сохранить открытку")).toBeEnabled();
  } finally { await recipient.close(); }
});
