import { expect, test } from "@playwright/test";
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
test("touch swipes work before artwork, while encoding and across capture transfer", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "CDP touch events");
  await page.addInitScript(() => {
    const encode = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (callback, type, quality) {
      window.setTimeout(() => encode.call(this, callback, type, quality), 520);
    };
  });
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(/\/assets\/(?:small\/)?campus\.webp$/, async (r) => {
    await gate;
    await r.continue();
  });
  await page.goto("/");
  const client = await page.context().newCDPSession(page);
  const swipe = async () => {
    await client.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: 264, y: 280 }],
    });
    for (let x = 240; x >= 90; x -= 30)
      await client.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x, y: 282 }],
      });
    await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };
  const save = page.getByRole("button", { name: "Сохранить открытку" });
  await expect(save).toBeEnabled();
  try {
    await swipe();
    await expect(page.locator(".veil")).toHaveText("Ваша открытка собирается…");
    await expect(save).toBeDisabled();
    await swipe();
    await expect(page.locator(".caption")).toContainText("Зимняя ночь");
    await expect(page.locator(".expand")).toBeVisible();
    await expect(save).toBeDisabled();
    await swipe();
    await expect(page.locator(".caption")).toContainText("4 / 16");
  } finally {
    release();
  }
  await expect(save).toBeEnabled();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
});
test("decorative motion can be disabled and reduced motion keeps the scene still", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const scene = page.locator(".winterScene");
  await expect(scene).toBeVisible();
  expect(await scene.evaluate((n) => n.getAnimations({ subtree: true }).length)).toBe(0);
  await page.getByRole("button", { name: "Ещё" }).click();
  await page.getByRole("button", { name: "Выключить эффекты" }).click();
  await expect(scene).toBeHidden();
  await page.getByRole("button", { name: "Включить эффекты" }).click();
  await expect(scene).toBeVisible();
});


test("lightweight preview is visible before full artwork and only full canvas can export", async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/assets/plane.webp", async (r) => {
    await gate;
    await r.continue();
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const save = page.getByRole("button", { name: "Сохранить открытку" });
  try {
    await expect(page.locator(".poster canvas")).toHaveAttribute("aria-hidden", "false");
    await expect(page.locator(".previewQuality")).toHaveCount(0);
    await expect(page.locator(".veil")).toHaveCount(0);
    await expect(page.locator(".poster canvas")).toBeVisible();
    await expect(save).toBeDisabled();
    await expect(page.locator(".expand")).toHaveCount(0);
    await page.getByRole("button", { name: "Следующий стиль" }).click();
    await expect(page.locator(".caption")).toContainText("Университет");
    await page.getByRole("button", { name: "Предыдущий стиль" }).click();
    await expect(page.locator(".poster canvas")).toHaveAttribute("aria-hidden", "false");
    await expect(page.locator(".previewQuality")).toHaveCount(0);
    await expect(save).toBeDisabled();
  } finally { release(); }
  await expect(save).toBeEnabled();
  await expect(page.locator(".previewQuality")).toHaveCount(0);
  await expect(page.locator(".expand")).toBeVisible();
});


test("the whole ice card tilts with the finger, reverses and settles without changing style", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Сохранить открытку" })).toBeEnabled();
  const poster = page.locator(".deck .poster");
  const bounds = (await poster.boundingBox())!;
  const x = bounds.x + bounds.width / 2;
  const y = bounds.y + bounds.height / 2;
  const tilt = () => poster.evaluate((el) => parseFloat(getComputedStyle(el).rotate));
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 100, y, { steps: 5 });
  await expect.poll(tilt).toBeGreaterThan(8);
  await page.mouse.move(x - 100, y, { steps: 8 });
  await expect.poll(tilt).toBeLessThan(-8);
  await page.mouse.move(x, y, { steps: 5 });
  await page.mouse.up();
  await expect.poll(tilt).toBeCloseTo(0, 1);
  await expect(page.locator(".caption")).toContainText("1 / 16");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 100, y, { steps: 5 });
  await expect.poll(tilt).toBe(0);
  await page.mouse.up();
  await expect(page.locator(".caption")).toContainText("2 / 16");
});

test("laptop trackpad and mouse switch styles in the deck and fullscreen", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/");
  const expand = page.locator(".expand");
  await expand.hover();
  const caption = page.locator(".caption");
  await page.mouse.wheel(2, 90);
  await page.mouse.wheel(12, 0);
  await expect(caption).toContainText("1 / 16");
  await page.mouse.wheel(70, 0);
  await page.mouse.wheel(65, 0);
  await expect(caption).toContainText("2 / 16");
  const drag = async (selector: string) => {
    const box = (await page.locator(selector).boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 110, y, { steps: 6 });
    await page.mouse.up();
  };
  await drag(".poster");
  await expect(caption).toContainText("3 / 16");
  await expect(page.locator(".full")).toBeHidden();
  await expand.click();
  await drag(".fullCard");
  await expect(caption).toContainText("4 / 16");
  await expect(page.locator(".full .veil")).toHaveCount(0);
  await page.locator(".fullCard").hover();
  await page.mouse.wheel(-95, 0);
  await expect(caption).toContainText("3 / 16");
  await expect(page.locator(".full .veil")).toHaveCount(0);
  await expect(page.locator(".full")).toBeVisible();
  expect(
    await page.evaluate(() => {
      const pixels = (selector: string) =>
        document.querySelector<HTMLCanvasElement>(selector)!.toDataURL();
      return pixels(".full canvas") === pixels(".poster canvas");
    }),
  ).toBe(true);
  await page.keyboard.press("Escape");
  await expect(expand).toBeVisible();
});


test("quick navigation leaves only the latest card and its export", async ({ page }) => {
  await page.goto("/");
  const save = page.getByRole("button", { name: "Сохранить открытку" });
  await expect(save).toBeEnabled();
  const next = page.getByRole("button", { name: "Следующий стиль" });
  await next.evaluate((el: HTMLElement) => { for (let i = 0; i < 4; i++) el.click(); });
  await expect(page.locator(".caption")).toContainText("5 / 16");
  await expect(save).toBeEnabled();
  await expect(page.locator(".previewQuality")).toHaveCount(0);
  await expect.poll(() => page.locator(".poster").evaluate(
    (el) => el.getAnimations().filter((a) => a.playState === "running").length
  )).toBe(0);
  await expect(page.locator(".deck")).not.toHaveAttribute("data-dragging", "");
});

test("mobile starts with only the current full-size artwork", async ({ page }) => {
  const paths = new Set<string>();
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (/^\/assets\/[^/]+\.webp$/.test(path)) paths.add(path);
  });
  await page.goto("/");
  await expect(page.locator(".primary")).toBeEnabled();
  await page.waitForLoadState("networkidle");
  expect([...paths].sort()).toEqual(["/assets/folds.webp", "/assets/paper.webp", "/assets/plane.webp"]);
  await page.getByRole("button", { name: "Следующий стиль" }).click();
  await expect(page.locator(".primary")).toBeEnabled();
  expect(paths.has("/assets/campus.webp")).toBe(true);
});

test("header actions fit without crossing the title or the viewport", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".primary")).toBeEnabled();
  for (const width of [320, 360, 380, 390, 520, 521, 760, 900, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    const [brand, create, more] = await page.locator("header :is(.brand, .createOwn, [popoverTarget])")
      .evaluateAll((items) => items.map((item) => item.getBoundingClientRect().toJSON()));
    expect(brand.right).toBeLessThan(create.left);
    expect(create.right).toBeLessThanOrEqual(more.left);
    expect(more.right).toBeLessThanOrEqual(width);
    expect(create.height).toBeGreaterThanOrEqual(44);
  }
  await page.getByRole("button", { name: "Ещё" }).click();
  await expect(page.getByRole("button", { name: "Сбросить открытку" })).toBeVisible();
});

test("mobile settings move with the card, reverse and respect reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await expect(page.locator(".primary")).toBeEnabled();
  const sheet = page.locator(".inspector");
  const text = page.getByRole("button", { name: "Текст", exact: true });
  const sizes = () => sheet.evaluate(el => ({
    panel: el.clientHeight,
    card: document.querySelector(".deck .poster")!.clientHeight,
  }));
  const closed = await sizes();
  await text.tap();
  const middle = await sheet.evaluate(el => {
    const motion = el.getAnimations().find(a =>
      a instanceof CSSTransition && a.transitionProperty === "height");
    if (!motion) throw Error("Missing sheet transition");
    motion.pause();
    motion.currentTime = Number(motion.effect!.getTiming().duration) / 2;
    const frame = { panel: el.clientHeight, card: document.querySelector(".deck .poster")!.clientHeight };
    motion.play();
    return frame;
  });
  // The caption and the deck also affect the available card height.
  await page.evaluate(async () => {
    const transitions = document.getAnimations().filter(a => a instanceof CSSTransition);
    await Promise.allSettled(transitions.map(a => a.finished));
  });
  const opened = await sizes();
  expect(middle.panel).toBeGreaterThan(closed.panel);
  expect(middle.panel).toBeLessThan(opened.panel);
  expect(middle.card).toBeLessThan(closed.card);
  expect(middle.card).toBeGreaterThan(opened.card);
  await expect(page.getByRole("button", { name: "Свой текст" })).toBeInViewport();

  await text.tap();
  await page.getByRole("button", { name: "Формат", exact: true }).dispatchEvent("click");
  await expect(page.locator(".formats")).toBeInViewport();
  await expect.poll(sizes).toEqual(opened);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.keyboard.press("Escape");
  await expect(sheet.locator("#panel")).toBeHidden();
  await text.tap();
  expect(await sizes()).toEqual(opened);
  expect(await sheet.evaluate(el => el.getAnimations().length)).toBe(0);
});
