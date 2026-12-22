import { expect, test } from "@playwright/test";
import { createShareLink } from "../../lib/cards/link";
import { initial } from "../../lib/cards/model";
import { duration, shells } from "../../app/card/[design]/show";

declare global {
  interface Window { tracks: AudioBufferSourceNode[] }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.tracks = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when, offset, duration) {
      window.tracks.push(this);
      document.documentElement.dataset.offset = String(offset);
      start.call(this, when, offset, duration);
    };
  });
});

test("sound is opt-in, follows pause and replay, and closes on mute", async ({page, baseURL}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(await createShareLink(initial, baseURL!));
  const state = () => page.evaluate(() => window.tracks.at(-1)?.context.state);
  const sound = page.locator(".soundToggle");
  await expect(page.locator(".received")).toHaveAttribute("data-show", /.+/);
  await expect(sound).toBeInViewport({ratio: 1});
  expect(await page.evaluate(() => window.tracks.length)).toBe(0);
  await sound.click();
  await expect.poll(state).toBe("running");
  expect(await page.evaluate(() => window.tracks[0].buffer?.duration)).toBe(5);
  // The expand button moves with the floating card during the show.
  await page.locator(".expand").press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect.poll(state).toBe("suspended");
  await page.keyboard.press("Escape");
  await expect.poll(state).toBe("running");
  expect(await page.evaluate(() => Number(document.documentElement.dataset.offset))).toBeGreaterThan(0);
  await page.locator(".replay").click();
  await expect(page.locator("html")).toHaveAttribute("data-offset", "0");
  await expect.poll(state).toBe("running");
  await sound.click();
  await expect.poll(state).toBe("closed");
  await expect(page.locator(".received")).toHaveAttribute("data-show", /.+/);
  await sound.click();
  await expect.poll(state).toBe("running");
  await page.getByLabel("Выключить эффекты").click();
  await expect.poll(state).toBe("closed");
  await expect(sound).toHaveCount(0);
  await page.getByLabel("Включить эффекты").click();
  await expect(sound).toHaveAttribute("aria-pressed","false");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(sound).toBeHidden();
});

test("the recorded mix loads on demand and hits all six flashes", async ({page, baseURL}) => {
  let requests = 0;
  page.on("request", request => {
    if (request.url().endsWith("/assets/fireworks-2027.mp3")) requests++;
  });
  await page.goto(await createShareLink(initial, baseURL!));
  await expect(page.locator(".primary")).toBeEnabled();
  expect(requests).toBe(0);
  await page.locator(".soundToggle").click();
  await page.waitForFunction(() => window.tracks.length > 0);
  expect(requests).toBe(1);
  const mix = await page.evaluate(cues => {
    const source = window.tracks[0];
    const buffer = source.buffer!;
    const channels = [buffer.getChannelData(0), buffer.getChannelData(1)];
    const rms = (data: Float32Array, ms: number) => {
      const samples = data.subarray(ms * buffer.sampleRate / 1000, (ms + 50) * buffer.sampleRate / 1000);
      return Math.sqrt(samples.reduce((sum, x) => sum + x*x, 0) / samples.length);
    };
    return {
      decoded: buffer.sampleRate === source.context.sampleRate,
      length: buffer.duration * 1000,
      headroom: channels.every(data => data.every(x => Math.abs(x) < .7)),
      impacts: cues.map(({ at, side }) => {
        const [l, r] = channels.map(data => rms(data, at));
        return side < 0 ? [l,r] : [r,l];
      }),
    };
  }, shells);
  expect(mix.decoded).toBe(true);
  expect(mix.length).toBeCloseTo(duration, 0);
  expect(mix.headroom).toBe(true);
  for (const [near, far] of mix.impacts) {
    expect(near).toBeGreaterThan(.1);
    expect(near).toBeGreaterThan(far);
  }
});

test("a cancelled download stays silent and a failed retry uses the offline mix", async ({page, baseURL}) => {
  const pattern = "**/assets/fireworks-2027.mp3";
  let release!: () => void;
  const paused = new Promise<void>(resolve => { release = resolve; });
  await page.route(pattern, async route => {
    await paused;
    await route.abort();
  });
  await page.goto(await createShareLink(initial, baseURL!));
  const sound = page.locator(".soundToggle");
  await sound.click();
  await expect(sound).toHaveAttribute("aria-busy","true");
  await sound.click();
  release();
  await page.unrouteAll({behavior: "wait"});
  await expect(sound).toHaveAttribute("aria-pressed","false");
  await page.route(pattern, route => route.abort());
  await sound.click();
  await page.waitForFunction(() => window.tracks.length > 0);
  expect(await page.evaluate(() => window.tracks.map(t => t.buffer?.sampleRate))).toEqual([24000]);
});

test("roulette waits for its landing card and stops audio after the show", async ({page, baseURL}) => {
  await page.goto(await createShareLink({ ...initial, roulette: [{style: 1}, {style: 2}] }, baseURL!));
  await page.locator(".soundToggle").click();
  await expect(page.locator(".skipReel")).toBeVisible();
  expect(await page.evaluate(() => window.tracks.length)).toBe(0);
  await page.locator(".skipReel").click();
  const state = () => page.evaluate(() => window.tracks.at(-1)?.context.state);
  await expect.poll(state).toBe("running");
  await expect.poll(state, {timeout: 10000}).toBe("suspended");
  expect(await page.evaluate(() => window.tracks.length)).toBe(1);
});

test("without Web Audio the silent animation remains available", async ({page, baseURL}) => {
  await page.addInitScript(() => Object.defineProperty(window, "AudioContext", {value: undefined}));
  await page.goto(await createShareLink(initial, baseURL!));
  await page.locator(".soundToggle").click();
  await expect(page.getByLabel("Звук недоступен в этом браузере")).toBeDisabled();
  await page.locator(".replay").click();
  await expect(page.locator(".received")).toHaveAttribute("data-show", /.+/);
});
