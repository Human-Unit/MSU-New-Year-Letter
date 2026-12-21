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

export async function makeGif(model: Model, signal: AbortSignal, progress: (percent: number) => void) {
  const frames = reelCards(model);
  const height = formats[model.format].height / 3;
  const landscape = new Image();
  landscape.src = "/ice/dusk-small.avif";
  const [assets, sky] = await Promise.all([
    loadAssets(), landscape.decode().then(() => landscape).catch(() => null),
  ]);
  const stage = surface(width, height);
  const ctx = stage.getContext("2d", { alpha: false, willReadFrequently: true })!;
  ctx.fillStyle = "#102455";
  ctx.fillRect(0, 0, width, height);
  if (sky) {
    const scale = Math.max(width / sky.width, height / sky.height);
    ctx.drawImage(sky, (width - sky.width * scale) / 2, (height - sky.height * scale) / 2,
      sky.width * scale, sky.height * scale);
  }
  ctx.fillStyle = "#061c5544";
  ctx.fillRect(0, 0, width, height);
  const backdrop = surface(width, height);
  backdrop.getContext("2d")!.drawImage(stage, 0, 0);

  // Sample all designs once so the same whites and blues stay stable between frames.
  const sample = surface(72 * (frames.length + 1), 96);
  const colors = sample.getContext("2d")!;
  colors.drawImage(backdrop, 0, 0, 72, 96);
  const cards: HTMLCanvasElement[] = [];
  for (const [index, frame] of frames.entries()) {
    signal.throwIfAborted();
    const art = await loadArt(frame.style, true);
    signal.throwIfAborted();
    const card = surface(width, height);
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
  const end = travel + 60;
  function draw(tick: number) {
    const seconds = tick * stepMs / 1000;
    ctx.drawImage(backdrop, 0, 0);
    ctx.fillStyle = "#ffffffc9";
    for (let i = 1; i <= 54; i++) {
      ctx.fillRect((i * 137 + 6 * Math.sin(i + seconds / .7)) % width,
        (i * 73 + seconds * (14 + 14 * (i % 3))) % height, 1 + i % 2, 1 + i % 2);
    }
    const position = travelPosition(tick, travel, last);
    const finale = Math.max(0, tick - travel) * stepMs;
    const zoom = Math.max(0, (finale - 1020) / 780);
    const reveal = zoom * zoom * (3 - 2 * zoom);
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
      ctx.drawImage(cards[i], 0, 0);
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
    if (finale) {
      burst(ctx, 45, height * .075, finale / 980, sparks[0]);
      burst(ctx, 307, height * .07, (finale - 280) / 980, sparks[1]);
      burst(ctx, 26, height * .84, (finale - 490) / 980, sparks[2]);
      burst(ctx, 323, height * .89, (finale - 700) / 980, sparks[3]);
    }
    return ctx.getImageData(0, 0, width, height).data;
  }

  const input = { sample: colors.getImageData(0, 0, sample.width, sample.height).data, width, height };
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
      const data = draw(tick);
      const final = tick === end;
      const delay = final ? 3000 : tick === 0 && last ? 340 : stepMs;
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
