import type { Assets, Artwork } from "./assets";
import { fit } from "./text-layout";
import { compose } from "./composition";
import { templates } from "./templates";
import { type Model, formats, credit, message, validate, blankWish } from "./model";

// Only the editor retains a single non-personal background, never the user's text.
type Backdrop = { art: Artwork; assets: Assets; total: number; layer: HTMLCanvasElement; y: number };
const backgrounds = new WeakMap<HTMLCanvasElement, Backdrop>();

export function renderCard(canvas: HTMLCanvasElement, model: Model, assets: Assets, art: Artwork, editor = false) {
  const error = validate(model, editor);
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
  const empty = blankWish(model);
  const personal = model.custom && !empty;
  const shortMessage = personal && Array.from(model.draft.trim()).length <= 52;
  let ornament = personal ? (feed ? 20 : 28) : 0;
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
  const fitBody = (width: number, max: number, weight: number, min = feed ? 30 : 36) =>
    fit(c, empty ? "" : message(model), family, weight, width, height - extra - spacing - ornament,
      Math.round(max * model.textScale / 200) * 2, min, personal);
  let body: ReturnType<typeof fit>;
  try {
    body = fitBody(personal ? 844 : 876,
      shortMessage ? (feed ? 70 : 84) : feed ? 54 : 64,
      (personal ? !shortMessage : warm) ? 500 : 600);
  } catch (error) {
    if (!personal) throw error;
    // Never lose a previously valid letter to decorative padding.
    ornament = 0;
    // Wide emoji can use more than a full em. Keep regular layouts unchanged.
    const compact = /\p{Extended_Pictographic}/u.test(message(model)) ? (feed ? 24 : 30) : undefined;
    body = fitBody(876, feed ? 54 : 64, 600, compact);
  }
  const gap = sender || author ? Math.min(feed ? 36 : 54, height - extra - ornament - body.height) : 0;
  const total = extra + body.height + gap + ornament;
  let y: number;
  if (editor) {
    let cached = backgrounds.get(canvas);
    // The artwork depends on the text block height, never on the actual letters.
    if (!cached || cached.art !== art || cached.assets !== assets ||
        cached.total !== total || cached.layer.height !== h) {
      const layer = cached?.layer ?? document.createElement("canvas");
      if (layer.width !== 1080) layer.width = 1080;
      if (layer.height !== h) layer.height = h;
      const bg = layer.getContext("2d", { alpha: false })!;
      bg.save();
      bg.imageSmoothingQuality = "high";
      const top = compose(bg, style, assets, art, h, total);
      bg.restore();
      cached = { layer, total, art, assets, y: top };
      backgrounds.set(canvas, cached);
    }
    c.drawImage(cached.layer, 0, 0);
    y = cached.y;
  } else {
    c.save();
    y = compose(c, style, assets, art, h, total);
    c.restore();
  }
  c.textAlign = style.centered ? "center" : "left";
  c.fillStyle = style.color;
  const anchor = style.centered ? 540 : ornament ? 116 : 100;
  if (ornament) {
    // A printer's ornament separates the illustration from a personal letter.
    // Draw it on the shared canvas so the downloaded card looks the same.
    const x = style.centered ? anchor - 33 : anchor;
    c.save();
    c.globalAlpha = 0.78;
    c.fillRect(x, y + 5, 25, 2);
    c.fillRect(x + 41, y + 5, 25, 2);
    c.translate(x + 33, y + 6);
    c.rotate(Math.PI / 4);
    c.fillRect(-3, -3, 6, 6);
    c.restore();
    y += ornament;
  }
  const draw = (block: typeof body, color: string = style.color) => {
    c.fillStyle = color;
    c.font = block.font;
    for (const line of block.lines) {
      c.fillText(line, anchor, y + block.baseline);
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
