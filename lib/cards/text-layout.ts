const segmenter = new Intl.Segmenter("ru", { granularity: "grapheme" });
export function count(text: string) {
  let length = 0;
  for (const part of segmenter.segment(text)) {
    if (part.segment) length++;
  }
  return length;
}

type Measure = (text: string) => number;

export function wrap(text: string, width: number, measure: Measure) {
  const lines: string[] = [];
  for (const paragraph of text.split(/\r\n?|\n/)) {
    let line = "";
    for (const token of paragraph.match(/\s+|\S+/gu) ?? []) {
      if (measure(line + token) <= width) {
        line += token;
        continue;
      }
      if (line.trim()) lines.push(line.trimEnd());
      line = "";
      if (!token.trim()) continue;
      if (measure(token) <= width) {
        line = token;
        continue;
      }
      for (const { segment } of segmenter.segment(token)) {
        if (measure(line + segment) > width) {
          if (!line) throw new Error("Символ слишком широкий. Измени пожелание.");
          lines.push(line);
          line = "";
        }
        line += segment;
      }
    }
    lines.push(line.trimEnd());
  }
  return lines;
}

// Improve a short last line without changing explicit breaks or splitting graphemes.
// Only reflow a boundary when it originally fell on a single, ordinary space.
export function balanceClosingLines(lines: string[], text: string, width: number, measure: Measure) {
  if (lines.length < 2 || /[^\S ]| {2}/u.test(text) || lines.join(" ") !== text.trim())
    return lines;
  const next = lines.slice();
  const i = next.length - 2;
  let left = next[i], right = next[i + 1];
  let difference = measure(left) - measure(right);
  while (difference > 0) {
    const cut = left.lastIndexOf(" ");
    if (cut < 1) break;
    const shorter = left.slice(0, cut);
    const longer = left.slice(cut + 1) + " " + right;
    const w = measure(longer), d = measure(shorter) - w;
    if (w > width || Math.abs(d) >= difference) break;
    left = shorter;
    right = longer;
    difference = d;
  }
  next[i] = left;
  next[i + 1] = right;
  return next;
}

export function fit(
  ctx: CanvasRenderingContext2D,
  text: string,
  family: string,
  weight: number,
  width: number,
  height: number,
  max: number,
  min: number,
  balanceLastLine = false,
) {
  for (let size = max; size >= min; size -= 2) {
    const font = `${weight} ${size}px ${family}`;
    ctx.font = font;
    const measure = (s: string) => {
      const m = ctx.measureText(s);
      return Math.max(m.width, m.actualBoundingBoxLeft + m.actualBoundingBoxRight);
    };
    const step = Math.round(size * 1.19);
    let lines = wrap(text, width, measure);
    if (lines.length * step > height || lines.some((line) => measure(line) > width)) continue;
    if (balanceLastLine) lines = balanceClosingLines(lines, text, width, measure);
    const metrics = lines.map((line) => ctx.measureText(line));
    const ascent = Math.max(...metrics.map((m) => m.actualBoundingBoxAscent));
    const descent = Math.max(...metrics.map((m) => m.actualBoundingBoxDescent));
    if (ascent + descent > step) continue;
    const baseline = Math.min(step - descent, Math.max(ascent, step * 0.76));
    return { font, lines, step, baseline, height: lines.length * step };
  }
  throw new Error("Текст не помещается. Сократи его или убери лишние переносы строк.");
}
