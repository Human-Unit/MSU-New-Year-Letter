import type { Gift } from "./model";

const colors = ["#ffcf72", "#ff4765", "#70dfff", "#fffbea", "#608bff"];
const tau = Math.PI * 2;
const noise = (n: number) => (Math.sin(n * 153.9 + 7) * 9143.61 % 1 + 1) % 1;

function sparkle(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const d = i % 2 ? r * .23 : r;
    ctx.lineTo(Math.cos(i * tau / 8) * d, Math.sin(i * tau / 8) * d);
  }
  ctx.fill();
}

// Derive positions from time rather than frame count so live and recorded motion agree.
export function celebrate(ctx: CanvasRenderingContext2D, effect: Gift["effect"],
  w: number, h: number, seconds: number) {
  if (seconds < 0 || seconds >= 5) return;
  const fade = Math.min(1, seconds * 5, (5 - seconds) * 1.4);
  const count = effect === "stars" ? 21 : w < 600 ? 105 : 190;
  for (let i = 0; i < count; i++) {
    const a = noise(i), b = noise(i + 280), depth = noise(i + 500);
    const t = seconds - a * (effect === "stars" ? 4 : 1.6);
    if (t < 0) continue;
    ctx.save();
    ctx.globalAlpha = fade;
    if (effect === "confetti") {
      const distance = Math.min(1, t * 1.9);
      const x = (1 - (1 - distance) ** 3) * (.05 + b * .7) * w + 24 * Math.sin(i + 4 * t);
      const y = h * (.93 - (.48 + depth * .53) * (1 - (1 - distance) ** 3) + .09 * t * t);
      ctx.translate(i % 2 ? x : w - x, y);
      ctx.rotate(i + t * (3 + 6 * b));
      ctx.scale(Math.sin(8 * t + i), 1);
      ctx.fillStyle = colors[i % colors.length];
      if (i % 5) ctx.fillRect(-3, -6, 6, 12);
      else sparkle(ctx, 9);
    } else if (effect === "snow") {
      const phase = i + seconds * 2;
      ctx.translate((b * w + seconds * (35 + depth * 80) + 34 * Math.cos(phase) + w) % w,
        (a * h + seconds * (56 + depth * 113)) % h);
      ctx.globalAlpha *= .34 + depth * .64;
      ctx.rotate(phase * .44);
      ctx.fillStyle = "#fff";
      if (i % 8) {
        ctx.beginPath();
        ctx.arc(0, 0, 1 + depth * 2.2, 0, tau);
        ctx.fill();
      } else {
        ctx.strokeStyle = "#effaff";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let j = 0; j < 6; j++) {
          ctx.rotate(tau / 6);
          ctx.moveTo(0, 0); ctx.lineTo(0, 10);
          ctx.moveTo(-3, 8); ctx.lineTo(0, 5); ctx.lineTo(3, 8);
        }
        ctx.stroke();
      }
    } else if (effect === "stars" && t < 1.2) {
      const x = i % 3 === 0 ? .22 + b * .18 : i % 3 === 1 ? 1 + b * .24 : .38 + b * .54;
      ctx.translate(w * (x - t * .45), h * (.04 + depth * .46 + .38 * t));
      ctx.globalAlpha *= Math.sin(t * Math.PI / 1.2);
      ctx.rotate(-.66);
      const trail = ctx.createLinearGradient(0, 0, 125, 0);
      trail.addColorStop(0, "#ffedb1"); trail.addColorStop(1, "#fff6da00");
      ctx.fillStyle = trail;
      ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(125, 0); ctx.lineTo(0, 2); ctx.fill();
      ctx.rotate(.66);
      ctx.fillStyle = "#fff6bf"; sparkle(ctx, 8 + 8 * depth);
      ctx.fillStyle = "#fff"; sparkle(ctx, 6);
    }
    ctx.restore();
  }
}
