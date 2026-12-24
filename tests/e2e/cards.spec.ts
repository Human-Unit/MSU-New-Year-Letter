import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { formats } from "../../lib/cards/model";
import { templates } from "../../lib/cards/templates";
import { greetings } from "../../lib/cards/greetings";

const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
const save = (p: Page) => button(p, "Сохранить открытку");
const canvas = (p: Page) => p.locator(".poster canvas");

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(save(page)).toBeEnabled();
});

test("local NT Somic and both emblem variants are loaded", async ({ page }) => {
  const assets = await page.evaluate(async () => {
    const fonts = await Promise.all(
      [400, 500, 600, 700].map((w) =>
        document.fonts.load(`${w} 48px "NT Somic"`, "Новый год 2027"),
      ),
    );
    return {
      loaded: fonts.every(
        (faces) => faces.length > 0 && faces.every((face) => face.status === "loaded"),
      ),
      family: getComputedStyle(document.querySelector("h1")!).fontFamily,
      paths: performance.getEntriesByType("resource").map((r) => new URL(r.name).pathname),
    };
  });
  expect(assets.loaded).toBe(true);
  expect(assets.family).toContain("NT Somic");
  expect(assets.paths).toEqual(
    expect.arrayContaining([
      "/fonts/nt-somic.woff2",
      "/brand/emblem-blue.webp",
      "/brand/emblem-light.webp",
    ]),
  );
});

for (const path of ["/fonts/nt-somic.woff2", "/brand/emblem-light.webp", "/assets/plane.webp"]) {
  test("failed asset blocks export until retry: " + path, async ({ page }) => {
    await page.route("**" + path, (route) => route.abort());
    await page.reload();
    await expect(page.getByRole("status")).toContainText("Не удалось загрузить");
    await expect(save(page)).toBeDisabled();
    await expect(button(page, "Поделиться")).toBeDisabled();
    await button(page, "Текст").click();
    await button(page, "Свой текст").click();
    await page.fill("textarea", "С Новым годом!");
    await page.unroute("**" + path);
    await button(page, "Повторить").click();
    await expect(save(page)).toBeEnabled();
    await expect(page.locator("textarea")).toHaveValue("С Новым годом!");
  });
}

async function download(page: Page, height = 1920) {
  await save(page).click();
  const [download] = await Promise.all([page.waitForEvent("download"), button(page, "Сохранить изображение").click()]);
  expect(download.suggestedFilename()).toBe("fmgu-newyear-2027.png");
  const data = await readFile(await download.path());
  expect(data.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  expect([data.readUInt32BE(16), data.readUInt32BE(20)]).toEqual([1080, height]);
  expect(
    await canvas(page).evaluate(async (el, encoded) => {
      const image = await createImageBitmap(
        await (await fetch("data:image/png;base64," + encoded)).blob(),
      );
      const tmp = document.createElement("canvas");
      tmp.width = image.width;
      tmp.height = image.height;
      const g = tmp.getContext("2d")!;
      g.drawImage(image, 0, 0);
      const a = g.getImageData(0, 0, 1080, image.height).data;
      const b = (el as HTMLCanvasElement)
        .getContext("2d")!
        .getImageData(0, 0, 1080, image.height).data;
      return a.every((v, i) => v === b[i]);
    }, data.toString("base64")),
  ).toBe(true);
  return download;
}

for (const [key, format] of Object.entries(formats))
  for (const style of templates) {
    test(
      style.id +
        (key === "stories" ? "" : "-" + key) +
        " PNG with short, default and 220 characters",
      async ({ page }, info) => {
        await button(page, "Формат").click();
        await button(page, format.name).click();
        await button(page, "Стиль").click();
        if (!(await button(page, style.name).isVisible()))
          await button(page, "Все 16 стилей").click();
        await button(page, style.name).click();
        await expect(button(page, style.name)).toHaveAttribute("aria-pressed", "true");
        await (await download(page, format.height)).saveAs(info.outputPath(style.id + ".png"));
        await button(page, "Текст").click();
        await button(page, "Свой текст").click();
        await page.fill("textarea", "Счастья!");
        await download(page, format.height);
        await button(page, "Подпись").click();
        await page.fill("[name=recipient]", "А".repeat(40));
        await page.fill("[name=sender]", "Я".repeat(40));
        await download(page, format.height);
        const text = "Пусть каждый новый день приносит тепло, вдохновение и радость. "
          .repeat(4)
          .slice(0, 220);
        await button(page, "Текст").click();
        await page.fill("textarea", text);
        await (await download(page, format.height)).saveAs(info.outputPath(style.id + "-long.png"));
        await button(page, "Подпись").click();
        await page.fill("[name=recipient]", "");
        await page.fill("[name=sender]", "");
        await download(page, format.height);
        await button(page, "Текст").click();
        await page.fill("textarea", "д".repeat(220));
        await expect(save(page)).toBeEnabled();
        await page.fill("textarea", "а\n".repeat(28));
        await expect(page.getByRole("status")).toContainText("не помещается");
        await expect(save(page)).toBeDisabled();
      },
    );
  }

test("catalog, custom draft, boundaries and reset", async ({ page }) => {
  await button(page, "Текст").click();
  const desc = page.locator("#description");
  const original = await desc.textContent();
  for (const [index, cat] of greetings.entries()) {
    await page.selectOption("select", String(index));
    for (const wish of cat.items) {
      await expect(desc).toContainText(wish);
      await button(page, "Следующее пожелание").click();
    }
  }
  await button(page, "Предыдущее пожелание").click();
  await expect(desc).toContainText(greetings[greetings.length - 1].items[5]);
  await button(page, "Свой текст").click();
  await expect(save(page)).toBeDisabled();
  await page.fill("textarea", "я".repeat(221));
  await expect(page.locator("#length")).toHaveText("221 / 220");
  await expect(save(page)).toBeDisabled();
  await page.fill("textarea", "Мир\n<em>Снег</em>");
  await button(page, "Подпись").click();
  await page.fill("input[name=sender]", "А".repeat(41));
  await expect(save(page)).toBeDisabled();
  await expect(page.locator("#sender-error")).toBeVisible();
  await expect(page.locator("#sender")).toHaveAttribute("aria-invalid", "true");
  await page.fill("input[name=sender]", "Анна");
  await button(page, "Стиль").click();
  await button(page, "Зимняя ночь").click();
  await expect(desc).toContainText("Анна");
  await expect(desc).toContainText("Создано в конструкторе");
  await button(page, "Текст").click();
  await button(page, "Готовое").click();
  await button(page, "Свой текст").click();
  await expect(page.locator("textarea")).toHaveValue("Мир\n<em>Снег</em>");
  await button(page, "Ещё").click();
  await button(page, "Сбросить открытку").click();
  await button(page, "Сбросить").click();
  await expect(desc).toHaveText(original!);
  await button(page, "Подпись").click();
  await expect(page.locator("input[name=sender]")).toHaveValue("");
  await expect(page.locator("#fields")).toBeVisible();
});

test("private draft and no share support", async ({ page, context }) => {
  const urls: string[] = [];
  page.on("request", (r) => urls.push(r.url() + (r.postData() || "")));
  await page.evaluate(() => Object.defineProperty(navigator, "share", { value: undefined }));
  const marker = "PrivateTest7329";
  await button(page, "Текст").click();
  await button(page, "Свой текст").click();
  await page.fill("textarea", marker);
  await button(page, "Подпись").click();
  await page.fill("input[name=recipient]", marker);
  await page.fill("input[name=sender]", marker);
  await expect(button(page, "Поделиться")).toBeEnabled();
  await button(page, "Поделиться").click();
  await expect(page.getByText(/Системное меню/)).toHaveCount(0);
  await button(page, "Instagram").click();
  await expect(page.locator(".igHelp")).toContainText("Сохрани");
  await Promise.all([page.waitForEvent("download"), button(page, "Сохранить изображение").click()]);
  await expect(page.getByText("Открыть PNG")).toHaveAttribute("href", /^blob:/);
  expect(
    JSON.stringify([
      urls,
      page.url(),
      await context.storageState({ indexedDB: true }),
      await page.evaluate(() => JSON.stringify(sessionStorage)),
    ]),
  ).not.toContain(marker);
});

test("sharing current PNG, cancellation, rejection and unsupported file", async ({ page }) => {
  await page.evaluate(() => {
    Object.defineProperty(navigator, "share", {
      value: async ({ files, url }: ShareData) => {
        if (url) {
          document.body.dataset.sentUrl = url;
          return;
        }
        const file = files![0];
        const img = await createImageBitmap(file);
        const tmp = document.createElement("canvas");
        tmp.width = img.width;
        tmp.height = img.height;
        tmp.getContext("2d")!.drawImage(img, 0, 0);
        const original = document.querySelector<HTMLCanvasElement>(".poster canvas")!;
        document.body.dataset.shared = String(
          tmp.toDataURL() === original.toDataURL() && file.type === "image/png",
        );
        if (document.body.dataset.throw) throw new DOMException("", document.body.dataset.throw);
      },
    });
    Object.defineProperty(navigator, "canShare", {
      value: () => !document.body.dataset.unsupported,
    });
  });
  await button(page, "Текст").click();
  await button(page, "Свой текст").click();
  await page.fill("textarea", "Один");
  await expect(save(page)).toBeEnabled();
  await page.fill("textarea", "Два");
  expect(await button(page, "Поделиться").isDisabled()).toBe(true);
  await button(page, "Поделиться").click();
  await button(page, "Системное меню (PNG)").click();
  await expect(page.locator("body")).toHaveAttribute("data-shared", "true");
  for (const name of ["AbortError", "NotAllowedError"]) {
    await page.evaluate((n) => {
      document.body.dataset.throw = n;
      delete document.body.dataset.shared;
    }, name);
    await button(page, "Системное меню (PNG)").click();
    await expect(page.locator("body")).toHaveAttribute("data-shared", "true");
    if (name === "AbortError") await expect(page.locator(".feedback")).toBeEmpty();
    else await expect(page.locator(".feedback")).toContainText("Не удалось");
  }
  await page.evaluate(() => {
    document.body.dataset.unsupported = "yes";
  });
  await button(page, "Закрыть").click();
  await button(page, "Поделиться").click();
  await button(page, "Системное меню (ссылка)").click();
  await expect(page.locator("body")).toHaveAttribute("data-sent-url", /#v[23]\./);
});

test("null blob and exceptions can be retried", async ({ page }) => {
  await button(page, "Текст").click();
  await button(page, "Свой текст").click();
  await page.evaluate(() => {
    const real = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (cb) {
      HTMLCanvasElement.prototype.toBlob = () => {
        HTMLCanvasElement.prototype.toBlob = real;
        throw Error();
      };
      cb(null);
    };
  });
  await page.fill("textarea", "Добрых встреч!");
  await button(page, "Повторить").click();
  await button(page, "Повторить").click();
  await expect(save(page)).toBeEnabled();
  await expect(page.locator("textarea")).toHaveValue("Добрых встреч!");
});

test("mobile style navigation, Unicode, fresh download and reset", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await button(page, "Предыдущий стиль").click();
  await button(page, "Стиль").click();
  await expect
    .poll(() =>
      button(page, templates[templates.length - 1].name).evaluate((el) => {
        const rect = el.getBoundingClientRect();
        return rect.left >= 0 && rect.right <= innerWidth;
      }),
    )
    .toBe(true);
  await button(page, "Текст").click();
  await button(page, "Свой текст").click();
  await page.fill("textarea", "С Новым годом!\n2027 • Dushanbe 👩🏽‍🎓");
  await expect(page.locator("#length")).toHaveText("32 / 220");
  await download(page);
  await button(page, "Ещё").click();
  await button(page, "Сбросить открытку").click();
  await button(page, "Сбросить").click();
  await button(page, "Стиль").click();
  await expect
    .poll(() =>
      button(page, "Фирменный").evaluate((el) => {
        const rect = el.getBoundingClientRect();
        return rect.left >= 0 && rect.right <= innerWidth;
      }),
    )
    .toBe(true);
});

test("random greeting follows the category and leaves the card and draft intact", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await button(page, "Стиль").click();
  await button(page, "Университет").click();
  await button(page, "Текст").click();
  await button(page, "Свой текст").click();
  await page.fill("textarea", "Зимний вечер");
  await button(page, "Подпись").click();
  await page.fill("#recipient", "Дорогая Мадина!");
  await button(page, "Текст").click();
  await button(page, "Готовое").click();
  for (let i = 0; i < 5; i++) {
    const last = await page.locator(".wish p").textContent();
    await button(page, "Случайное пожелание").click();
    const next = await page.locator(".wish p").textContent();
    expect(next).not.toBe(last);
    const cat = Number(await page.locator("select").inputValue());
    const pos = greetings[cat].items.indexOf(next!);
    expect(pos).toBeGreaterThanOrEqual(0);
    await expect(page.locator(".pager small")).toHaveText(pos + 1 + " / 6");
    await expect(page.locator("#description")).toContainText(next!);
  }
  await expect(page.locator("#description")).toContainText("Дорогая Мадина!");
  await button(page, "Стиль").click();
  await expect(button(page, "Университет")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(button(page, "Стиль")).toBeFocused();
  await button(page, "Текст").click();
  await expect(canvas(page)).toBeInViewport({ ratio: 0.98 });
  await button(page, "Свой текст").click();
  await expect(page.locator("textarea")).toHaveValue("Зимний вечер");
});
test("motion responds to reduced motion preferences", async ({ page }) => {
  await page.evaluate(() => {
    const el = document.querySelector<HTMLCanvasElement>(".poster canvas")!;
    const animate = el.animate.bind(el);
    el.animate = (frames, options) => {
      el.dataset.duration = String(typeof options === "object" ? options.duration : options);
      return animate(frames, options);
    };
  });
  await button(page, "Следующий стиль").click();
  await button(page, "Текст").click();
  await expect(canvas(page)).toHaveAttribute("data-duration", "220");
  await button(page, "Следующее пожелание").click();
  await expect(canvas(page)).toHaveAttribute("data-duration", "145");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await canvas(page).evaluate((el) => el.removeAttribute("data-duration"));
  await button(page, "Предыдущий стиль").click();
  await expect(save(page)).toBeEnabled();
  expect(await canvas(page).getAttribute("data-duration")).toBeNull();
});
test("responsive, keyboard and focus", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Создать свою открытку" })).toBeFocused();
  for (const name of [
    "Ещё",
    "Предыдущий стиль",
    "Открыть на весь экран",
    "Следующий стиль",
    "Стиль",
    "Текст",
    "Подпись",
    "Формат",
    "Пропустить",
    "Далее",
    "Предпросмотр",
    "Рулетка",
  ]) {
    await page.keyboard.press("Tab");
    await expect(button(page, name)).toBeFocused();
  }
  await page.keyboard.press("Tab");
  await expect(page.locator("#section-0 .giftOptions summary")).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(button(page, "Салют")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(button(page, "Фирменный")).toBeFocused();
  expect(await page.locator(":focus").evaluate((el) => getComputedStyle(el).outlineWidth)).toBe(
    "3px",
  );
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(button(page, "Университет")).toHaveAttribute("aria-pressed", "true");
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [390, 844],
    [430, 932],
    [768, 1024],
    [1440, 900],
    [1280, 720],
    [640, 360],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(button(page, "Подпись")).toHaveAttribute("aria-controls", "section-2");
    if (!(await page.locator("#sender").isVisible())) await button(page, "Подпись").click();
    await page.locator("input[name=sender]").focus();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    expect(
      await page.evaluate(() =>
        Array.from(document.querySelectorAll("button,input,select")).every((el) => {
          const { width, height } = el.getBoundingClientRect();
          return !width || (width >= 44 && height >= 44);
        }),
      ),
    ).toBe(true);
    await expect(canvas(page)).toHaveAttribute("width", "1080");
  }
});
test("private link, social destinations, clipboard, fresh device and damaged fragment", async ({
  page,
  browser,
  request,
}) => {
  const name = "Дорогая Мадина!";
  const text = "Зимняя ёлка, счастье и свет!\nПусть сбываются мечты.";
  const sender = "Твой друг Рустам";
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text: string) => {
          document.body.dataset.clip = text;
        },
      },
    }),
  );
  await button(page, "Формат").click();
  await button(page, formats.square.name).click();
  await button(page, "Стиль").click();
  await button(page, "Университет").click();
  await button(page, "Текст").click();
  await button(page, "Свой текст").click();
  await page.fill("textarea", text);
  await button(page, "Подпись").click();
  await page.fill("#recipient", name);
  await page.fill("#sender", sender);
  await button(page, "Поделиться").click();
  await button(page, "Скопировать ссылку").click();
  const url = (await page.locator("body").getAttribute("data-clip"))!;
  expect(new URL(url).pathname).toBe("/c/12");
  expect(new URL(url).hash).toMatch(/^#v[23]\./);
  expect(decodeURIComponent(url)).not.toContain(name);
  for (const [network, host, param] of [
    ["Telegram", "t.me", "url"],
    ["Facebook", "www.facebook.com", "u"],
    ["WhatsApp", "wa.me", "text"],
  ]) {
    const a = page.getByRole("link", { name: network });
    const target = new URL((await a.getAttribute("href"))!);
    expect(target.host).toBe(host);
    expect(target.searchParams.get(param)).toBe(url);
  }
  await button(page, "Скопировать текст публикации").click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-clip",
    [name, text, sender].join("\n\n"),
  );
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.fill("#sender", "Новая подпись");
  await button(page, "Поделиться").click();
  await button(page, "Скопировать ссылку").click();
  await expect(page.locator("body")).not.toHaveAttribute("data-clip", url);
  const receiver = await browser.newPage({ viewport: { width: 375, height: 667 }, hasTouch: true });
  try {
    const network: string[] = [];
    receiver.on("request", (req) => network.push(req.url() + (req.postData() || "")));
    await receiver.goto(url);
    await expect(save(receiver)).toBeEnabled();
    await expect(receiver.locator(".recipientScene")).toBeVisible();
    await expect(receiver.locator(".stage")).toHaveAttribute("data-arrived", "");
    await expect(receiver.locator(".recipientSnow i")).toHaveCount(42);
    await button(receiver, "Выключить эффекты").click();
    await expect(receiver.locator(".recipientSnow")).toBeHidden();
    await expect(save(receiver)).toBeEnabled();
    await button(receiver, "Включить эффекты").click();
    await expect(receiver.locator(".recipientSnow")).toBeVisible();
    await receiver.emulateMedia({ reducedMotion: "reduce" });
    await expect(receiver.locator(".recipientSnow")).toBeHidden();
    for (const content of [name, text, sender])
      await expect(receiver.locator("#description")).toContainText(content);
    await expect(receiver.locator("input,select,.strip,.formats,.reset")).toHaveCount(0);
    await download(receiver, 1080);
    await button(receiver, "Поделиться").click();
    await expect(receiver.getByRole("link", { name: "Telegram" })).toHaveAttribute(
      "href",
      "https://t.me/share/url?url=" + encodeURIComponent(url),
    );
    await button(receiver, "Закрыть").click();
    for (const v of [name, text, sender, new URL(url).hash.slice(4)])
      expect(decodeURIComponent(network.join(" "))).not.toContain(v);
    const preview = await request.get(url.split("#")[0], {
      headers: { "User-Agent": "TelegramBot (like TwitterBot)" },
    });
    const html = await preview.text();
    expect(html).toContain('property="og:image"');
    expect(html).toContain("/cover/campus-square");
    expect(html).not.toContain(name);
    await receiver.goto(url.slice(0, -10));
    await expect(receiver.getByText("Открытка не открылась")).toBeVisible();
    await expect(receiver.locator("canvas")).toHaveCount(0);
    await receiver.getByRole("link", { name: "Создать свою открытку" }).click();
    await expect(receiver.locator(".tools")).toBeVisible();
  } finally {
    await receiver.close();
  }
});
test("manual copy when clipboard denied", async ({ page }) => {
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  await button(page, "Поделиться").click();
  await button(page, "Скопировать ссылку").click();
  await expect(page.getByLabel("Для копирования")).toHaveValue(/\/c\/[0-9a-f][0-2]#p[0-9a-z]{1,2}$/);
});
test("public Open Graph images have the required dimensions for every design", async ({
  request,
  browserName,
}) => {
  for (const t of templates)
    for (const format of Object.keys(formats)) {
      const design = t.id + "-" + format;
      const page = await request.get("/card/" + design, {
        headers: {
          "User-Agent":
            browserName === "chromium"
              ? "facebookexternalhit/1.1"
              : browserName === "webkit"
                ? "WhatsApp/2.19.81"
                : "TelegramBot (like TwitterBot)",
        },
      });
      const html = await page.text();
      expect(html.split("</head>")[0]).toContain("/cover/" + design);
      expect(html).toContain("noindex");
      expect(html).toContain("no-referrer");
      const image = await request.get("/cover/" + design);
      expect(image.status()).toBe(200);
      expect(image.headers()["content-type"]).toContain("image/png");
      const png = await image.body();
      expect(png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
    }
  expect((await request.get("/cover/no-such-style")).status()).toBe(404);
});
test("fullscreen uses current pixels, fits the screen and restores focus", async ({ page }) => {
  const expand = button(page, "Открыть на весь экран");
  for (const [index, format] of Object.values(formats).entries()) {
    await page.setViewportSize(
      [
        { width: 390, height: 844 },
        { width: 320, height: 568 },
        { width: 844, height: 390 },
      ][index],
    );
    if (!(await page.locator(".formats").isVisible())) await button(page, "Формат").click();
    await button(page, format.name).click();
    await expect(save(page)).toBeEnabled();
    await expand.focus();
    await page.keyboard.press("Enter");
    const full = page.getByRole("dialog").locator("canvas");
    await expect(full).toBeInViewport({ ratio: 0.99 });
    expect(
      await full.evaluate(
        (el) =>
          (el as HTMLCanvasElement).toDataURL() ===
          document.querySelector<HTMLCanvasElement>(".poster canvas")!.toDataURL(),
      ),
    ).toBe(true);
    if (index === 1) await button(page, "Закрыть").click();
    else await page.keyboard.press("Escape");
    await expect(expand).toBeFocused();
  }
});

test("gallery keeps the focused thumbnail visible", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [320, 375, 390, 430, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    if (!(await page.locator(".strip").isVisible())) await button(page, "Стиль").click();
    if (width >= 760) {
      await expect(page.locator(".moreStyles")).toBeVisible();
      if (await button(page, "Все 16 стилей").isVisible())
        await button(page, "Все 16 стилей").click();
    }
    await expect(page.locator(".strip button:visible")).toHaveCount(16);
    await page.locator("#section-0 .giftOptions summary").focus();
    for (const style of templates) {
      await page.keyboard.press("Tab");
      await expect(button(page, style.name)).toBeFocused();
      await expect(button(page, style.name)).toBeInViewport({ ratio: 0.99 });
    }
  }
});

test("swipe during loading, scroll settings and cancel reset", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let resume!: () => void;
  const waiting = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route(/\/assets\/(?:small\/)?campus\.webp$/, async (route) => {
    await waiting;
    await route.continue();
  });
  // Install the gate before any speculative request in this document.
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(save(page)).toBeEnabled();
  const swipe = async () => {
    await page.mouse.move(280, 260);
    await page.mouse.down();
    await page.mouse.move(98, 264, { steps: 5 });
    await page.mouse.up();
  };
  await swipe();
  await expect(page.locator(".veil")).toBeVisible();
  await swipe();
  resume();
  await expect(page.locator(".caption")).toContainText(templates[2].name);
  await expect(save(page)).toBeEnabled();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await button(page, "Стиль").click();
  await expect(page.locator(".strip button")).toHaveCount(16);
  await page.locator(".inspector").evaluate(async (el) => {
    await Promise.allSettled(el.getAnimations().map((a) => a.finished));
  });
  for (const name of ["Текст", "Подпись", "Формат"]) {
    await button(page, name).click();
    await expect(button(page, name)).toHaveAttribute("aria-pressed", "true");
  }
  await expect(page.locator(".formats")).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect.poll(() => page.locator(".workspace").evaluate(e => e.scrollTop)).toBe(0);
  await button(page, "Ещё").click();
  await button(page, "Сбросить открытку").click();
  await button(page, "Отмена").click();
  await expect(page.locator(".caption")).toContainText(templates[2].name);
});

test("short visual viewport keeps focused fields and actions in reach", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await button(page, "Подпись").click();
  await page.fill("#sender", "Мадина");
  await page.setViewportSize({ width: 375, height: 351 });
  for (const field of ["#recipient", "#sender"]) {
    await page.locator(field).focus();
    await expect(page.locator(field)).toBeInViewport({ ratio: 0.98 });
    await expect(save(page)).toBeInViewport({ ratio: 0.98 });
  }
  await button(page, "Текст").click();
  await button(page, "Свой текст").click();
  await page.fill("textarea", "С Новым годом!");
  await expect(page.locator("textarea")).toBeInViewport({ ratio: 0.98 });
  await expect(button(page, "Поделиться")).toBeInViewport({ ratio: 0.98 });
});

test("desktop inspector scrolls independently, expands and follows the current section", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [768, 1440, 1920, 2560]) {
    await page.setViewportSize({
      width,
      height: width === 768 ? 1024 : Math.round(width * 0.5625),
    });
    const panel = page.locator("#panel");
    await expect(panel.locator(":scope > section")).toHaveCount(4);
    await button(page, "Стиль").click();
    await expect(page.locator(".strip button:visible")).toHaveCount(6);
    const origin = await canvas(page).boundingBox();
    const nav = await page.locator(".tools").boundingBox();
    for (const [i, name] of ["Текст", "Подпись", "Формат"].entries()) {
      await button(page, name).click();
      await expect(page.locator("#section-" + (i + 1) + " h2")).toBeInViewport({ ratio: 1 });
      await expect(button(page, name)).toHaveAttribute("aria-pressed", "true");
      expect(await canvas(page).boundingBox()).toEqual(origin);
      expect(await page.locator(".tools").boundingBox()).toEqual(nav);
    }
    await panel.evaluate((el) => el.scrollTo(0, 0));
    await expect(button(page, "Стиль")).toHaveAttribute("aria-pressed", "true");
    await button(page, "Все 16 стилей").click();
    await expect(page.locator(".strip button:visible")).toHaveCount(16);
    expect(
      await page.locator(".strip").evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
    ).toBe(true);
    await button(page, "Свернуть").click();
  }
  await button(page, "Предыдущий стиль").click();
  await expect(button(page, templates[templates.length - 1].name)).toBeInViewport({ ratio: 0.99 });
  await button(page, "Подпись").click();
  await page.fill("#sender", "Студсовет");
  const top = await page.locator("#panel").evaluate((el) => el.scrollTop);
  await button(page, "Следующий стиль").click();
  // Chromium can spend over 6s encoding the previous PNG at 2560px.
  await expect(save(page)).toBeEnabled({ timeout: 15000 });
  await expect(page.locator("#sender")).toHaveValue("Студсовет");
  expect(await page.locator("#panel").evaluate((el) => el.scrollTop)).toBe(top);
});

for (const [id, code] of [["cocoa", "e0"], ["diploma", "f0"]]) {
  test(id + " receives the new preset with both names on mobile", async ({ page, browser }) => {
    await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {
      value: { writeText: (text: string) => { document.body.dataset.clip = text; } },
    }));
    await button(page, "Предыдущий стиль").click();
    if (id === "cocoa") await button(page, "Предыдущий стиль").click();
    await button(page, "Текст").click();
    await page.locator("select[name=category]").selectOption({ label: "Любовь и отношения" });
    await button(page, "Подпись").click();
    await page.fill("#recipient", "Маша и Саша");
    await page.fill("#sender", "Друзья");
    await expect(save(page)).toBeEnabled();
    const pixels = (p: Page) => canvas(p).evaluate((el) => (el as HTMLCanvasElement).toDataURL());
    const original = await pixels(page);
    await button(page, "Поделиться").click();
    await button(page, "Скопировать ссылку").click();
    const url = (await page.locator("body").getAttribute("data-clip"))!;
    expect(new URL(url).pathname).toBe("/c/" + code);
    expect(new URL(url).hash).toMatch(/^#v[23]\./);
    const receiver = await browser.newPage({ viewport: { width: 375, height: 812 }, hasTouch: true });
    try {
      await receiver.goto(url);
      await expect(save(receiver)).toBeEnabled();
      expect(await pixels(receiver) === original).toBe(true);
    } finally {
      await receiver.close();
    }
  });
}

test("council credit switch keeps personal signature and export", async ({ page }) => {
  await button(page, "Подпись").click();
  await page.fill("#sender", "Друг");
  const toggle = page.getByRole("switch", { name: "Подпись Студсовета" });
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await expect(page.locator("#description")).not.toContainText("Создано в конструкторе");
  await expect(page.locator("#description")).toContainText("Друг");
  await expect(save(page)).toBeEnabled();
  await button(page, "Следующий стиль").click();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await expect(save(page)).toBeEnabled();
  await toggle.click();
  await expect(page.locator("#description")).toContainText("Создано в конструкторе");
});

test("themed presets follow styles until the visitor chooses a wish", async ({ page }) => {
  const desc = page.locator("#description");
  await button(page, "Предыдущий стиль").click();
  await expect(desc).toContainText(greetings[0].items[0]);
  await button(page, "Предыдущий стиль").click();
  await expect(desc).toContainText(greetings[6].items[0]);
  await button(page, "Текст").click();
  await button(page, "Следующее пожелание").click();
  await expect(desc).toContainText(greetings[6].items[1]);
  await button(page, "Следующий стиль").click();
  await expect(desc).toContainText(greetings[6].items[1]);
  await button(page, "Свой текст").click();
  await page.fill("textarea", "Личное пожелание");
  await button(page, "Предыдущий стиль").click();
  await expect(desc).toContainText("Личное пожелание");
  await expect(save(page)).toBeEnabled();
});

test("mobile blank draft stays visible and text size matches the downloaded PNG", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await button(page, "Текст").click();
  await button(page, "Свой текст").click();
  const description = page.locator("#description");
  await expect(description).toContainText("Создано в конструкторе");
  await expect(page.locator(".veil")).toHaveCount(0);
  await expect(canvas(page)).toHaveAttribute("aria-hidden", "false");
  await expect(save(page)).toBeDisabled();
  await page.fill("textarea", "Привет!");
  await expect(save(page)).toBeEnabled();
  const pixels = () => canvas(page).evaluate((el) => (el as HTMLCanvasElement).toDataURL());
  const original = await pixels();
  const slider = page.getByLabel("Размер текста", { exact: true });
  await slider.press("End");
  await expect(slider).toHaveValue("140");
  await expect(save(page)).toBeEnabled();
  expect((await pixels()) !== original).toBe(true);
  await download(page);
  await button(page, "Вернуть размер текста 100%").click();
  await expect(save(page)).toBeEnabled();
  expect((await pixels()) === original).toBe(true);
  await page.fill("textarea", "");
  await expect(description).not.toContainText("Привет!");
  await expect(page.locator(".veil")).toHaveCount(0);
  await expect(save(page)).toBeDisabled();
});
