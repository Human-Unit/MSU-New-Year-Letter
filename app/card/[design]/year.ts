// Sample NT Somic once. Farthest-point ordering keeps the glyphs legible
// when a slow device needs to drop from 420 points to the first 120.
function buildYear() {
  const mask = document.createElement("canvas");
  mask.width = 480;
  mask.height = 160;
  const ctx = mask.getContext("2d")!;
  ctx.font = '700 150px "NT Somic"';
  const metrics = ctx.measureText("2027");
  ctx.fillStyle = "#ffc158";
  ctx.fillText("2027", (480 - metrics.width) / 2,
    (160 + metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2);
  const data = ctx.getImageData(0, 0, 480, 160).data;
  const candidates = [];
  for (let y = 0; y < 160; y += 3) {
    for (let x = 0; x < 480; x += 3) {
      if (data[(y * 480 + x) * 4 + 3] > 180) candidates.push({ x, y, distance: Infinity });
    }
  }
  const points = [];
  let next = candidates[0];
  for (let i = 0; i < 420 && next; i++) {
    const center = next;
    points.push({
      x: center.x / 480 - .5, y: (center.y - 80) / 480,
      phase: i * 2.4, drift: Math.random() - .5, speed: .5 + Math.random(),
    });
    let best = 0;
    for (const p of candidates) {
      p.distance = Math.min(p.distance, (center.x - p.x) ** 2 + (center.y - p.y) ** 2);
      if (p.distance > best) {
        next = p;
        best = p.distance;
      }
    }
  }
  return { mask, points };
}

let cached: ReturnType<typeof buildYear> | undefined;
export function sampleYear() {
  return cached ??= buildYear();
}