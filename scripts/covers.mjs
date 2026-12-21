// Run against the local production build. Never take input from a visitor or a shared card.
import { chromium } from "playwright";
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { templates } from "../lib/cards/templates.ts";
import { formats } from "../lib/cards/model.ts";

await mkdir("covers", { recursive: true });
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ reducedMotion: "reduce" });
  await p.goto("http://127.0.0.1:3027");
  await p.waitForSelector(".primary:enabled");
  async function save(id, src) {
    const pixels = Buffer.from(src.split(",")[1], "base64");
    // Public catalogue previews only. Downloads always come from the full canvas.
    if (id === "cobalt-stories")
      await sharp(pixels).webp({ quality: 86 }).toFile("public/first-card.webp");
    await sharp(pixels).removeAlpha().png({ palette: true, colours: 256, dither: 0.25 })
      .toFile("covers/" + id + ".png");
  }
  await save(
    "greeting",
    await p.evaluate(async () => {
      const art = document.createElement("canvas");
      art.width = 1200;
      art.height = 630;
      const c = art.getContext("2d");
      c.fillStyle = "#132fc1";
      c.fillRect(0, 0, 1200, 630);
      c.fillStyle = "#3a53d1";
      c.fill(new Path2D("M0 598L1200 186V630H0Z"));
      c.fillStyle = "#fff";
      const logo = new Image();
      logo.src = "/brand/emblem-light.png";
      await logo.decode();
      c.drawImage(logo, 69, 60, 68, 84);
      c.font = '600 30px "NT Somic"';
      c.fillText("Студенческий совет", 160, 95);
      c.fillText("ФМГУ", 160, 131);
      c.font = '700 100px "NT Somic"';
      c.letterSpacing = "-3px";
      c.fillText("С Новым", 59, 285);
      c.fillText("годом!", 59, 383);
      c.font = '700 174px "NT Somic"';
      c.fillText("2027", 60, 549);
      for (const [x, y, r] of [
        [551, 127, 27],
        [585, 94, 10],
        [530, 375, 50],
        [580, 314, 18],
        [1163, 496, 23],
      ]) {
        c.save();
        c.translate(x, y);
        c.scale(r / 40, r / 40);
        c.fill(new Path2D("M0 -40 Q1 -1 40 0 Q1 1 0 40 Q-1 1 -40 0 Q-1 -1 0 -40"));
        c.restore();
      }
      return art.toDataURL();
    }),
  );
  for (const [key, format] of Object.entries(formats)) {
    await p.getByRole("button", { name: "Формат", exact: true }).click();
    await p.getByRole("button", { name: format.name, exact: true }).click();
    await p.getByRole("button", { name: "Стиль", exact: true }).click();
    const more = p.getByRole("button", { name: `Все ${templates.length} стилей` });
    if (await more.isVisible()) await more.click();
    for (const [i, t] of templates.entries()) {
      await p.locator(".strip button").nth(i).click();
      await p.waitForSelector(".primary:enabled");
      await save(
        t.id + "-" + key,
        await p.locator(".poster canvas").evaluate((source) => {
          const canvas = document.createElement("canvas");
          canvas.height = 640;
          canvas.width = Math.round((source.width * 640) / source.height);
          const c = canvas.getContext("2d");
          c.imageSmoothingQuality = "high";
          c.drawImage(source, 0, 0, canvas.width, 640);
          return canvas.toDataURL();
        }),
      );
    }
  }
} finally {
  await browser.close();
}
