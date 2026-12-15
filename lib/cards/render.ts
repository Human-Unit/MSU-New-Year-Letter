import type { Assets } from "./assets";
import { fit } from "./text-layout";
import { drawFeed, templates } from "./templates";
import { type Model, formats, credit, message, validate } from "./model";

export function renderCard(canvas: HTMLCanvasElement, model: Model, assets: Assets) {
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

  c.fillStyle = "#fff";
  c.fillRect(0, 0, 1080, h);
  const { top, bottom } = feed ? drawFeed(c, family, style.id, h) : style;
  if (!feed) style.draw(c, family);
  const height = bottom - top;
  const spacing = feed ? 10 : 16;
  const name = (s: string) =>
    s.trim() ? fit(c, s.trim(), family, 700, 876, feed ? 82 : 96, feed ? 34 : 40, feed ? 28 : 32) : null;
  const recipient = name(model.recipient),
    sender = name(model.sender);
  const author = fit(c, credit(model), family, 500, 876, 48, feed ? 30 : 36, feed ? 28 : 32);
  const extra =
    (recipient ? recipient.height + spacing : 0) +
    (sender ? sender.height + spacing : 0) +
    author.height;
  const body = fit(
    c,
    message(model),
    family,
    500,
    876,
    height - extra - spacing,
    feed ? 52 : 60,
    feed ? 30 : 40,
  );
  const gap = Math.min(feed ? 36 : 54, height - extra - body.height);
  let y = top + (height - extra - body.height - gap) / 2;

  c.save();
  if (feed) c.transform(0.74, 0, 0, 0.74, 12, -16);
  c.fillStyle = style.id === "festive" ? "#C11316" : "#132FC1";
  c.font = "700 42px " + family;
  c.beginPath();
  c.roundRect(84, 104, c.measureText("#NEWYEAR").width + 36, 65, 12);
  c.fill();
  c.fillStyle = "#fff";
  c.fillText("#NEWYEAR", 102, 151);
  c.restore();
  c.save();
  if (feed) c.transform(0.74, 0, 0, 0.74, 270, -22);
  const emblem = style.id === "winter" ? assets.light : assets.blue;
  const scale = Math.min(130 / emblem.naturalWidth, 145 / emblem.naturalHeight);
  const width = emblem.naturalWidth * scale;
  if (style.id === "winter") {
    c.fillStyle = "#101010";
    c.fillRect(861, 81, 146, 168);
  }
  c.imageSmoothingQuality = "high";
  c.drawImage(emblem, 996 - width, 92, width, emblem.naturalHeight * scale);

  c.restore();
  c.textAlign = style.centered ? "center" : "left";
  c.fillStyle = style.color;
  const draw = (block: typeof body) => {
    c.font = block.font;
    for (const line of block.lines) {
      c.fillText(line, c.textAlign === "center" ? 540 : 100, y + block.baseline);
      y += block.step;
    }
  };
  if (recipient) {
    draw(recipient);
    y += spacing;
  }
  draw(body);
  y += gap;
  if (sender) {
    draw(sender);
    y += spacing;
  }
  draw(author);
}
