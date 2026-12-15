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

export function fit(
  ctx: CanvasRenderingContext2D,
  text: string,
  family: string,
  weight: number,
  width: number,
  height: number,
  max: number,
  min: number,
) {
  for (let size = max; size >= min; size -= 2) {
    const font = `${weight} ${size}px ${family}`;
    ctx.font = font;
    const measure = (s: string) => {
      const m = ctx.measureText(s);
      return Math.max(m.width, m.actualBoundingBoxLeft + m.actualBoundingBoxRight);
    };
    const step = Math.round(size * 1.19);
    const lines = wrap(text, width, measure);
    if (lines.length * step > height || lines.some((line) => measure(line) > width)) continue;
    const metrics = lines.map((line) => ctx.measureText(line));
    const ascent = Math.max(...metrics.map((m) => m.actualBoundingBoxAscent));
    const descent = Math.max(...metrics.map((m) => m.actualBoundingBoxDescent));
    if (ascent + descent > step) continue;
    const baseline = Math.min(step - descent, Math.max(ascent, step * 0.76));
    return { font, lines, step, baseline, height: lines.length * step };
  }
  throw new Error("Текст не помещается. Сократи его или убери лишние переносы строк.");
}
