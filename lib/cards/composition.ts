import type { Assets, Artwork } from "./assets";
import type { Part, Style } from "./templates";

type Pen = CanvasRenderingContext2D;
const blue = "#132FC1",
  red = "#C11316",
  ink = "#101010",
  white = "#fff";

function polygon(c: Pen, color: string, ...xy: number[]) {
  c.beginPath();
  for (let i = 0; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1]);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}
function star(c: Pen, x: number, y: number, size: number, color: string, points = 4) {
  c.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const angle = (i * Math.PI) / points,
      r = i % 2 ? size * 0.22 : size;
    c.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
  }
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

// Place graphics by their ink bounds. Only the editorial type uses tight tracking.
export function compose(c: Pen, style: Style, assets: Assets, art: Artwork, h: number, total: number) {
  const story = h === 1920,
    square = h === 1080;
  const { family } = assets;
  function image(key: Part, cx: number, cy: number, w: number, height: number) {
    const part = art[key]!;
    const scale = Math.min(w / part.naturalWidth, height / part.naturalHeight);
    const dw = part.naturalWidth * scale,
      dh = part.naturalHeight * scale;
    c.drawImage(part, cx - dw / 2, cy - dh / 2, dw, dh);
  }
  function type(
    s: string,
    x: number,
    y: number,
    w: number,
    height: number,
    color: string,
    center = false,
  ) {
    c.save();
    c.letterSpacing = "-11px";
    c.font = "700 200px " + family;
    const m = c.measureText(s);
    const width = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
    const size = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    const scale = Math.min(w / width, height / size);
    c.translate(x + (center ? (w - width * scale) / 2 : 0), y + (height - size * scale) / 2);
    c.scale(scale, scale);
    c.fillStyle = c.strokeStyle = color;
    c.lineJoin = "round";
    c.lineWidth = 3;
    c.strokeText(s, m.actualBoundingBoxLeft, m.actualBoundingBoxAscent);
    c.fillText(s, m.actualBoundingBoxLeft, m.actualBoundingBoxAscent);
    c.restore();
  }
  function headline(x: number, y: number, w: number, size: number, color: string, center = false) {
    type("С Новым", x, y, w, size, color, center);
    type("годом!", x, y + size * 1.07, w, size * 1.14, color, center);
  }
  c.fillStyle = style.id === "winter" ? ink : white;
  c.fillRect(0, 0, 1080, h);
  if (art.paper) {
    c.globalAlpha = style.id === "postcard" ? 1 : 0.66;
    c.drawImage(art.paper, 0, 0, 1080, (1080 * art.paper.height) / art.paper.width);
    c.globalAlpha = 1;
  }
  if (style.id === "cocoa" || style.id === "festive" || style.id === "postcard") {
    c.fillStyle = "rgba(193, 19, 22, 0.035)";
    c.fillRect(0, 0, 1080, h);
  }
  const brand = (dark = false) => {
    c.save();
    const mark = dark || style.id === "winter" ? assets.light : assets.blue;
    const mh = story ? 123 : 88,
      mw = (mark.naturalWidth * mh) / mark.naturalHeight;
    const y = story ? 78 : 44;
    c.drawImage(mark, 996 - mw, y, mw, mh);
    c.translate(84, y + 8);
    if (!story) c.scale(0.78, 0.78);
    c.fillStyle = dark || style.id === "festive" ? red : blue;
    c.font = "700 42px " + family;
    c.beginPath();
    c.roundRect(0, 0, c.measureText("#NEWYEAR").width + 36, 65, 12);
    c.fill();
    c.fillStyle = white;
    c.fillText("#NEWYEAR", 18, 47);
    c.restore();
  };
  if (!story || (style.id !== "moon" && style.id !== "bridge")) brand();

  switch (style.id) {
    case "cocoa":
    case "diploma": {
      const diploma = style.id === "diploma";
      const top = story ? 242 : 155;
      const end = h - (story ? 204 : square ? 101 : 133);
      const edge = end - Math.max(total + (story ? 64 : 40), story ? 390 : square ? 270 : 315);
      const span = edge - top;
      // Portrait cards retain their editorial stack even with a full message and both names.
      const stacked = story;
      const size = Math.min(stacked ? 144 : 98, span / (stacked ? 6.8 : 4.45));
      const titleY = stacked ? top : top + (span - size * 3.76) / 2;
      const width = stacked ? 765 : 450;

      // The paper edge masks the waist of the portrait. Keep the message on clear paper.
      const artHeight = stacked ? span - size * (diploma ? 1.84 : 2.72) : span;
      const maxWidth = stacked ? (diploma ? 735 : 1080) : 550;
      const artImage = art[style.id]!;
      const ratio = artImage.naturalWidth / artImage.naturalHeight;
      const side = Math.min(maxWidth, artHeight * ratio);
      const center = stacked ? (diploma ? 735 : 540) : 803;
      const base = edge - (story ? 35 : 18);
      const band = base - artHeight * (stacked ? 0.83 : 0.74);
      c.save();
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(1080, 0);
      c.lineTo(1080, base - 24);
      c.lineTo(0, edge);
      c.closePath();
      c.clip();
      polygon(c, diploma ? blue : red, 0, base - (stacked ? 140 : 40), 1080, band, 1080, edge, 0, edge);
      star(c, stacked ? 979 : 1028, band + 66, 19, white);
      const height = side / ratio;
      image(style.id, center, base - height / 2 + 10, side, height);
      c.restore();

      // Measure every strip in the same coordinate system as the headline.
      const strip = (
        label: string,
        x: number,
        y: number,
        w: number,
        height: number,
        bg: string,
        fg: string,
      ) => {
        c.save();
        c.translate(x, y);
        c.transform(1, -0.078, -0.07, 1, 0, 0);
        c.fillStyle = bg;
        c.fillRect(0, 0, w, height);
        const labelWidth = w - height * (diploma ? 0.34 : 1.1);
        type(label, height * 0.17, height * 0.16, labelWidth, height * 0.68, fg, true);
        if (!diploma) {
          c.translate(w - height * 0.55, height * 0.51);
          c.scale(height, height);
          c.strokeStyle = white;
          c.lineWidth = 0.05;
          c.stroke(new Path2D("M0 .28 C-.56 -.25 -.07 -.42 0 -.11 C.31 -.48 .47 -.1 0 .28Z"));
        }
        c.restore();
      };
      if (diploma) {
        strip("С Новым", 73, titleY, size * 4.98, size * 1.22, ink, white);
        strip("годом!", 111, titleY + size * 1.12, size * 3.82, size * 1.18, white, ink);
        const y = titleY + size * 2.48;
        const accent = stacked ? size * 0.84 : size;
        strip("К красному", 79, y, accent * 3.5, accent * 0.77, red, white);
        strip("диплому!", 123, y + accent * 0.64, accent * 2.87, accent * 0.76, red, white);
      } else {
        headline(83, titleY, width, size, ink);
        strip("Для вас двоих", 89, titleY + size * 2.62, size * 4.55, size * 0.83, red, white);
      }
      star(c, stacked ? 904 : 564, stacked ? 362 : top, story ? 31 : 17, red);
      polygon(c, ink, 0, h - 72, 324, h, 0, h);
      polygon(c, diploma ? blue : red, 0, h, 1080, end + 10, 1080, h);
      star(c, 168, h - 46, 34, red);
      c.save();
      c.translate(902, h - (story ? 64 : 36));
      const radius = story ? 35 : 19;
      c.strokeStyle = white;
      c.lineWidth = story ? 5 : 3;
      c.lineCap = "round";
      c.beginPath();
      for (let i = 0; i < 6; i++) {
        c.rotate(Math.PI / 3);
        c.moveTo(0, 0);
        c.lineTo(0, radius);
        c.moveTo(-radius * 0.22, radius * 0.76);
        c.lineTo(0, radius * 0.56);
        c.lineTo(radius * 0.22, radius * 0.76);
      }
      c.stroke();
      c.restore();
      type("2027", 675, h - (story ? 95 : 53), 188, story ? 62 : 34, white, true);
      return (edge + end - total) / 2;
    }
    case "polaris": {
      const end = h - (story ? 175 : square ? 87 : 112);
      const edge = end - Math.max(total, story ? 396 : 282);
      const top = story ? 244 : 156;
      const span = edge - top;
      const stack = story && span > 835;
      const size = Math.min(stack ? 131 : 97, span / (stack ? 6.3 : 4.6));
      const side = Math.min(stack ? 633 : 468, span * (stack ? 0.64 : 0.94));
      const sx = 1080 - side / 2 - (story ? 53 : 56);
      const sy = stack ? edge - side / 2 - 31 : (top + edge) / 2 - 5;
      const textY = stack ? top : (top + edge - size * 4.2) / 2;
      headline(85, textY, stack ? 679 : 454, size, blue);
      type("2027", 86, textY + size * 2.39, stack ? 584 : 420, size * 1.58, ink);
      if (stack) polygon(c, red, 0, sy + side * 0.08, sx, sy - side * 0.14, sx, sy + side * 0.21);
      else polygon(c, red, 561, sy + side * 0.18, 1080, sy - side * 0.17, 1080, sy + side * 0.22);
      c.save();
      c.translate(sx, sy);
      c.rotate(0.152);
      image("polaris", 0, 0, side, side);
      c.restore();
      polygon(c, blue, 0, h - 38, 1080, end + 14, 1080, h, 0, h);
      polygon(c, "#3a53d1", 0, h - 57, 1080, end, 0, h - 42);
      return (edge + end - total) / 2;
    }
    case "moon":
    case "bridge": {
      const campus = style.id === "moon";
      const artKey = style.id;
      const picture = art[artKey]!;
      const end = h - (story ? 89 : 58);
      const edge = end - Math.max(total, story ? 366 : 272);
      const heading = campus ? blue : ink,
        year = campus ? red : blue;
      if (story) {
        // Keep the skyline and the waterline in frame as the message grows.
        const artH = Math.min(1080, edge - 292);
        const crop = (1080 - artH) * (campus ? 0.48 : 0.65);
        c.save();
        c.beginPath();
        c.rect(0, 0, 1080, artH);
        c.clip();
        c.drawImage(picture, 0, -crop, 1080, 1080);
        c.restore();
        brand(true);
        const room = edge - artH;
        if (campus || room < 350) {
          type("С Новым годом!", 98, artH + 30, 884, room * 0.31, heading);
          type("2027", 99, artH + room * 0.43, 685, room * 0.46, year);
        } else {
          const size = room * 0.221;
          headline(99, artH + 21, 900, size, heading);
          type("2027", 99, artH + room * 0.59, 666, room * 0.33, blue);
        }
      } else {
        const top = 156;
        const available = edge - top - 44;
        const w = Math.min(square ? 492 : 532, available);
        const cx = campus ? 84 + w / 2 : 996 - w / 2;
        const y = top + available / 2;
        image(artKey, cx, y, w, available);
        const x = campus ? w + 126 : 84;
        const tw = 870 - w;
        const size = Math.min(tw / 4.85, available / 4.5);
        const label = y - 2.09 * size;
        headline(x, label, tw, size, heading);
        type("2027", x, label + size * 2.51, tw, size * 1.61, year);
        c.fillStyle = year;
        c.fillRect(84, edge - 26, 912, 4);
      }
      return (edge + end - total) / 2;
    }
    case "silver": {
      const edge = h - (story ? 109 : 64) - Math.max(total, story ? 382 : 286);
      const top = story ? 225 : 155;
      const room = edge - top;
      if (story) {
        const size = Math.min(127, room * 0.1);
        const label = edge - size * 2.3 - 31;
        const band = label - top;
        type("2027", 83, top, 532, band * 0.19, blue);
        star(c, 737, top + band * 0.09, 46, red, 5);
        star(c, 825, top + band * 0.052, 25, red, 5);
        image("silver", 542, top + band * 0.595, 1006, band * 0.766);
        headline(112, label, 856, size, ink, true);
        for (const x of [198, 882]) star(c, x, label + size * 1.57, 40, red, 5);
      } else {
        const mid = top + room / 2;
        const size = Math.min(82, room * 0.2);
        type("2027", 78, mid - size * 2.17, 409, size * 1.32, blue);
        headline(80, mid - size * 0.55, 426, size, ink);
        image("silver", 758, mid, 539, room - 22);
        star(c, 485, mid + size * 0.98, 32, red, 5);
      }
      return (edge + h - (story ? 109 : 64) - total) / 2;
    }
    case "airmail": {
      const footer = story ? 481 : square ? 171 : 268;
      const end = h - footer;
      const edge = end - Math.max(total, story ? 367 : 288);
      const top = story ? 486 : square ? 163 : 196;
      const size = Math.min(story ? 161 : square ? 107 : 136, (edge - top - 46) / 4);
      c.save();
      c.translate(story ? 857 : 846, story ? 343 : Math.min(square ? 305 : 357, edge - 109));
      c.rotate(-0.13);
      if (!story) c.scale(0.72, 0.72);
      c.strokeStyle = blue;
      c.lineWidth = 5;
      for (const r of [108, 93]) {
        c.beginPath();
        c.arc(0, 0, r, 0, Math.PI * 2);
        c.stroke();
      }
      for (let i = -2; i <= 2; i++) {
        const y = i * 21;
        c.beginPath();
        c.moveTo(-394, y);
        c.bezierCurveTo(-271, y - 55, -229, y + 68, -107, y);
        c.stroke();
      }
      for (let i = 0; i < 6; i++) {
        c.rotate(Math.PI / 3);
        c.stroke(new Path2D("M0 0V-74 M-24 -55L0 -31L24 -55 M-15 -68L0 -53L15 -68"));
      }
      c.restore();
      headline(98, top, story ? 838 : 427, size, blue);
      type("2027", 99, top + size * 2.43, story ? 730 : 497, size * 1.36, red);
      c.fillStyle = ink;
      c.fillRect(101, edge - 17, 877, 4);
      const env = art.envelope!;
      // Keep the wax seal at the original aspect ratio. Extend the two paper flaps to the edges.
      const scale = footer / env.height;
      const left = Math.round(env.width * 0.32),
        right = Math.round(env.width * 0.68);
      const half = Math.round(((right - left) * scale) / 2);
      c.drawImage(env, 0, 0, left, env.height, 0, end, 540 - half, footer);
      c.drawImage(env, left, 0, right - left, env.height, 540 - half, end, half * 2, footer);
      c.drawImage(env, right, 0, env.width - right, env.height, 540 + half, end, 540 - half, footer);
      return (edge + end - total) / 2;
    }
    case "rhythm": {
      const end = h - (story ? 256 : square ? 103 : 148);
      const edge = end - Math.max(total, story ? 376 : 266);
      const top = story ? 265 : 146;
      const room = edge - top;
      const size = Math.min(story ? 150 : 110, room * 0.184);
      type("С Новым", 64, top, 952, size, blue, true);
      type("ГОДОМ!", 64, top + size * 1.1, 952, size * 1.11, red, true);
      const area = room - 2.31 * size;
      const depth = Math.min(58, area * 0.117);
      const ch = Math.min(303, area * 0.54);
      const w = Math.min(932, ch * 3.38);
      c.save();
      c.translate(540 - w / 2, edge - area * 0.574 - ch / 2);
      c.transform(1, -0.072, -0.105, 1, 0, w * 0.036);
      for (let i = Math.round(depth + Math.min(15, area * 0.06)); i >= 0; i -= 4)
        type("2027", i * 0.49, i, w, ch, i > depth ? red : i % 8 >= 4 ? blue : white, true);
      type("2027", 0, 0, w, ch, blue, true);
      star(c, w * 0.377, ch * 0.619, Math.min(w * 0.037, ch * 0.098), red, 5);
      c.restore();
      for (let i = 0; i < 7; i++)
        star(
          c,
          112 + i * 143,
          h - (story ? 121 : square ? 51 : 72),
          story ? 48 : square ? 22 : 31,
          blue,
          8,
        );
      return (end + edge - total) / 2;
    }
    case "flight": {
      const end = h - (story ? 95 : 55);
      const edge = end - Math.max(total, story ? 396 : 277);
      const top = story ? 231 : 153;
      const title = story ? Math.min(254, (edge - top) * 0.24) : Math.min(105, (edge - top) * 0.24);
      const stop = edge - title - (story ? 50 : 32);
      const area = stop - top;
      c.save();
      c.beginPath();
      c.rect(0, top - 6, 1080, area + 13);
      c.clip();
      c.translate(540, top + area / 2);
      c.rotate(-0.15);
      c.fillStyle = red;
      c.fillRect(-672, -area * 0.39, 1350, area * 0.72);
      c.drawImage(art.rip!, -662, -area * 0.49, 1324, area * 0.98);
      c.restore();
      const ah = Math.min(story ? 568 : 374, area * 0.809);
      const width = (ah * art.launch!.width) / art.launch!.height;
      const launchY = story ? stop - ah / 2 : top + area * 0.53;
      image("launch", width * 0.49, launchY, width, ah);
      star(c, Math.min(width + 56, 958), launchY - ah * 0.391, Math.min(79, ah * 0.16), red, 8);
      const ticket = Math.min(story ? 138 : 105, area * 0.34);
      const cy = story ? stop - ticket * 0.85 : top + area * 0.674;
      for (const [i, digit] of [..."2027"].entries()) {
        c.save();
        c.translate(995 - ticket * (3.5 - i), cy);
        c.rotate([-0.13, 0.13, -0.06, 0.117][i]);
        c.fillStyle = [white, red, white, blue][i];
        c.fillRect(-ticket * 0.5, -ticket * 0.61, ticket, ticket * 1.22);
        type(
          digit,
          -ticket * 0.42,
          -ticket * 0.46,
          ticket * 0.84,
          ticket * 0.92,
          i % 2 ? white : ink,
          true,
        );
        c.restore();
      }
      if (story) headline(98, stop + 18, 881, title / 2.22, blue);
      else type("С Новым годом!", 99, stop + 10, 877, title, blue);
      return (edge + end - total) / 2;
    }
    case "cobalt": {
      const end = h - (story ? 108 : 62);
      const band = end - Math.max(total, story ? 410 : square ? 272 : 334);
      const fold = story ? 248 : square ? Math.min(145, band * 0.225) : 186;
      c.fillStyle = blue;
      c.fillRect(0, band - 1, 1080, h - band + 1);
      c.drawImage(art.folds!, 0, band - fold, 1080, fold);
      // Feather only the textured lower edge into the matching flat ink.
      const join = c.createLinearGradient(0, band - fold * 0.36, 0, band);
      join.addColorStop(0, "#132fc100");
      join.addColorStop(1, blue);
      c.fillStyle = join;
      c.fillRect(0, band - fold * 0.36, 1080, fold * 0.36 + 1);
      const top = story ? 258 : 147;
      const room = band - fold - top;
      const size = Math.min(story ? 155 : 115, room / (story ? 5.84 : 4.47));
      headline(87, top, story ? 900 : 606, size, ink);
      type("2027", 86, top + size * 2.41, story ? 835 : 550, size * 1.53, blue);
      const ph = story ? Math.min(room * 0.43, 452) : Math.min(room * 0.83, 386);
      const py = band - fold - ph * (story ? 0.44 : 0.47);
      const px = story ? 749 : 824;
      c.save();
      c.translate(0, py + ph * 0.23);
      c.scale((px - ph * 0.48) / 600, Math.min(1, ph / 385));
      c.strokeStyle = ink;
      c.lineWidth = 7;
      c.lineCap = "round";
      c.setLineDash([6, 20]);
      c.stroke(
        new Path2D(
          !story || room < 785
            ? "M-40 150 C140 -44 317 198 600 0"
            : "M-30 131 C170 40 342 56 292 -67 C250 -155 120 -62 221 28 Q346 135 600 0",
        ),
      );
      c.restore();
      image("plane", px, py, story ? 608 : 447, ph);
      return (end + band - total) / 2;
    }
    case "campus": {
      const bottom = h - (story ? 96 : 55);
      const boundary = bottom - Math.max(total, story ? 417 : square ? 307 : 330);
      const side = square || boundary < 730;
      let yearY: number, yearH: number;
      const center = side ? 268 : 540;
      if (side) {
        const size = Math.min(80, (boundary - 166) / 3.7);
        const offset = Math.max(148, (boundary + 145 - size * 3.5) / 2);
        headline(76, offset, 384, size, blue, true);
        yearY = offset + size * 2.5;
        yearH = size * 0.95;
        image("campus", 759, (boundary + 132) / 2, 560, boundary - 178);
      } else {
        const y = story ? 230 : 150;
        const size = Math.min(story ? 142 : 106, (boundary - y) * (story ? 0.13 : 0.115));
        headline(98, y, 884, size, blue, true);
        yearY = y + size * 2.48;
        yearH = size * 0.81;
        const artY = yearY + yearH + 24;
        image("campus", 540, (artY + boundary - 22) / 2, 1024, boundary - artY - 22);
      }
      type("2027", center - 2 * yearH, yearY, 4 * yearH, yearH, ink, true);
      c.fillStyle = red;
      for (const sign of [-1, 1])
        c.fillRect(
          center + sign * yearH * 2,
          yearY + yearH * 0.51,
          sign * yearH * (side ? 0.45 : 0.74),
          8,
        );
      return (boundary + bottom - total) / 2;
    }
    case "winter": {
      const base = h - 540;
      const room = story ? base - 235 : h - (square ? 478 : 540);
      const top = story ? 255 : 148;
      const cityY = story ? base : Math.max(room, top + total + 180);
      const cityW = Math.min(1080, (h - cityY) * 2.32);
      c.save();
      c.globalCompositeOperation = "lighten";
      c.drawImage(art.city!, 540 - cityW / 2, cityY, cityW, h - cityY);
      c.restore();
      if (cityW < 1080) {
        for (const sign of [-1, 1]) {
          const x = 540 + (sign * cityW) / 2;
          const shade = c.createLinearGradient(x, 0, x - sign * cityW * 0.2, 0);
          shade.addColorStop(0, ink);
          shade.addColorStop(1, "#10101000");
          c.fillStyle = shade;
          c.fillRect(x + sign, cityY, -sign * (cityW * 0.2 + 1), h - cityY);
        }
      }
      for (let i = 0; i < 90; i++) {
        const x = (i * 137 + 63) % 1053,
          y = (i * 6337 + 158) % cityY;
        if (y < 143 || (x > 75 && x < 1000)) continue;
        star(c, x, y, i % 4 === 0 ? 13 : 4, white);
      }
      c.save();
      c.translate(789, story ? 145 : 88);
      c.scale(story ? 1 : 0.6, story ? 1 : 0.6);
      c.fillStyle = white;
      c.beginPath();
      c.arc(0, 0, 50, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = ink;
      c.beginPath();
      c.arc(-15, -14, 49, 0, Math.PI * 2);
      c.fill();
      star(c, -95, -24, 15, white);
      c.restore();
      const roomAbove = cityY - top - total;
      if (story) {
        const size = Math.min(146, (roomAbove - 60) / 3.9);
        headline(85, top, 910, size, white, true);
        type("2027", 185, top + size * 2.49, 710, size * 1.28, white, true);
        return (top + size * 3.77 + cityY - total) / 2;
      }
      const size = Math.min(96, roomAbove * 0.34);
      type("С Новым годом!", 85, top, 910, size, white, true);
      type("2027", 295, top + size * 1.2, 490, size * 1.07, white, true);
      return (top + size * 2.27 + cityY - total) / 2;
    }
    case "festive": {
      const foot = story ? 224 : square ? 135 : 166;
      const end = h - foot;
      const edge = end - Math.max(story ? 370 : square ? 268 : 315, total);
      if (story) {
        const size = Math.min(147, edge * 0.135);
        const label = edge - size * 2.22 - 35;
        const ballH = label - 202;
        image("ruby", 480, 165 + ballH / 2, 785, ballH);
        image("sapphire", 480 + ballH * 0.39, label - ballH * 0.228 - 10, 320, ballH * 0.42);
        headline(100, label, 882, size, red);
      } else {
        const size = Math.min(109, (edge - 152) * 0.33);
        headline(88, (edge + 144) / 2 - size * 1.08, 452, size, red);
        image("ruby", 768, (edge + 115) / 2, 442, edge - 163);
        const ball = Math.min(194, (edge - 156) * 0.41);
        image(
          "sapphire",
          768 + Math.min(151, (edge - 156) * 0.37),
          Math.min(edge - 30, (edge + 115) / 2 + 242) - ball / 2,
          186,
          ball,
        );
      }
      polygon(c, red, 0, end + foot * 0.53, 1080, end, 1080, h, 0, h);
      type("2027", 555, end + foot * 0.32, 444, foot * 0.54, white, true);
      return (edge + end - total) / 2;
    }

    case "postcard": {
      const rim = story ? 31 : 22;
      for (let i = 0; i < 4; i++) {
        c.save();
        c.translate(540, h / 2);
        c.rotate((i * Math.PI) / 2);
        const length = i % 2 ? h : 1080;
        c.translate(-length / 2, -(i % 2 ? 1080 : h) / 2);
        for (let x = 0; x < length; x += 99) {
          polygon(c, x % 2 ? blue : red, x - 20, rim, x + 9, 0, x + 68, 0, x + 39, rim);
        }
        c.restore();
      }
      const foot = story ? 388 : square ? 169 : 275;
      const end = h - foot;
      const edge = end - Math.max(story ? 437 : square ? 290 : 360, total);
      const y = story ? 514 : 162;
      const size = Math.min(story ? 141 : 108, (edge - y - 30) / 3.9);
      const stampH = story ? 269 : Math.min(232, edge - 184);
      const stampY = story ? 213 : 151;
      image("stamp", story ? 887 : 898, stampY + stampH / 2, 222, stampH);
      c.save();
      c.translate(story ? 754 : 804, stampY + stampH * 0.63);
      c.rotate(-0.17);
      if (!story) c.scale(0.66, 0.66);
      c.strokeStyle = "#2A2A2A";
      c.lineWidth = 4;
      for (const r of [95, 82]) {
        c.beginPath();
        c.arc(0, 0, r, 0, 2 * Math.PI);
        c.stroke();
      }
      for (let j = -2; j <= 2; j++) {
        c.beginPath();
        c.moveTo(-301, 20 * j);
        c.bezierCurveTo(-243, 20 * j - 43, -172, 20 * j + 43, -100, 20 * j);
        c.stroke();
      }
      c.textAlign = "center";
      c.font = "700 24px " + family;
      c.fillStyle = ink;
      c.fillText("ДУШАНБЕ", 0, -19);
      c.fillText("01.01.2027", 0, 16);
      star(c, 0, 48, 15, ink, 6);
      c.restore();
      headline(98, y, story ? 805 : 482, size, blue);
      type("2027", 99, y + size * 2.41, story ? 741 : 544, size * 1.35, red);
      c.save();
      c.beginPath();
      c.rect(rim, rim, 1080 - rim * 2, h - rim * 2);
      c.clip();
      c.shadowColor = "#2A2A2A66";
      c.shadowBlur = 14;
      c.shadowOffsetY = 6;
      polygon(c, "#ededed", 0, h, 480, end + 55, 1080, h);
      c.beginPath();
      c.moveTo(0, end - 19);
      c.lineTo(540, end + foot * 0.62);
      c.lineTo(1080, end - 19);
      c.strokeStyle = "#eee";
      c.lineWidth = 6;
      c.stroke();
      c.restore();
      image("seal", 635, end + foot * 0.387, 610, foot * 0.9);
      return (end + edge - total) / 2;
    }
    case "typography": {
      const end = h - (story ? 98 : 55);
      const edge = end - Math.max(total, story ? 377 : 289);
      const start = story ? 225 : 151;
      const labelH = Math.min(story ? 252 : 108, (edge - start) * 0.23);
      const label = edge - labelH - (story ? 48 : 36);
      const area = label - start - 38;
      const row = story ? Math.min(420, (area - 20) / 2) : Math.min(238, area);
      const x0 = story ? 540 - row : 540 - 2 * row;
      const y0 = start + (area - row * (story ? 2 : 1)) / 2;
      for (const [i, digit] of [..."2027"].entries()) {
        const x = x0 + row * (story ? i % 2 : i) + (story ? (i % 2 ? -31 : 31) : 0);
        const y = y0 + (story && i > 1 ? row : 0);
        if (i === 1) continue;
        c.save();
        c.shadowColor = "#10101055";
        c.shadowBlur = 23;
        c.shadowOffsetY = 14;
        for (let layer = 12; layer >= 0; layer -= 2) {
          type(
            digit,
            x + layer * 0.58,
            y + layer,
            row * 0.99,
            row * 0.87,
            layer === 0 ? blue : "#0c1d78",
            true,
          );
          c.shadowColor = "transparent";
        }
        c.restore();
      }
      image("ribbon", x0 + row * (story ? 1.39 : 1.48), y0 + row * 0.5, row * 1.02, row * 0.96);
      star(c, 81, y0 + 12, story ? 56 : 34, blue, 8);
      star(c, 1004, y0 + row * (story ? 1.86 : 0.95), story ? 65 : 33, blue, 8);
      if (story) headline(98, label, 886, labelH / 2.2, ink);
      else type("С Новым годом!", 100, label, 880, labelH, ink);
      return (end + edge - total) / 2;
    }
    case "collage": {
      const end = h - (story ? 97 : 56);
      const edge = end - Math.max(total, story ? 374 : 290);
      const start = story ? 231 : 167;
      const labelH = Math.min(story ? 335 : 164, (edge - start) * 0.32);
      const label = edge - labelH - (story ? 65 : 40);
      const area = label - start - 10;
      const tickets = Math.min(story ? 194 : 136, area * (story ? 0.246 : 0.41));
      const cy = start + tickets * 0.65;
      if (story) image("rip", 540, start + area * 0.26, 1180, area * 0.53);
      image("rip", 540, start + area * 0.49, 1170, area * 1.07);
      star(c, story ? 497 : 760, start + area * 0.54, Math.min(435, area * 0.43), red, 11);
      const handH = Math.min(story ? 682 : 388, area * (story ? 0.716 : 0.94));
      image("hand", 1080 - handH * 0.665, start + area * (story ? 0.68 : 0.52), handH * 1.37, handH);
      const mid = story ? 540 : 311;
      for (const [i, letter] of [..."2027"].entries()) {
        c.save();
        c.translate(mid + (i - 1.5) * tickets, story ? cy : start + area * 0.48);
        c.rotate([-0.18, 0.08, -0.1, 0.16][i]);
        c.fillStyle = "#faf9f6";
        c.shadowColor = "#10101055";
        c.shadowBlur = 10;
        c.shadowOffsetY = 5;
        c.fillRect(-tickets * 0.49, -tickets * 0.6, tickets * 0.98, tickets * 1.2);
        c.shadowColor = "transparent";
        type(letter, -tickets * 0.44, -tickets * 0.47, tickets * 0.88, tickets * 0.94, ink, true);
        c.restore();
      }
      const strip = (
        s: string,
        x: number,
        y: number,
        w: number,
        size: number,
        color: string,
        angle: number,
      ) => {
        c.save();
        c.translate(x, y);
        c.rotate(angle);
        c.fillStyle = color;
        c.fillRect(-w / 2, -size / 2, w, size);
        type(s, -w * 0.47, -size * 0.36, w * 0.94, size * 0.72, white, true);
        c.restore();
      };
      if (story) {
        strip("С НОВЫМ", 494, label + labelH * 0.24, 850, labelH * 0.52, ink, -0.043);
        strip("ГОДОМ!", 569, label + labelH * 0.75, 824, labelH * 0.53, red, -0.023);
      } else {
        strip("С НОВЫМ", 323, label + labelH * 0.5, 525, labelH * 0.92, ink, -0.047);
        strip("ГОДОМ!", 805, label + labelH * 0.5, 439, labelH * 0.92, red, 0.043);
      }
      return (end + edge - total) / 2;
    }
  }
}
