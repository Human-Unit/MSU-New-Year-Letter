import { test, expect } from "@playwright/test";
import { createShareLink } from "../../lib/cards/link";
import { effects, initial } from "../../lib/cards/model";

test("an unavailable soundtrack leaves a usable silent retry", async ({page, baseURL}) => {
  await page.route("**/snow-2027.mp3", route => route.abort());
  await page.goto(await createShareLink({ ...initial, gift: {effect: "snow", envelope: false, midnight: false} }, baseURL!));
  test.skip(!await page.evaluate(() => window.MediaRecorder?.isTypeSupported("video/mp4;codecs=avc1,mp4a.40.2")));
  await page.getByLabel("Сохранить открытку", { exact: true }).click();
  await page.getByLabel("Сохранить MP4 со звуком").click();
  await expect(page.locator(".saveFeedback")).toContainText("Звук недоступен");
  await page.getByRole("switch").click();
  await page.getByLabel("Сохранить MP4 без звука").click();
  await expect(page.getByRole("progressbar")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".saveMenu")).toHaveCount(0);
});

for (const effect of effects) {
  test("save MP4 with the selected soundtrack " + effect, async ({ page, baseURL }, info) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const model = { ...initial, gift: { effect, midnight: false, envelope: false } };
    const requests: string[] = [];
    page.on("request", req => {
      if (new URL(req.url()).pathname.endsWith(".mp3")) requests.push(new URL(req.url()).pathname);
    });
    await page.goto(await createShareLink(model, baseURL!));
    const sound = page.locator(".soundToggle");
    await expect(sound).toBeVisible();
    expect(requests).toEqual([]);
    await sound.click();
    await expect(sound).toHaveAttribute("aria-busy", "false");
    await expect(sound).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(1080);
    await page.screenshot({path: info.outputPath(effect + ".png")});
    await page.getByLabel("Сохранить открытку", { exact: true }).click();
    const toggle = page.getByRole("switch", { name: "Звук в видео" });
    await expect(toggle).toBeChecked();
    await toggle.click();
    await expect(page.getByLabel("Сохранить MP4 без звука")).toBeVisible();
    await toggle.click();
    await page.screenshot({path: info.outputPath("save.png")});
    const supported = await page.evaluate(() => window.MediaRecorder?.isTypeSupported("video/mp4;codecs=avc1,mp4a.40.2"));
    test.skip(!supported, "Requires H.264 and AAC recording");
    const pending = page.waitForEvent("download", { timeout: 20000 });
    await page.getByLabel("Сохранить MP4 со звуком").click();
    const download = await pending;
    expect(download.suggestedFilename()).toBe("fmgu-newyear-2027.mp4");
    await download.saveAs(info.outputPath(effect + ".mp4"));
    expect([...new Set(requests)]).toEqual(["/assets/" + effect + "-2027.mp3"]);
    const audio = await page.getByText("Открыть MP4").evaluate(async el => {
      const bytes = await (await fetch((el as HTMLAnchorElement).href)).arrayBuffer();
      const context = new AudioContext();
      try {
        const buffer = await context.decodeAudioData(bytes);
        let peak = 0;
        for (const sample of buffer.getChannelData(0)) peak = Math.max(peak, Math.abs(sample));
        return { peak, duration: buffer.duration };
      } finally {
        await context.close();
      }
    });
    expect(audio.peak).toBeGreaterThan(.05);
    // Leave room for AAC encoder delay on the five-second mix.
    expect(audio.duration).toBeGreaterThan(4.8);
    await toggle.click();
    await expect(page.getByText("Открыть MP4")).toHaveCount(0);
  });
}

test("editor saves a silent MP4 without requesting sound or generating a link", async ({page}, info) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const requests: string[] = [];
  page.on("request", req => {
    if (new URL(req.url()).pathname.endsWith(".mp3") || req.method() === "POST") requests.push(req.url());
  });
  await page.goto("/");
  await page.getByLabel("Сохранить открытку", { exact: true }).click();
  const menu = page.locator(".saveMenu");
  await expect(menu.getByLabel("Сохранить GIF")).toBeInViewport({ratio: 1});
  await menu.getByRole("switch").click();
  await page.screenshot({ path: info.outputPath("silent.png") });
  const supported = await page.evaluate(() => window.MediaRecorder?.isTypeSupported("video/mp4;codecs=avc1"));
  test.skip(!supported, "Requires H.264 recording");
  const pending = page.waitForEvent("download", { timeout: 20000 });
  await menu.getByLabel("Сохранить MP4 без звука").click();
  const file = await pending;
  await file.saveAs(info.outputPath("silent.mp4"));
  expect(requests).toEqual([]);
  await expect(menu.getByText("Открыть MP4")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
});
