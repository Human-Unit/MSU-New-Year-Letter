import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { formats } from "../../lib/cards/model";
import { templates } from "../../lib/cards/templates";
import { greetings } from "../../lib/cards/greetings";

const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
const save = (p: Page) => button(p, "Сохранить открытку");
const canvas = (p: Page) => p.locator(".poster .activeCard");

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(save(page)).toBeEnabled();
});

test("local NT Somic and both emblem variants are loaded", async ({ page }) => {
  const assets = await page.evaluate(async () => {
    const fonts = await Promise.all(
      [400, 500, 600, 700].map((w) => document.fonts.load(`${w} 48px "NT Somic"`, "Новый год 2027")),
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
      "/brand/emblem-blue.png",
      "/brand/emblem-light.png",
    ]),
  );
});

for (const path of ["/fonts/nt-somic.woff2", "/brand/emblem-light.png", "/assets/plane.webp"]) {
  test("failed asset blocks export until retry: " + path, async ({ page }) => {
    await page.route("**" + path, (route) => route.abort());
    await page.reload();
    await expect(page.getByRole("status")).toContainText("Не удалось загрузить");
    await expect(save(page)).toBeDisabled();
    await expect(button(page, "Поделиться")).toBeDisabled();
    await button(page, "Свой текст").click();
    await page.fill("textarea", "С Новым годом!");
    await page.unroute("**" + path);
    await button(page, "Повторить").click();
    await expect(save(page)).toBeEnabled();
    await expect(page.locator("textarea")).toHaveValue("С Новым годом!");
  });
}

async function download(page: Page, height = 1920) {
  const [download] = await Promise.all([page.waitForEvent("download"), save(page).click()]);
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
      const b = (el as HTMLCanvasElement).getContext("2d")!.getImageData(0, 0, 1080, image.height).data;
      return a.every((v, i) => v === b[i]);
    }, data.toString("base64")),
  ).toBe(true);
  return download;
}

for (const [key, format] of Object.entries(formats))
  for (const style of templates) {
    test(
      style.id + (key === "stories" ? "" : "-" + key) + " PNG with short, default and 220 characters",
      async ({ page }, info) => {
        await button(page, format.name).click();
        await button(page, style.name).click();
        await expect(button(page, style.name)).toHaveAttribute("aria-pressed", "true");
        await (await download(page, format.height)).saveAs(info.outputPath(style.id + ".png"));
        await button(page, "Свой текст").click();
        await page.fill("textarea", "Счастья!");
        await download(page, format.height);
        await page.fill("[name=recipient]", "А".repeat(40));
        await page.fill("[name=sender]", "Я".repeat(40));
        await download(page, format.height);
        const text = "Пусть каждый новый день приносит тепло, вдохновение и радость. "
          .repeat(4)
          .slice(0, 220);
        await page.fill("textarea", text);
        await (await download(page, format.height)).saveAs(info.outputPath(style.id + "-long.png"));
        await page.fill("[name=recipient]", "");
        await page.fill("[name=sender]", "");
        await download(page, format.height);
        await page.fill("textarea", "д".repeat(220));
        await expect(save(page)).toBeEnabled();
        await page.fill("textarea", "а\n".repeat(28));
        await expect(page.getByRole("status")).toContainText("не помещается");
        await expect(save(page)).toBeDisabled();
      },
    );
  }

test("catalog, custom draft, boundaries and reset", async ({ page }) => {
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
  await expect(desc).toContainText(greetings[5].items[5]);
  await button(page, "Свой текст").click();
  await expect(save(page)).toBeDisabled();
  await page.fill("textarea", "я".repeat(221));
  await expect(page.locator("#length")).toHaveText("221 / 220");
  await expect(save(page)).toBeDisabled();
  await page.fill("textarea", "Мир\n<em>Снег</em>");
  await page.fill("input[name=sender]", "А".repeat(41));
  await expect(save(page)).toBeDisabled();
  await expect(page.locator("#sender-error")).toBeVisible();
  await expect(page.locator("#sender")).toHaveAttribute("aria-invalid", "true");
  await page.fill("input[name=sender]", "Анна");
  await button(page, "Зимняя ночь").click();
  await expect(desc).toContainText("Анна");
  await expect(desc).toContainText("Создано в конструкторе");
  await button(page, "Готовое").click();
  await button(page, "Свой текст").click();
  await expect(page.locator("textarea")).toHaveValue("Мир\n<em>Снег</em>");
  await button(page, "Сбросить").click();
  await expect(desc).toHaveText(original!);
  await expect(page.locator("input[name=sender]")).toHaveValue("");
  await expect(page.locator("#fields")).toBeVisible();
});

test("private draft and no share support", async ({ page, context }) => {
  const urls: string[] = [];
  page.on("request", (r) => urls.push(r.url() + (r.postData() || "")));
  await page.evaluate(() => Object.defineProperty(navigator, "share", { value: undefined }));
  const marker = "PrivateTest7329";
  await button(page, "Свой текст").click();
  await page.fill("textarea", marker);
  await page.fill("input[name=recipient]", marker);
  await page.fill("input[name=sender]", marker);
  await expect(button(page, "Поделиться")).toBeEnabled();
  await button(page, "Поделиться").click();
  await expect(page.getByText(/Системное меню/)).toHaveCount(0);
  await Promise.all([page.waitForEvent("download"), button(page, "Instagram").click()]);
  await expect(page.locator(".igHelp")).toContainText("Сохрани");
  await expect(page.getByRole("dialog").getByRole("link", { name: "Открыть PNG" })).toHaveAttribute("href", /^blob:/);
  await expect(page.getByRole("link", { name: "Открыть Instagram" })).toHaveAttribute("href", "https://www.instagram.com/");
  await button(page, "Закрыть").click();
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
        const original = document.querySelector<HTMLCanvasElement>(".poster .activeCard")!;
        document.body.dataset.shared = String(
          tmp.toDataURL() === original.toDataURL() && file.type === "image/png",
        );
        if (document.body.dataset.throw) throw new DOMException("", document.body.dataset.throw);
      },
    });
    Object.defineProperty(navigator, "canShare", { value: () => !document.body.dataset.unsupported });
  });
  await button(page, "Свой текст").click();
  await page.fill("textarea", "Один");
  await expect(save(page)).toBeEnabled();
  await page.fill("textarea", "Два");
  expect(await button(page, "Поделиться").isDisabled()).toBe(true);
  await button(page, "Поделиться").click();
  await button(page, "Instagram").click();
  await expect(page.locator("body")).toHaveAttribute("data-shared", "true");
  for (const name of ["AbortError", "NotAllowedError"]) {
    await page.evaluate((n) => {
      document.body.dataset.throw = n;
      delete document.body.dataset.shared;
    }, name);
    await button(page, "Instagram").click();
    await expect(page.locator("body")).toHaveAttribute("data-shared", "true");
    if (name === "AbortError") await expect(page.locator(".feedback")).toBeEmpty();
    else await expect(page.locator(".feedback")).toContainText("Не удалось");
  }
  await page.evaluate(() => {
    document.body.dataset.unsupported = "yes";
  });
  await button(page, "Закрыть").click();
  await button(page, "Поделиться").click();
  await Promise.all([page.waitForEvent("download"), button(page, "Instagram").click()]);
  await expect(page.getByRole("link", { name: "Открыть Instagram" })).toBeVisible();
  await expect(page.locator("body")).not.toHaveAttribute("data-sent-url", /#v1\./);
});

test("null blob and exceptions can be retried", async ({ page }) => {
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
  await expect
    .poll(() =>
      button(page, templates[templates.length - 1].name).evaluate((el) => {
        const rect = el.getBoundingClientRect();
        return rect.left >= 0 && rect.right <= innerWidth;
      }),
    )
    .toBe(true);
  await button(page, "Свой текст").click();
  await page.fill("textarea", "С Новым годом!\n2027 • Dushanbe 👩🏽‍🎓");
  await expect(page.locator("#length")).toHaveText("32 / 220");
  await download(page);
  await button(page, "Сбросить").click();
  await expect
    .poll(() =>
      button(page, "Фирменный").evaluate((el) => {
        const rect = el.getBoundingClientRect();
        return rect.left >= 0 && rect.right <= innerWidth;
      }),
    )
    .toBe(true);
});

test("random greeting follows the category and leaves the card and draft intact", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await button(page, "Университет").click();
  await button(page, "Свой текст").click();
  await page.fill("textarea", "Зимний вечер");
  await page.fill("#recipient", "Дорогая Мадина!");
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
  await expect(button(page, "Университет")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Посмотреть открытку").click();
  await expect(page.locator("#preview")).toBeFocused();
  await expect(canvas(page)).toBeInViewport({ ratio: 0.98 });
  await button(page, "Свой текст").click();
  await expect(page.locator("textarea")).toHaveValue("Зимний вечер");
});
test("motion responds to reduced motion preferences", async ({ page }) => {
  await page.evaluate(() => {
    const el = document.querySelector<HTMLCanvasElement>(".poster .activeCard")!;
    const animate = el.animate.bind(el);
    el.animate = (frames, options) => {
      el.dataset.duration = String(typeof options === "object" ? options.duration : options);
      return animate(frames, options);
    };
  });
  await button(page, "Следующий стиль").click();
  await expect(canvas(page)).toHaveAttribute("data-duration", "300");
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
  await expect(page.getByRole("link", { name: /Создать свою/ })).toBeFocused();
  for (const format of Object.values(formats)) {
    await page.keyboard.press("Tab");
    await expect(button(page, format.name)).toBeFocused();
  }
  await page.keyboard.press("Tab");
  await expect(button(page, "Открыть на весь экран")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button(page, "Предыдущий стиль")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button(page, "Следующий стиль")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button(page, "Фирменный")).toBeFocused();
  expect(await page.locator(":focus").evaluate((el) => getComputedStyle(el).outlineWidth)).toBe("3px");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(button(page, "Университет")).toHaveAttribute("aria-pressed", "true");
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [390, 844],
    [768, 1024],
    [1280, 720],
    [640, 360],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await page.locator("input[name=sender]").focus();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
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
  await button(page, formats.square.name).click();
  await button(page, "Университет").click();
  await button(page, "Свой текст").click();
  await page.fill("textarea", text);
  await page.fill("#recipient", name);
  await page.fill("#sender", sender);
  await button(page, "Поделиться").click();
  await button(page, "Скопировать ссылку").click();
  const url = (await page.locator("body").getAttribute("data-clip"))!;
  expect(url).toContain("/card/campus-square#v1.");
  expect(decodeURIComponent(url)).not.toContain(name);
  for (const [network, host, param] of [
    ["Telegram", "t.me", "url"],
    ["Facebook", "www.facebook.com", "u"],
    ["WhatsApp", "wa.me", "text"],
  ]) {
    const a = page.getByRole("link", { name: network });
    const target = new URL((await a.getAttribute("href"))!);
    expect(target.host).toBe(host);
    expect(target.searchParams.get(param)).toBe(network === "WhatsApp" ? text + "\n\n" + url : url);
  }
  await expect(button(page, "Скопировать текст публикации")).toHaveCount(0);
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
    await expect(receiver.locator(".strip")).toBeVisible();
  } finally {
    await receiver.close();
  }
});
test("manual copy when clipboard denied", async ({ page }) => {
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  await button(page, "Поделиться").click();
  await button(page, "Скопировать ссылку").click();
  await expect(page.getByLabel("Для копирования")).toHaveValue(/#v1\./);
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
          document.querySelector<HTMLCanvasElement>(".poster .activeCard")!.toDataURL(),
      ),
    ).toBe(true);
    if (index === 1) await button(page, "Закрыть").click();
    else await page.keyboard.press("Escape");
    await expect(expand).toBeFocused();
  }
});

test("keyboard carousel snaps to whole thumbnails at every width", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const strip = page.locator(".strip");
  for (const width of [320, 375, 390, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await button(page, "Следующий стиль").focus();
    for (const style of templates) {
      await page.keyboard.press("Tab");
      await expect(button(page, style.name)).toBeFocused();
      await expect
        .poll(
          () =>
            strip.evaluate((el) => {
              const bounds = el.getBoundingClientRect();
              return Array.from(el.children).every((child) => {
                const rect = child.getBoundingClientRect();
                const visible = rect.right <= bounds.right - 5 && rect.left >= bounds.left + 5;
                return (
                  visible ||
                  (!child.matches(":focus") &&
                    (rect.right <= bounds.left + 1 || rect.left >= bounds.right - 1))
                );
              });
            }),
          { timeout: 1500 },
        )
        .toBe(true);
    }
  }
});


test("card-first preview swipes through styles without changing greeting or opening fullscreen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const expand = button(page, "Открыть на весь экран");
  await expect(expand).toBeVisible();
  const bounds = (await canvas(page).boundingBox())!;
  expect(bounds.width).toBeGreaterThanOrEqual(300);
  const text = await page.locator(".wish p").textContent();
  await page.mouse.move(bounds.x + bounds.width * 0.8, bounds.y + bounds.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * 0.2, bounds.y + bounds.height * 0.5, { steps: 8 });
  await page.mouse.up();
  await expect(button(page, "Университет")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".wish p")).toHaveText(text!);
  await expect(save(page)).toBeEnabled();
  await expect(expand).toBeVisible();
  await expand.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(button(page, "Фирменный")).toHaveAttribute("aria-pressed", "true");
  await expect(save(page)).toBeEnabled();
});


test("neighbour artwork preloads before navigation", async ({ page }) => {
  await expect.poll(() => page.evaluate(() =>
    performance.getEntriesByType("resource").some((entry) =>
      new URL(entry.name).pathname === "/assets/campus.webp"),
  )).toBe(true);
  await button(page, "Следующий стиль").click();
  await expect(button(page, "Университет")).toHaveAttribute("aria-pressed", "true");
  await expect(save(page)).toBeEnabled();
});


test("card stack prepares adjacent personalised previews and snaps back on a short drag", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".stackLeft")).toBeVisible();
  await expect(page.locator(".stackRight")).toBeVisible();
  await expect(page.locator(".stackLeft")).toHaveAttribute("data-style", String(templates.length - 1));
  await expect(page.locator(".stackRight")).toHaveAttribute("data-style", "1");
  const bounds = (await canvas(page).boundingBox())!;
  const x = bounds.x + bounds.width / 2;
  const y = bounds.y + bounds.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 18, y, { steps: 3 });
  await expect.poll(() => canvas(page).evaluate((el) => el.style.transform)).toContain("rotate");
  await page.mouse.up();
  await expect(button(page, "Фирменный")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect.poll(() => canvas(page).evaluate((el) => el.style.transform)).toBe("");
  await expect(save(page)).toBeEnabled();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await button(page, "Следующий стиль").click();
  await expect(button(page, "Университет")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".stackLeft")).toHaveAttribute("data-style", "0");
  await expect(save(page)).toBeEnabled();
});


test("stack drag reversal, cancelled capture and rapid navigation leave no stale layers", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const expand = button(page, "Открыть на весь экран");
  await expect(page.locator(".stackRight")).toBeVisible();
  const box = (await expand.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 45, y, { steps: 5 });
  await page.mouse.move(x, y, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(button(page, "Фирменный")).toHaveAttribute("aria-pressed", "true");

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 30, y, { steps: 4 });
  await expand.evaluate((el) => el.dispatchEvent(new PointerEvent("pointercancel", { pointerId: 1, bubbles: true })));
  await page.mouse.up();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  for (let i = 0; i < 4; i++) {
    await button(page, "Следующий стиль").click();
  }
  await expect(save(page)).toBeEnabled();
  await expect(button(page, templates[4].name)).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".stackLeft")).toHaveAttribute("data-style", "3");
  await expect(page.locator(".stackRight")).toHaveAttribute("data-style", "5");
  await expect(page.locator(".outgoingCard")).toBeHidden();
  await expect(page.locator(".cardStack")).not.toHaveAttribute("data-outgoing-side");
  await expect(page.locator(".stackRight")).toHaveCSS("filter", "blur(0.8px)");
  await expect(canvas(page)).toHaveCSS("filter", "none");
  await expand.click();
  await expect(page.getByRole("dialog")).toBeVisible();
});


test("swipe while artwork is unavailable, then export only the last selected card", async ({ page }) => {
  let release!: () => void;
  const blocked = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/assets/**/*.webp", async (route) => {
    await blocked;
    await route.continue().catch(() => {});
  });
  try {
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByText("Ваша открытка собирается…")).toBeVisible();
    await expect(page.locator(".actions .primary")).toBeDisabled();
    const hit = button(page, "Листать открытки");
    const box = (await hit.boundingBox())!;
    const x = box.x + box.width * .75;
    const y = box.y + box.height * .5;
    for (let i = 0; i < 3; i++) {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x - box.width * .55, y, { steps: 4 });
      await page.mouse.up();
    }
    await expect(button(page, templates[3].name)).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("Ваша открытка собирается…")).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator(".actions .primary")).toBeDisabled();
  } finally { release(); }
  await expect(save(page)).toBeEnabled();
  await expect(page.locator("#description")).toContainText(templates[3].name);
  await download(page);
});
