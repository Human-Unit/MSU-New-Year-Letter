import type { Assets, Artwork } from "./assets";
import { fit } from "./text-layout";
import { compose } from "./composition";
import { templates } from "./templates";
import { type Model, formats, credit, message, validate } from "./model";

export function renderCard(canvas: HTMLCanvasElement, model: Model, assets: Assets, art: Artwork) {
  const error = validate(model);
  if (error) throw new Error(error);
  const c = canvas.getContext("2d", { alpha: false });
  if (!c) throw new Error("Не удалось открыть холст. Попробуй другой браузер.");
  const style = templates[model.style];
  const { family } = assets;
  const h = formats[model.format].height;
  const feed = h !== 1920;
  c.setTransform(canvas.width / 1080, 0, 0, canvas.height / h, 0, 0);
  c.textAlign = "left";
  c.textBaseline = "alphabetic";

  c.imageSmoothingQuality = "high";
  const height = feed ? 536 : 700;
  const spacing = feed ? 10 : 16;
  // Give the addressee editorial hierarchy without stealing height from the wish.
  const dark = style.color === "#fff";
  const warm = style.id === "cocoa" || style.id === "festive" || style.id === "postcard";
  const redAccent = warm || style.id === "diploma";
  const accent = dark ? "#fff" : redAccent ? "#C11316" : "#132FC1";
  const recipient = model.recipient.trim()
    ? fit(c, model.recipient.trim(), family, 700, 876, feed ? 82 : 96, feed ? 56 : 68, feed ? 28 : 32)
    : null;
  const sender = model.sender.trim()
    ? fit(c, model.sender.trim(), family, 600, 876, feed ? 82 : 96, feed ? 34 : 40, feed ? 28 : 32)
    : null;
  const attribution = credit(model);
  const author = attribution ? fit(c, attribution, family, 500, 876, 48, feed ? 30 : 36, feed ? 28 : 32) : null;
  const extra =
    (recipient ? recipient.height + spacing : 0) +
    (sender ? sender.height + spacing : 0) +
    (author?.height ?? 0);
  const body = fit(
    c,
    message(model),
    family,
    warm ? 500 : 600,
    876,
    height - extra - spacing,
    feed ? 54 : 64,
    feed ? 30 : 36,
  );
  const gap = sender || author ? Math.min(feed ? 36 : 54, height - extra - body.height) : 0;
  const total = extra + body.height + gap;
  c.save();
  let y = compose(c, style, assets, art, h, total);
  c.restore();
  c.textAlign = style.centered ? "center" : "left";
  const draw = (block: typeof body, color: string = style.color) => {
    c.fillStyle = color;
    c.font = block.font;
    for (const line of block.lines) {
      c.fillText(line, c.textAlign === "center" ? 540 : 100, y + block.baseline);
      y += block.step;
    }
  };
  if (recipient) {
    draw(recipient, accent);
    y += spacing;
  }
  draw(body);
  y += gap;
  if (sender) {
    draw(sender, accent);
    y += spacing;
  }
  if (author) draw(author);
}
