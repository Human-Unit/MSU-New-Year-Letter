import { expect, test, type Page } from "@playwright/test";
import { createLink, createShareLink } from "../../lib/cards/link";
import { initial } from "../../lib/cards/model";
import { splitShortCard } from "../../lib/cards/short-parts";

const pixels = (page: Page) => page.locator(".poster canvas").evaluate(el => (el as HTMLCanvasElement).toDataURL());
const id = "test-ref-0123456";

test("private short link, reuse, social URLs, fresh session, expiry and offline fallback", async ({page,browser,baseURL}) => {
  let writes = 0;
  let record: Record<string,string> = {};
  await page.route("**/api/short-card", route => {
    writes++;
    record = route.request().postDataJSON();
    return writes === 1 ? route.fulfill({status:201,json:{id}}) : route.fulfill({status:503});
  });
  await page.goto("/");
  const click = (name:string) => page.getByRole("button",{name,exact:true}).click();
  await page.evaluate(() => Object.defineProperty(navigator,"clipboard",{
    value:{writeText:(s:string)=>{document.body.dataset.link=s;}},
  }));
  await page.waitForSelector(".primary:enabled");
  await click("Поделиться");
  await expect(page.locator('a[href*="t.me"]')).toHaveAttribute("href",/%23p/);
  await click("Закрыть");
  await click("Текст");
  await click("Свой текст");
  await page.fill("textarea","Мила, пусть каждый наш день будет полон радости и добрых сюрпризов!");
  await page.locator("#textScale").press("ArrowLeft");
  await click("Подпись");
  await page.fill("#recipient","Мила");
  await page.fill("#sender","Ян");
  await page.getByRole("switch",{name:"Подпись Студсовета"}).click();
  await page.waitForSelector(".primary:enabled");
  expect(writes).toBe(0);
  const before = await pixels(page);
  await click("Поделиться");
  await expect(page.getByText(/Ссылка будет действовать 30 дней/)).toBeVisible();
  await click("Скопировать ссылку");
  const short = (await page.locator("body").getAttribute("data-link"))!;
  expect(short).toMatch(/\/s\/test-ref-0123456#[\w-]{24}$/);
  expect(Object.keys(record).sort()).toEqual(["design","tail","version"]);
  expect(JSON.stringify(record)).not.toContain(new URL(short).hash.slice(1));
  expect(JSON.stringify(record)).not.toContain("Мила");
  for (const host of ["t.me","wa.me","facebook.com"]) {
    const href = await page.locator('a[href*="'+host+'"]').getAttribute("href");
    expect(decodeURIComponent(href!)).toContain(short);
  }
  await click("Закрыть");
  await click("Поделиться");
  await click("Скопировать ссылку");
  expect(writes).toBe(1);
  const receiver = await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  try {
    let expired = false;
    await receiver.route("**/api/short-card/*", route => {
      expect(route.request().url()).toBe(baseURL + "/api/short-card/" + id);
      return expired ? route.fulfill({status:404}) : route.fulfill({json:record});
    });
    await receiver.goto(short);
    await receiver.waitForSelector(".primary:enabled");
    expect(await pixels(receiver) === before).toBe(true);
    await expect(receiver.locator(".fireworks")).toBeAttached();
    expired = true;
    await receiver.reload();
    await expect(receiver.getByText("Срок действия открытки истёк")).toBeVisible();
    await expect(receiver.locator(".poster")).toHaveCount(0);
  } finally { await receiver.close(); }
  await click("Закрыть");
  await page.fill("#sender","Друг");
  await page.waitForSelector(".primary:enabled");
  await click("Поделиться");
  await click("Скопировать ссылку");
  expect(writes).toBe(2);
  await expect(page.locator("body")).toHaveAttribute("data-link",/\/c\/00#v[23]\./);
});

test("both wire versions open from a fragment and encrypted tail",async ({page,baseURL})=>{
  const model = {...initial,custom:true,draft:"Пусть в новом году исполнится желание и будет больше времени для друзей!",recipient:"Лена",sender:"Саша",textScale:95,showCredit:false};
  const versions = new Set();
  for (const make of [createLink,createShareLink]) {
    const ordinary = await make(model,baseURL!);
    const parts = splitShortCard(ordinary,baseURL!)!;
    versions.add(parts.remote.version);
    await page.goto(ordinary);
    await page.waitForSelector(".primary:enabled");
    const expected = await pixels(page);
    await page.route("**/api/short-card/*",r=>r.fulfill({json:parts.remote}),{times:1});
    await page.goto("/s/"+id+"#"+parts.prefix);
    await page.waitForSelector(".primary:enabled");
    expect(await pixels(page) === expected).toBe(true);
  }
  expect(versions).toEqual(new Set(["v2","v3"]));
});

test("wide emoji at the message limit fit all three final PNGs", async ({ page, baseURL }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const format of ["stories", "post", "square"] as const) {
    const model = { ...initial, format, custom: true, draft: "🎁".repeat(220),
      recipient: "А".repeat(40), sender: "Б".repeat(40), roulette: [{style:1}] };
    await page.goto(await createShareLink(model, baseURL!));
    await expect(page.locator(".primary")).toBeEnabled();
    await expect(page.locator("#description")).toContainText(model.draft);
  }
});

test("a missing fragment can be pasted locally without following other URLs", async ({ page, baseURL }) => {
  const model = { ...initial, custom: true, draft: "Проверка восстановления", roulette: [{style:1}] };
  const full = await createShareLink(model, baseURL!);
  const requests: string[] = [];
  page.on("request", request => requests.push(request.url() + (request.postData() ?? "")));
  await page.setViewportSize({width:320, height:620});
  await page.goto(full.split("#")[0]);
  const field = page.getByLabel("Ссылка на открытку");
  const open = page.getByRole("button", { name: "Открыть открытку", exact:true });
  await expect(page.getByText(/В адресе нет части/)).toBeVisible();
  await field.fill(full.replace(baseURL!, "https://example.org"));
  await open.click();
  await expect(page.locator(".recoverCard [role=alert]")).toBeVisible();
  await field.fill(full.replace("/c/00", "/c/10"));
  await open.click();
  await expect(page.locator(".recoverCard [role=alert]")).toBeVisible();
  await field.fill(full);
  await open.click();
  await expect(page.locator("#description")).toContainText(model.draft);
  expect(requests.every(url => !url.includes(new URL(full).hash.slice(4)) && !url.includes("example.org"))).toBe(true);
});

test("escaped fragment works and missing decompression gets a browser hint", async ({page,baseURL}) => {
  const full = await createShareLink({ ...initial, custom: true, draft: "Тёплый снег ".repeat(15) },baseURL!);
  await page.goto(full.replace(/(#v[23])\./, "$1%2E"));
  await expect(page.locator(".primary")).toBeEnabled();
  await page.addInitScript(() => Object.defineProperty(window, "DecompressionStream", {value:undefined}));
  await page.reload();
  await expect(page.getByRole("heading", {name:"Открой ссылку в браузере"})).toBeVisible();
});
