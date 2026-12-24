import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { initial } from "../../lib/cards/model";
import { createShareLink } from "../../lib/cards/link";

async function saveGif(page: Page, height: number) {
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Сохранить GIF" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("fmgu-newyear-2027.gif");
  const data = await readFile(await download.path());
  expect(data.subarray(0,6).toString()).toBe("GIF89a");
  const info = await sharp(data, { animated: true }).metadata();
  expect([info.width, info.pageHeight, info.loop]).toEqual([360, height, 0]);
  expect(info.pages).toBeGreaterThanOrEqual(60);
  // Only the opening hold and final reading time may interrupt the cadence.
  expect([...new Set(info.delay?.slice(1, -1))]).toEqual([30]);
  expect(info.delay?.at(-1)).toBe(3000);
  await expect(page.getByText("Открыть GIF")).toHaveAttribute("href", /^blob:/);
  return sharp(data, { page: info.pages! - 1 }).removeAlpha().raw().toBuffer();
}

test("mobile roulette exports locally, invalidates the GIF and keeps the selected finale", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const writes: string[] = [];
  page.on("request", req => { if (req.method() === "POST") writes.push(req.url()); });
  await page.goto("/");
  await page.getByRole("button", {name:"Стиль", exact:true}).click();
  await page.getByText("Рулетка", {exact:true}).click();
  await page.getByText("Для каждой").click();
  const worker = page.waitForEvent("worker");
  await page.locator(".rollFooter").getByText("Сохранить").click();
  const first = await saveGif(page, 640);
  await worker;
  await page.locator(".saveMenu").getByLabel("Закрыть").click();
  await page.locator(".rollPick").nth(2).click();
  await page.getByText("Сделать финальной").click();
  await expect(page.getByText("Открыть GIF")).toHaveCount(0);
  await page.locator("#rollText").fill("Новый финал");
  await page.locator(".rollFooter").getByText("Сохранить").click();
  const second = await saveGif(page, 640);
  expect(second.equals(first)).toBe(false);
  expect(writes).toEqual([]);
});

test("recipient GIF ends on the rendered PNG for both single and roulette cards", async ({page, baseURL}) => {
  await page.emulateMedia({reducedMotion:"reduce"});
  for (const format of ["post","square"] as const) {
    const model = { ...initial, format, style: 1, recipient: "Мира", custom: true,
      draft: "Волшебного года!", ...(format === "post" ? { roulette: [{ style: 2, draft: "Снег!" }] } : {}) };
    await page.goto(await createShareLink(model, baseURL!));
    await page.getByRole("button",{name:"Поделиться",exact:true}).click();
    const height = format === "post" ? 450 : 360;
    if (format === "square") {
      // Some embedded webviews do not allow dedicated workers.
      await page.evaluate(() => Object.defineProperty(window, "Worker", { value: undefined }));
    }
    const gif = await saveGif(page, height);
    const png = await page.locator(".poster canvas").evaluate(el => (el as HTMLCanvasElement).toDataURL());
    const pixels = await sharp(Buffer.from(png.split(",")[1], "base64")).resize(360,height).removeAlpha().raw().toBuffer();
    let difference = 0;
    for (let i = 0; i < pixels.length; i++) difference += Math.abs(pixels[i] - gif[i]);
    expect(difference / pixels.length).toBeLessThan(15);
  }
});
