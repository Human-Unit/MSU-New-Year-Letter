// Offline packaging only. The site never reads the source PNGs.
import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";

// The largest mark on a 1080-wide export is 123 px tall. Keep the master untouched.
await sharp("public/brand/emblem-light.png").resize({ height: 420 })
  .webp({ lossless: true, effort: 6 }).toFile("public/brand/emblem-light.webp");

const widths = {
  paper: 1080,
  folds: 1080,
  plane: 620,
  campus: 1080,
  city: 1080,
  ruby: 740,
  sapphire: 320,
  stamp: 280,
  seal: 610,
  ribbon: 450,
  hand: 940,
  rip: 1160,
  polaris: 830,
  silver: 1010,
  envelope: 1080,
  launch: 890,
  moon: 1080,
  bridge: 1080,
  cocoa: 1080,
  diploma: 960,
  fir: 450,
  snowman: 450,
  snowglobe: 450,
  mittens: 450,
  bow: 450,
  bells: 450,
  candy: 450,
  bullfinch: 450,
  lantern: 450,
  pine: 366,
  rowan: 228,
  gift: 510,
  dusk: 1672,
};
const environment = new Set(["pine", "rowan", "gift", "dusk"]);
const revised = new Set(["campus", "moon", "bridge"]);
const metadata = {};
await mkdir("public/assets/small", { recursive: true });
for (const [key, width] of Object.entries(widths)) {
  const source = environment.has(key)
    ? "public/ice/" + key + ".avif"
    : "design/sources/" + key + (revised.has(key) ? "-winter.png" : ".png");
  const input = sharp(source);
  const info = await input.metadata();
  let left = 0,
    top = 0,
    right = info.width - 1,
    bottom = info.height - 1;
  if (info.hasAlpha && !environment.has(key)) {
    const alpha = await input.clone().extractChannel("alpha").raw().toBuffer();
    let l = right,
      t = bottom,
      r = 0,
      b = 0;
    for (let i = 0; i < alpha.length; i++) {
      if (alpha[i] < 9) continue;
      const x = i % info.width,
        y = Math.floor(i / info.width);
      l = Math.min(x, l);
      r = Math.max(x, r);
      t = Math.min(t, y);
      b = Math.max(b, y);
    }
    left = Math.max(l - 5, 0);
    top = Math.max(t - 5, 0);
    right = Math.min(right, r + 5);
    bottom = Math.min(bottom, b + 5);
  }
  const area = { left, top, width: right - left + 1, height: bottom - top + 1 };
  metadata[key] = { width: info.width, height: info.height, area };
  for (const small of [false, true]) {
    const name = "public/assets/" + (small ? "small/" : "") + key + ".webp";
    const output = await input
      .clone()
      .extract(area)
      .resize({ width: small ? (environment.has(key) ? 144 : Math.ceil(width * 0.3)) : width, withoutEnlargement: true })
      .webp({
        quality: small ? 77 : revised.has(key) || key === "paper" ? 84 : 91,
        alphaQuality: small ? 85 : 98,
      })
      .toFile(name);
    const { width: w, height: h, size } = output;
    metadata[key][small ? "small" : "full"] = { width: w, height: h, size };
    if (!small) console.log(key, info.width, info.height, area, w, h, size);
  }
}
if (!process.exitCode) await writeFile("design/images.json", JSON.stringify(metadata, null, 2) + "\n");
