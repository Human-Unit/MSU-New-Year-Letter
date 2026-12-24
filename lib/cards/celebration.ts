import type { Gift } from "./model";

type Brush = CanvasRenderingContext2D;
const tau = Math.PI * 2;
const gold = "#ffd474", ice = "#86dfff";
const paper = [gold, "#ff4660", ice, "#fffbea", "#819aff", "#ffc381"];
const noise = (n: number) => (Math.sin(n * 153.9 + 7) * 9143.61 % 1 + 1) % 1;
const seeds = Array.from({length: 360}, (_, i) => [noise(i), noise(i + 371), noise(i + 773)]);
const pulse = (age: number, span: number) => Math.exp(-((age / span) ** 2));

function glow(ctx: Brush, x: number, y: number, radius: number, tint: string) {
  const ramp = ctx.createRadialGradient(x, y, 0, x, y, radius);
  ramp.addColorStop(0, tint);
  ramp.addColorStop(.22, tint + "72");
  ramp.addColorStop(1, tint + "00");
  ctx.fillStyle = ramp;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function sparkle(ctx: Brush, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  for (let i = 0; i < 4; i++) {
    ctx.quadraticCurveTo(x, y, x + r * Math.cos(i * tau / 4), y + r * Math.sin(i * tau / 4));
  }
  ctx.fill();
}

// The four launch cues follow the pops in the recording.
const pops = [.4, .85, 2.7, 3];

function confetti(ctx: Brush, w: number, h: number, t: number, front: boolean, count: number, size: number, fade: number) {
  pops.forEach((cue, burst) => {
    const age = t - cue;
    if (age < -.3 || age > 2.95) return;
    const right = burst % 2;
    const base = burst < 2 ? .78 : .62;
    const flash = pulse(age, .16);
    ctx.save();
    ctx.translate(right * w, h * base);
    if (right) ctx.scale(-1, 1);
    if (flash > .01) {
      ctx.globalAlpha = fade * flash * (front ? .42 : 1);
      glow(ctx, w * .04, 0, h * .36, right ? ice : gold);
      ctx.strokeStyle = "#fffbe5";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(w * .04, 0, Math.min(w, h) * Math.max(0, age) * .86, 0, tau);
      ctx.stroke();
    }
    const distance = 1 - Math.exp(-Math.max(0, age) * 3);
    for (let i = 0; i < count && age > 0; i++) {
      const [a,b,c] = seeds[i + 60 * burst + (front ? 104 : 0)];
      const x = (.025 + distance * (.04 + b * b * .86)) * w + distance * 22 * Math.sin(i + age * 4);
      const y = h * (-distance * (.27 + a * .74) + .116 * age ** 2 + .022 * Math.cos(i + age * 6));
      if (y < -base * h - 30 || y > (1 - base) * h + 30) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(i + age * (3 + b * 6));
      const turn = Math.sin(age * 8 + i);
      const r = size * (front ? 1.55 : 1) * (3.5 + 5 * c);
      const color = paper[(i + burst) % paper.length];
      ctx.fillStyle = turn > .86 ? "#fffde5" : color;
      ctx.globalAlpha = fade * (front ? edge(x, y + h * base, w, h) : 1) * Math.min(1, (2.95 - age) * 2);
      if (i % 9 === 0) {
        ctx.lineWidth = r * .42;
        ctx.strokeStyle = color;
        ctx.beginPath();
        for (let j = 0; j <= 24; j++) {
          ctx.lineTo(Math.sin(j * .58 + age * 7) * r * .64, r * (j - 12) * .24);
        }
        ctx.stroke();
      } else if (i % 7 === 0) {
        sparkle(ctx, 0, 0, r * 1.4);
      } else {
        ctx.scale(.15 + .85 * Math.abs(turn), 1);
        ctx.fillRect(-.52 * r, -r, r, r * 2);
        ctx.fillStyle = "#ffffff8c";
        ctx.fillRect(-.52 * r, -r, r * .26, r * 2);
      }
      ctx.restore();
    }
    ctx.restore();
  });
}

function crystal(ctx: Brush, r: number) {
  ctx.strokeStyle = "#f6ffff";
  ctx.lineWidth = Math.max(1, r * .074);
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    ctx.rotate(tau / 6);
    ctx.moveTo(0, 0); ctx.lineTo(0, r);
    ctx.moveTo(0, r * .35); ctx.lineTo(r * .3, r * .175);
    for (const y of [.52, .74]) {
      ctx.moveTo(-r * .2, r * (y + .19));
      ctx.lineTo(0, r * y);
      ctx.lineTo(r * .2, r * (y + .19));
    }
  }
  ctx.stroke();
}

function blizzard(ctx: Brush, w: number, h: number, t: number, front: boolean, count: number, size: number, fade: number) {
  const wind = pulse(t - 1.3, .51) - pulse(t - 3.1, .64);
  const drift = .34 * (Math.tanh((t - 1.3) * 3) - Math.tanh((t - 3.1) * 2.5));
  if (!front) {
    ctx.globalAlpha = fade * .58 * Math.abs(wind);
    glow(ctx, w * (wind < 0 ? 1 : 0), h * .4, h * .7, ice);
    for (let i = 0; i < 8; i++) {
      const y = h * (.5 + .27 * Math.sin(t * 2 + i * .09));
      ctx.lineWidth = i === 0 ? 5 : 1;
      ctx.strokeStyle = i === 0 ? "#80daff50" : "#d7f8ff88";
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * .33, y - h * .48, w * .62, h * 1.02, w, h - y);
      ctx.stroke();
    }
  }
  for (let i = 0; i < count; i++) {
    const [a,b,c] = seeds[i + (front ? 225 : 0)];
    const phase = i + t * (1 + c);
    const x = ((b + drift * (.33 + c) + .045 * Math.sin(phase) + t * .03 + 1) % 1) * (w + 80) - 40;
    const y = ((a + t * (.08 + c * .2) + .12 * Math.cos(phase + x / w * 4) + 1) % 1) * (h + 80) - 40;
    const alpha = front ? edge(x, y, w, h) : .4 + .6 * c;
    if (alpha <= 0) continue;
    ctx.globalAlpha = fade * alpha;
    const r = size * (front ? 1.8 : 1) * (1 + c * 2.1);
    if (i % (front ? 3 : 12) === 0) {
      glow(ctx, x, y, r * 9, ice);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(phase * .38 + drift);
      crystal(ctx, r * 5);
      ctx.restore();
    } else if (i % 5 === 0) {
      glow(ctx, x, y, r * 3.8, "#ffffff");
    } else {
      ctx.lineCap = "round";
      ctx.lineWidth = r;
      ctx.strokeStyle = "#faffff";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + wind * r * 4, y + r);
      ctx.stroke();
    }
  }
}

function starlight(ctx: Brush, w: number, h: number, t: number, front: boolean, count: number, size: number, fade: number) {
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < count; i++) {
    const [a,b,c] = seeds[i + (front ? 180 : 0)];
    const x = a * w, y = b * h;
    const shine = pulse((t + c * 2.2) % 2.2 - 1.1, .22);
    ctx.globalAlpha = fade * (.2 + .8 * shine) * (front ? edge(x, y, w, h) : 1);
    const r = size * (2 + shine * 13);
    if (shine > .06) glow(ctx, x, y, r * 2, gold);
    ctx.fillStyle = "#fffacc";
    sparkle(ctx, x, y, r);
  }
  // Curving meteor showers, followed by two crossing trails in the finale.
  [.75, 1.75, 3.1, 3.38].forEach((cue, j) => {
    const phase = (t - cue) / 1.22;
    if (phase < -.78 || phase > 1.1) return;
    const tone = j % 2 ? ice : gold;
    ctx.save();
    if (j % 2) { ctx.translate(w, 0); ctx.scale(-1, 1); }
    for (let k = 0; k < (front ? 1 : 4); k++) {
      let previousX = 0, previousY = 0;
      for (let i = 0; i < 54; i++) {
        const p = phase - i * .008 - k * .09;
        const x = w * (.115 + p * p * .86 - .56 * p + k * .12);
        const y = h * (.45 + p * .7 + k * .03 + (j - 1) * .075);
        const tail = 1 - i / 54;
        const bright = (front ? edge(x, y, w, h) : 1) * Math.min(1, (1.1 - phase) * 3);
        const fromX = previousX, fromY = previousY;
        previousX = x;
        previousY = y;
        if (bright <= 0 || y < -40 || y > h + 40) continue;
        const r = size * (k ? .56 : 1) * (front ? 1.32 : 1);
        ctx.globalAlpha = fade * bright * tail;
        if (i === 0) {
          glow(ctx, x, y, 54 * r, tone);
          ctx.fillStyle = "#fff9e8";
          sparkle(ctx, x, y, r * (12 + 14 * pulse(p, .21)));
        } else {
          ctx.strokeStyle = tone;
          ctx.lineWidth = (.45 + tail * 5) * r;
          ctx.beginPath();
          ctx.moveTo(fromX, fromY);
          ctx.lineTo(x, y);
          ctx.stroke();
          ctx.fillStyle = tone;
          const [a,b] = seeds[i + k * 54];
          sparkle(ctx, x + (a - .5) * i * r, y + (b - .5) * i * r, r * tail * 4);
        }
      }
    }
    ctx.restore();
  });
}

// Fade the near layer over the margins, keeping the centre clear for reading.
function edge(x: number, y: number, w: number, h: number) {
  const distance = Math.min(x / w, 1 - x / w, y / h, 1 - y / h);
  return Math.min(1, Math.max(0, (.177 - distance) * 13));
}

export function celebrate(ctx: Brush, effect: Gift["effect"], w: number, h: number, seconds: number,
  front = false, lite = false) {
  if (seconds <= 0 || seconds >= 5) return;
  const size = Math.min(1.65, Math.min(w, h) / 390);
  const density = lite ? .55 : w < 600 ? .78 : 1;
  const fade = Math.min(1, seconds * 5, (5 - seconds) * 1.6);
  ctx.save();
  if (effect === "stars") starlight(ctx, w, h, seconds, front, (front ? 48 : 115) * density, size, fade);
  if (effect === "snow") blizzard(ctx, w, h, seconds, front, (front ? 54 : 218) * density, size, fade);
  if (effect === "confetti") confetti(ctx, w, h, seconds, front, (front ? 37 : 74) * density, size, fade);
  ctx.restore();
}
