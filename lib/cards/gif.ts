import { celebrate } from "./celebration";
import { templates } from "./templates";
import { makeBursts, shells } from "../../app/card/[design]/show";
import type { GifInput } from "./gif-encoder";
import { loadArt, loadAssets } from "./assets";
import { formats, reelCards, type Model } from "./model";
import { renderCard } from "./render";

const width = 360;
const stepMs = 30;
const sparks = ["#ffcc75", "#c5edff", "#fff7dc", "#ff7081"];

function surface(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function burst(c: CanvasRenderingContext2D, x: number, y: number, age: number, color: string) {
  if (age < 0 || age > 1) return;
  c.save();
  c.translate(x, y + 16 * age * age);
  c.strokeStyle = color;
  c.globalAlpha = 1 - age ** 2;
  c.lineWidth = 2;
  c.lineCap = "round";
  c.beginPath();
  for (let i = 0; i < 22; i++) {
    const angle = i * Math.PI / 11;
    const r = (i % 2 ? 54 : 38) * (1 - (1 - age) ** 3);
    const inner = r * (.56 + .4 * age);
    c.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
    c.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  c.stroke();
  c.restore();
}

// Integrate a short acceleration, constant speed and a longer brake.
// Even a full deck moves at most 33 px between consecutive frames.
function travelPosition(tick: number, travel: number, last: number) {
  if (tick >= travel) return last;
  const start = 8, brake = 24;
  const speed = last / (travel - (start + brake) / 2);
  if (tick < start) return speed * tick ** 2 / (2 * start);
  if (tick > travel - brake) return last - speed * (travel - tick) ** 2 / (2 * brake);
  return speed * (tick - start / 2);
}

export async function prepareScene(model: Model, signal: AbortSignal, progress: (percent: number) => void, video: boolean) {
  const resolution = video ? 2 : 1;
  const frames = reelCards(model);
  const height = formats[model.format].height / 3;
  const landscape = new Image();
  landscape.src = "/ice/dusk-small.avif";
  const [assets, sky] = await Promise.all([
    loadAssets(), landscape.decode().then(() => landscape).catch(() => null),
  ]);
  const stage = surface(width * resolution, height * resolution);
  const ctx = stage.getContext("2d", { alpha: false, willReadFrequently: !video })!;
  ctx.scale(resolution, resolution);
  ctx.fillStyle = "#102455";
  ctx.fillRect(0, 0, width, height);
  if (sky) {
    const scale = Math.max(width / sky.width, height / sky.height);
    ctx.drawImage(sky, (width - sky.width * scale) / 2, (height - sky.height * scale) / 2,
      sky.width * scale, sky.height * scale);
  }
  ctx.fillStyle = "#061c5544";
  ctx.fillRect(0, 0, width, height);
  const backdrop = surface(stage.width, stage.height);
  backdrop.getContext("2d")!.drawImage(stage, 0, 0);

  // Sample all designs once so the same whites and blues stay stable between frames.
  const sample = surface(72 * (frames.length + 1), 96);
  const colors = sample.getContext("2d")!;
  colors.drawImage(backdrop, 0, 0, 72, 96);
  const cards: HTMLCanvasElement[] = [];
  for (const [index, frame] of frames.entries()) {
    signal.throwIfAborted();
    const art = await loadArt(frame.style, !video || index < frames.length - 1);
    signal.throwIfAborted();
    const card = surface(stage.width, stage.height);
    renderCard(card, frame, assets, art);
    colors.drawImage(card, (index + 1) * 72, 0, 72, 96);
    cards.push(card);
    progress(Math.round(15 * cards.length / frames.length));
    // Give mobile browsers a chance to paint between template renders.
    if (cards.length < frames.length) await new Promise(resolve => setTimeout(resolve, 12));
  }
  signal.throwIfAborted();
  const last = cards.length - 1;
  const travel = last ? Math.max(32, last * 8 + 16) : 0;
  const end = travel + (video ? 210 : 60);
  const alternative = model.gift?.effect !== "fireworks" && model.gift?.effect;
  const show = video && !alternative ? makeBursts(templates[model.style].id, "mobile") : [];
  function draw(tick: number) {
    const seconds = tick * stepMs / 1000;
    ctx.drawImage(backdrop, 0, 0, width, height);
    ctx.fillStyle = "#ffffffc9";
    for (let i = 1; i <= 54; i++) {
      ctx.fillRect((i * 137 + 6 * Math.sin(i + seconds / .7)) % width,
        (i * 73 + seconds * (14 + 14 * (i % 3))) % height, 1 + i % 2, 1 + i % 2);
    }
    const position = travelPosition(tick, travel, last);
    const finale = Math.max(0, tick - travel) * stepMs;
    const zoom = Math.min(1, Math.max(0, (finale - (video ? 3900 : 1020)) / (video ? 1000 : 780)));
    const reveal = zoom * zoom * (3 - 2 * zoom);
    if (alternative) {
      celebrate(ctx, alternative, width, height, finale / (video ? 1000 : 360));
    }
    // Fit the live template's shaped shells into the sky above the landing card.
    if (show.length && finale) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const cue of show) {
        const age = (finale - cue.at) / 1000;
        if (age < 0 || age > 1.4) continue;
        const sky = cue.y < .3;
        const x = width * (sky ? cue.x : cue.x < .5 ? .045 : .955);
        const y = height * (sky ? .055 : cue.y);
        const radius = sky ? height * .056 : width * cue.radius;
        const distance = radius * (1 - Math.exp(-age * 4));
        const fall = radius * cue.gravity * age ** 2;
        for (const spark of cue.sparks) {
          if (age >= spark.life) continue;
          const px = x + distance * spark.dx, py = y + distance * spark.dy + fall;
          ctx.globalAlpha = Math.min(.82, (spark.life - age) * 2) * (.76 + .24 * Math.cos(age * 24 + spark.phase));
          ctx.fillStyle = spark.color;
          ctx.fillRect(px - .8, py - .8, 1.6, 1.6);
          ctx.globalAlpha *= .18;
          ctx.fillRect(px - 2, py - 2, 4, 4);
        }
      }
      ctx.restore();
    }
    // Paint neighbours first so the card facing the viewer is always on top.
    const center = Math.round(position);
    for (const i of [center - 1, center + 1, center]) {
      if (!cards[i]) continue;
      const offset = i - position;
      const tilt = Math.tanh(offset * 1.6);
      const scale = .62 + .16 * Math.exp(-2 * offset ** 2) + .22 * reveal;
      ctx.save();
      ctx.translate(width * (.5 + .72 * offset), height * .5);
      ctx.rotate(.058 * tilt);
      ctx.scale(scale * (1 - .16 * tilt ** 2), scale);
      ctx.translate(-width / 2, -height / 2);
      ctx.globalAlpha = (1 - .24 * tilt ** 2) * (i === last ? 1 : 1 - reveal);
      if (tick !== end) {
        ctx.beginPath();
        ctx.roundRect(0, 0, width, height, 14 * (1 - reveal));
        ctx.strokeStyle = "#e5f2ff";
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.clip();
      }
      ctx.drawImage(cards[i], 0, 0, width, height);
      ctx.restore();
    }
    if (last && !finale) {
      const radius = 8 + 2 * Math.cos(2 * Math.PI * position);
      ctx.save();
      ctx.translate(width / 2, height * .91);
      ctx.fillStyle = "#fff7dc";
      ctx.shadowColor = "#ffb84e";
      ctx.shadowBlur = 8;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 ? radius * .24 : radius;
        ctx.lineTo(Math.cos(i * Math.PI / 4) * r, Math.sin(i * Math.PI / 4) * r);
      }
      ctx.fill();
      ctx.restore();
    }
    if (alternative) {
      celebrate(ctx, alternative, width, height, finale / (video ? 1000 : 360), true);
      return;
    }
    if (video) {
      for (const { at, side, color, height: y } of shells) {
        const elapsed = finale - at;
        const x = width * (side < 0 ? .07 : .93);
        const top = height * (at < 1600 ? .1 : at < 3000 ? y : .89);
        if (elapsed > -380 && elapsed < 0) {
          const trail = top + (height - top) * (-elapsed / 380) ** 2;
          ctx.fillStyle = color;
          ctx.fillRect(x, trail, 2, 14);
        }
        burst(ctx, x, top, elapsed / 1190, color);
        burst(ctx, x, top, (elapsed - 155) / 815, "#fff2c7");
      }
    } else if (finale) {
      burst(ctx, 45, height * .075, finale / 980, sparks[0]);
      burst(ctx, 307, height * .07, (finale - 280) / 980, sparks[1]);
      burst(ctx, 26, height * .84, (finale - 490) / 980, sparks[2]);
      burst(ctx, 323, height * .89, (finale - 700) / 980, sparks[3]);
    }
  }
  return { stage, ctx, end, draw, travelMs: travel * stepMs, stepMs,
    input: { sample: colors.getImageData(0, 0, sample.width, sample.height).data, width, height } };
}

export async function makeGif(model: Model, signal: AbortSignal, progress: (percent: number) => void) {
  const { ctx, end, draw, input } = await prepareScene(model, signal, progress, false);
  let worker: Worker | undefined;
  let encode: ReturnType<typeof import("./gif-encoder").createEncoder> | undefined;
  // One frame in flight bounds memory even when encoding is slower than drawing.
  const send = (message: GifInput, transfers: Transferable[] = []) =>
    new Promise<Blob | null>((resolve, reject) => {
      worker!.onmessage = event => resolve(event.data);
      worker!.onerror = worker!.onmessageerror = reject;
      worker!.postMessage(message, transfers);
    });
  try {
    try {
      worker = new Worker(new URL("./gif.worker.ts", import.meta.url));
      await send(input);
    } catch {
      // Embedded browsers may disallow workers. Keep exporting locally.
      worker?.terminate();
      worker = undefined;
      const { createEncoder } = await import("./gif-encoder");
      encode = createEncoder(input);
    }
    let percent = 15;
    for (let tick = 0; tick <= end; tick++) {
      signal.throwIfAborted();
      draw(tick);
      const data = ctx.getImageData(0, 0, width, input.height).data;
      const final = tick === end;
      const delay = final ? 3000 : tick === 0 && model.roulette ? 340 : stepMs;
      const frame = { data, delay, final };
      const result = encode ? encode(frame) : await send(frame, [data.buffer]);
      if (result) {
        progress(100);
        return result;
      }
      const next = 15 + Math.floor(85 * (tick + 1) / (end + 1));
      if (next !== percent) progress(next);
      percent = next;
      if (encode) await new Promise(resolve => setTimeout(resolve, 0));
    }
    throw new Error("Нет финального кадра GIF");
  } finally {
    worker?.terminate();
  }
}
