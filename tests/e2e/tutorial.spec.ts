import { expect, test } from "@playwright/test";
import { createShareLink } from "../../lib/cards/link";
import { initial } from "../../lib/cards/model";

for (const width of [320, 1440]) {
  test("skip and replay the guide without changing the draft, " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 900 });
    await page.goto("/");
    const guide = page.locator(".quickGuide");
    const more = page.getByRole("button", { name: "Ещё", exact: true });
    const replay = page.getByRole("button", { name: "Как сделать открытку" });
    await expect(guide).toContainText("1 из 3");
    await expect(guide.getByText("Пропустить")).toBeInViewport();
    await expect(page.locator(".primary")).toBeInViewport();
    await page.getByLabel("Следующий стиль", {exact:true}).click();
    await guide.getByText("Пропустить").click();
    await expect(guide).toHaveCount(0);
    await expect(more).toBeFocused();
    await more.click();
    await replay.click();
    await expect(guide).toBeFocused();
    await guide.getByText("Далее").click();
    await expect(guide).toContainText("2 из 3");
    await guide.getByLabel("Назад").click();
    await expect(guide).toContainText("1 из 3");
    await guide.getByText("Далее").click();
    await guide.getByText("Далее").click();
    await guide.getByText("Готово").click();
    await expect(page.locator(".caption small")).toHaveText("2 / 16");
    await page.reload();
    await expect(page.locator(".primary")).toBeEnabled();
    await expect(guide).toHaveCount(0);
    await more.click();
    await replay.click();
    await expect(guide).toContainText("1 из 3");
    await page.keyboard.press("Escape");
    await expect(guide).toHaveCount(0);
  });
}

test("the first display is remembered even without dismissal, including a new tab", async ({ page, context }) => {
  await page.goto("/");
  await expect(page.locator(".quickGuide")).toBeVisible();
  await expect.poll(() => page.evaluate(() => ({ ...localStorage }))).toEqual({ "fmgu-guide-2027": "1" });
  await page.reload();
  await expect(page.locator(".primary")).toBeEnabled();
  await expect(page.locator(".quickGuide")).toHaveCount(0);
  const next = await context.newPage();
  await next.goto("/");
  await expect(next.locator(".primary")).toBeEnabled();
  await expect(next.locator(".quickGuide")).toHaveCount(0);
  await next.getByRole("button", { name: "Ещё", exact: true }).click();
  await next.getByRole("button", { name: "Как сделать открытку" }).click();
  await expect(next.locator(".quickGuide")).toContainText("1 из 3");
});

test("recipient opens the gift directly and the signature fits below the card", async ({page, baseURL}) => {
  await page.emulateMedia({reducedMotion:"reduce"});
  for (const format of ["stories","post","square"] as const) {
    await page.goto(await createShareLink({ ...initial, format }, baseURL!));
    await expect(page.locator(".quickGuide")).toHaveCount(0);
    await expect(page.locator(".giftSeal .logo")).toHaveCSS("opacity","0");
    await expect(page.locator(".primary")).toBeEnabled();
    for (const [width,height] of [[320,568],[390,844],[768,1024],[1440,900]]) {
      await page.setViewportSize({width,height});
      await expect(page.locator(".councilSign")).toBeInViewport({ratio:1});
      const title = (await page.locator(".greetingTitle").boundingBox())!;
      expect(Math.abs(title.x + title.width / 2 - width / 2)).toBeLessThan(2);
    }
  }
});

test("wheel keeps the standalone recipient and expanded card in place", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto(await createShareLink(initial, baseURL!));
  await expect(page.locator(".primary")).toBeEnabled();
  const viewer = page.getByRole("dialog", { name: "Открытка на весь экран" });
  for (const [width, height] of [[1366,768], [844,390], [390,844]]) {
    await page.setViewportSize({width,height});
    await page.mouse.move(width / 2, height / 2);
    await page.mouse.wheel(0, 480);
    await expect(page.locator(".councilSign")).toBeInViewport({ratio:1});
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBe(0);
    await page.locator(".expand").click();
    await expect(viewer).toBeVisible();
    await page.mouse.move(width / 2, height / 2);
    await page.mouse.wheel(0, 480);
    await expect.poll(() => viewer.evaluate(el => [el.scrollHeight - el.clientHeight, el.scrollTop, scrollY]))
      .toEqual([0, 0, 0]);
    await expect(viewer.locator("canvas")).toBeInViewport({ratio:0.99});
    await page.keyboard.press("Escape");
    await expect(viewer).toBeHidden();
  }
});
