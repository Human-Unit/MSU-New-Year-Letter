import { useEffect, useRef } from "react";

import type { Style } from "../../../lib/cards/templates";
import { cobalt, duration, gold, ice, limits, makeBursts, pearl, rose, type EffectQuality } from "./show";
import { sampleYear } from "./year";

export function Fireworks({ enabled, design }: { enabled: boolean; design: Style["id"] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const foreground = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const node = canvas.current!;
    const root = node.closest("main")!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (!enabled || motion.matches) return;
    const ctx = node.getContext("2d");
    const front = foreground.current!;
    const near = front.getContext("2d");
    if (!ctx || !near) return;

    const poster = root.querySelector<HTMLElement>(".poster")!;
    const stage = root.querySelector<HTMLElement>(".stage")!;
    const header = root.querySelector("header")!;
    const mobile = innerWidth < 600;
    let quality: EffectQuality = navigator.hardwareConcurrency <= 4 || root.hasAttribute("data-lite")
      ? "lite" : mobile ? "mobile" : "full";
    let bursts = makeBursts(design, quality);
    let year: ReturnType<typeof sampleYear>;
    let w = 0, h = 0, cardWidth = 0, cardHeight = 0, centerY = 0, skyTop = 0;
    let scale = 1, shift = 0, budget = 0;
    const mask = document.createElement("canvas");
    function measure() {
      w = node.clientWidth;
      h = node.clientHeight;
      cardWidth = poster.offsetWidth;
      cardHeight = poster.offsetHeight;
      centerY = stage.offsetTop + poster.offsetTop + cardHeight / 2 - window.scrollY;
      skyTop = header.getBoundingClientRect().bottom + 4;
      scale = w < 600 && h > 650 ? .79 : .84;
      shift = Math.min(cardHeight * (1 - scale) * .46, 50);
      mask.width = cardWidth;
      mask.height = cardHeight;
      const brush = mask.getContext("2d")!;
      const inset = Math.min(20, cardWidth * .05);
      brush.shadowColor = "#000";
      brush.shadowBlur = inset;
      brush.fillRect(inset, inset, cardWidth - 2 * inset, cardHeight - 2 * inset);
    }
    const observerSize = new ResizeObserver(measure);
    // Fade only the two edge strips on lower-powered devices. CSS masks
    // otherwise require two full-screen compositing passes per frame.
    const fade = document.createElement("canvas");
    fade.width = 1;
    fade.height = 64;
    const brush = fade.getContext("2d")!;
    const gradient = brush.createLinearGradient(0, 0, 0, 64);
    gradient.addColorStop(0, "#000");
    gradient.addColorStop(1, "transparent");
    brush.fillStyle = gradient;
    brush.fillRect(0, 0, 1, 64);
    function protectControls(layer: CanvasRenderingContext2D, bottom: boolean) {
      layer.globalCompositeOperation = "destination-out";
      layer.globalAlpha = 1;
      const top = Math.max(0, skyTop - 22);
      layer.clearRect(0, 0, w, top);
      layer.drawImage(fade, 0, top, w, 35);
      if (bottom) {
        layer.clearRect(0, h - 100, w, 100);
        layer.save();
        layer.translate(0, h - 100);
        layer.scale(1, -1);
        layer.drawImage(fade, 0, 0, w, 64);
        layer.restore();
      }
    }

    // Reuse a soft light sprite per colour instead of blurring every particle.
    const lights = new Map<string, HTMLCanvasElement>();
    for (const color of [gold, ice, rose, pearl, cobalt]) {
      const sprite = document.createElement("canvas");
      sprite.width = sprite.height = 96;
      const brush = sprite.getContext("2d")!;
      const gradient = brush.createRadialGradient(48, 48, 0, 48, 48, 48);
      gradient.addColorStop(0, "#ffffff");
      gradient.addColorStop(.13, color + "df");
      gradient.addColorStop(.38, color + "5a");
      gradient.addColorStop(1, color + "00");
      brush.fillStyle = gradient;
      brush.fillRect(0, 0, 96, 96);
      lights.set(color, sprite);
    }
    const glow = (x: number, y: number, radius: number, color: string, alpha: number) => {
      ctx.globalAlpha = alpha;
      ctx.drawImage(lights.get(color)!, x - radius, y - radius, radius * 2, radius * 2);
    };

    // Near shells project towards the camera. Each spark has its own depth.
    const closeUps = [
      { at: 650, side: -1, height: .62, color: gold },
      { at: 1370, side: 1, height: .48, color: ice },
      { at: 2110, side: -1, height: .53, color: rose },
      { at: 2540, side: 1, height: .62, color: ice },
      { at: 3370, side: -1, height: .60, color: gold },
      { at: 3450, side: 1, height: .58, color: gold },
    ].map(shell => ({
      ...shell,
      sparks: Array.from({ length: limits[quality].close }, (_, i) => {
        const angle = i * 2.4 + Math.random() * .12;
        const depth = Math.random();
        const speed = .38 + Math.random() * .62;
        return {
          dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed,
          depth, phase: angle, sprite: lights.get(i % 4 ? shell.color : pearl)!,
        };
      }),
    }));
    // The paired finale shares one impulse. Leave the controls stationary.
    const impacts = closeUps.slice(0, -1);
    const landscape = root.querySelector(".recipientLandscape")!;
    const garland = root.querySelector(".recipientGarland")!;
    const edge = poster.querySelector(".iceMask")!;
    const rim = document.createElement("span");
    rim.className = "showRim";
    edge.append(rim);
    let nextImpact = 0;
    const shakes: Animation[] = [];
    function rockScene(direction: number, strength: number) {
      const targets = quality === "lite" ? [stage] : [landscape, garland, stage, node];
      for (const target of targets) {
        const amplitude = strength * (target === stage ? .58 : 1);
        const frames = [0, 1, -.72, .45, -.22, .08, 0].map((step) => ({
          transform: `translate3d(${direction * step * amplitude}px, ${-step * amplitude * .55}px, 0) rotate(${step * direction * amplitude * .055}deg) scale(${1 + Math.max(0, step) * strength / 480})`,
        }));
        shakes.push(target.animate(frames, { duration: 390, easing: "ease-out" }));
      }
    }
    const drawCloseUps = (time: number, width: number, height: number, zoomFactor: number, mid: number) => {
      if (time < closeUps[0].at) return;
      const cw = cardWidth * zoomFactor, ch = cardHeight * zoomFactor;
      const left = (width - cw) / 2, top = mid - ch / 2;
      const resolution = Math.min(1, Math.sqrt((quality === "lite" ? 200000 : 950000) / (width * height)));
      if (front.width !== Math.round(width * resolution) || front.height !== Math.round(height * resolution)) {
        front.width = Math.round(width * resolution);
        front.height = Math.round(height * resolution);
        near.setTransform(resolution, 0, 0, resolution, 0, 0);
      }
      near.clearRect(0, 0, width, height);
      near.globalCompositeOperation = "lighter";
      near.lineCap = "round";
      const radius = Math.min(width * .42, height * .53);
      while (nextImpact + 1 < impacts.length && time >= impacts[nextImpact + 1].at) nextImpact++;
      if (nextImpact < impacts.length && time >= impacts[nextImpact].at) {
        const power = quality === "lite" ? .15 : .62 + nextImpact * .12;
        const hit = impacts[nextImpact];
        rim.style.setProperty("--shine", hit.color);
        rim.style.setProperty("--side", hit.side < 0 ? "0%" : "100%");
        shakes.push(rim.animate([{ opacity: 0 }, { opacity: .9, offset: .12 }, { opacity: 0 }], 550));
        if (nextImpact === 4) {
          const sweep = edge.querySelector(".iceFlash");
          if (sweep) shakes.push(sweep.animate([
            { transform: "translateX(-120%)", opacity: 0 },
            { opacity: .68, offset: .5 },
            { transform: "translateX(120%)", opacity: 0 },
          ], { delay: 950, duration: 620 }));
          shakes.push(garland.animate([{ opacity: .45 }, { opacity: 1 }, { opacity: .65 }, { opacity: 1 }], 700));
        }
        if (time - impacts[nextImpact].at < 140) {
          rockScene(-impacts[nextImpact].side, (mobile ? 6 : 10) * power);
        }
        nextImpact++;
      }
      const impact = impacts[nextImpact - 1];
      const since = time - impact.at;
      if (since >= 0 && since < 360) {
        const intensity = Math.min(1, since / 48) * Math.exp(-Math.max(0, since - 48) / 88);
        glow(w * (impact.side < 0 ? .2 : .8), h * .8, h * .44, impact.color, .34 * intensity);
        near.globalAlpha = intensity * (nextImpact === impacts.length ? .34 : .22);
        near.fillStyle = impact.color === gold ? "#fff2c5" : impact.color === ice ? "#dbf4ff" : "#ffdfdb";
        near.fillRect(0, 0, width, height);
      }
      if (since < 490 && quality !== "lite") {
        const reach = width * .48 * Math.sqrt(since / 490);
        const origin = width * (impact.side < 0 ? .15 : .85);
        near.globalAlpha = .31 * (1 - since / 490) ** 2;
        near.strokeStyle = impact.color;
        near.lineWidth = 4;
        near.beginPath();
        near.arc(origin, mid, reach, 0, Math.PI * 2);
        near.stroke();
        near.lineWidth = 1;
        near.strokeStyle = pearl;
        near.stroke();
      }
      for (const shell of closeUps) {
        if (quality === "lite" && (shell.at === 1370 || shell.at === 2540)) continue;
        const age = (time - shell.at) / 1000;
        if (age < 0 || age >= 1.45) continue;
        const margin = left;
        const x = shell.side < 0 ? margin * .61 : width - margin * .61;
        const y = top + ch * shell.height;
        const flash = radius * (.32 + age * .4);
        near.globalAlpha = Math.exp(-age * 6);
        near.drawImage(lights.get(shell.color)!, x - flash, y - flash, flash * 2, flash * 2);
        near.drawImage(lights.get(pearl)!, x - flash * 1.7, y - 5, flash * 3.4, 10);
        for (let j = 0; j < Math.min(limits[quality].close, shell.sparks.length) && budget > 0; j++) {
          const spark = shell.sparks[j];
          budget--;
          const fade = Math.min(1, (1.45 - age) * 1.8, (duration - time) / 320);
          const flicker = .72 + .28 * Math.sin(spark.phase + age * 25);
          near.beginPath();
          let px = x, py = y, zoom = 1;
          for (let i = 5; i >= 0; i--) {
            const u = Math.max(0, age - i * .045);
            zoom = 1 / (1 - .72 * spark.depth * Math.min(1, u));
            const distance = radius * (1 - Math.exp(-2.6 * u)) * zoom;
            px = x + distance * spark.dx;
            py = y + distance * spark.dy + radius * u * u * .48;
            near.lineTo(px, py);
            if (i > 0 && age > .25) {
              const dust = (1 + spark.depth * 3) * flicker;
              near.globalAlpha = fade * .74;
              near.drawImage(spark.sprite, px - dust, py - dust, dust * 2, dust * 2);
            }
          }
          near.strokeStyle = shell.color;
          near.globalAlpha = fade * .62 * flicker;
          near.lineWidth = (1 + spark.depth) * zoom;
          near.stroke();
          const r = (5 + spark.depth * 11) * zoom * flicker;
          near.globalAlpha = fade;
          near.drawImage(spark.sprite, px - r, py - r, r * 2, r * 2);
          if (spark.depth > .8) {
            near.drawImage(lights.get(pearl)!, px - r, py - 2, r * 2, 4);
            near.drawImage(lights.get(pearl)!, px - 2, py - r, 4, r * 2);
          }
        }
      }
      // Keep the lettering clear while letting sparks skim the glass edges.
      near.globalCompositeOperation = "destination-out";
      near.globalAlpha = 1;
      near.drawImage(mask, left, top, cw, ch);
    };
    let slow = 0, samples = 0;
    let frame = 0, last = 0, t = 0, done = false;
    function stop() {
      cancelAnimationFrame(frame);
      observerSize.disconnect();
      dialogs.disconnect();
      window.removeEventListener("scroll", measure);
      rim.remove();
      stage.style.removeProperty("scale");
      stage.style.removeProperty("translate");
      root.removeAttribute("data-show");
      shakes.forEach(animation => animation.cancel());
      shakes.length = 0;
      document.removeEventListener("visibilitychange", resume);
      motion.removeEventListener("change", stop);
      node.width = node.height = front.width = front.height = 1;
      done = true;
    }
    const draw = (now: number) => {
      if (last) {
        t += now - last;
        if (now - last > 28) slow += now - last > 48 ? 3 : 1;
        if (++samples > 72) slow = samples = 0;
      }
      last = now;
      if (t >= duration || motion.matches) return stop();
      if (!w || !h) return stop();
      if (quality !== "lite" && (root.hasAttribute("data-lite") || slow > 18)) {
        quality = "lite";
        bursts = makeBursts(design, quality);
        root.setAttribute("data-show", "lite");
      }
      const digitCount = limits[quality].digits;
      budget = limits[quality].particles - (t >= 3350 ? digitCount : 0);
      const light = quality !== "full";
      const dpr = Math.min(devicePixelRatio, quality === "lite" ? .68 : light ? 1.25 : 1.5, Math.sqrt((light ? 350000 : 1600000) / (w * h)));
      if (node.width !== Math.round(w*dpr) || node.height !== Math.round(h*dpr)) {
        node.width = Math.round(w*dpr);
        node.height = Math.round(h*dpr);
        ctx.setTransform(dpr,0,0,dpr,0,0);
      }
      ctx.clearRect(0,0,w,h);
      ctx.lineCap = "round";
      ctx.globalCompositeOperation = "lighter";
      const narrow = w < 600;
      const size = narrow ? Math.min(w * 1.3, h * .7) : Math.min(w * .64, h);
      const zoom = Math.min(1, t / 760, (duration - t) / 590);
      const ease = zoom * zoom * (3 - 2 * zoom);
      const pullback = Math.min(1, Math.max(0, (t - 2870) / 480));
      const framing = ease * (w < 600 || design === "cocoa" ? .88 + .12 * pullback : .23 + .77 * pullback);
      const factor = 1 - (1 - scale) * framing;
      const mid = centerY + shift * framing;
      stage.style.scale = String(factor);
      stage.style.translate = "0 " + (shift * framing) + "px";
      const skyHeight = mid - cardHeight * factor / 2 - skyTop;
      for (const b of bursts) {
        const age = (t - b.at) / 1000;
        if (age < -.6 || age > 1.74) continue;
        const side = b.x < .5 ? .08 : .92;
        let x = w * (narrow && b.y > .28 ? side : b.x);
        if (b.accent && design === "cocoa") {
          x += (w / 2 - x) * Math.min(1, Math.max(0, (t - 1640) / 370));
        }
        if (b.accent && design === "airmail") x += (w - 2 * x) * Math.min(1, Math.max(0, age));
        if (b.shape === "plane") x += Math.max(0, age) * w * .12;
        const above = (narrow && b.y < .28) || (design === "cocoa" && b.accent);
        const y = above ? skyTop + skyHeight * .46 : h * (b.y + (narrow ? -.09 : .075));
        const radius = above ? Math.min(w * .174, Math.max(18, skyHeight * .47)) : size * b.radius * (narrow ? .8 : 1);
        if (age < 0) {
          for (let i = 0; i < 24; i++) {
            const u = (-age + i * .007) / .6;
            if (u > 1) break;
            const px = x + (b.x < .5 ? -1 : 1) * u * radius * .26;
            const py = y + h * .56 * u ** 1.65;
            glow(px, py, i ? 4 : 13, gold, (1 - i / 24) * .95);
          }
          continue;
        }
        glow(x, y, radius * .95, b.color, .74 * Math.exp(-age * 3));
        glow(x, y, radius * .4, pearl, Math.exp(-age * 8));
        const distance = radius * (1 - Math.exp(-age * 3.7));
        if (b.shape === "burst" && age > .45 && age < 1.1 && quality !== "lite") {
          const spread = (age - .45) * radius * .46;
          for (let j = 0; j < (mobile ? 3 : 5); j++) {
            const a = j * 1.257;
            for (let k = 0; k < 8 && budget > 0; k++) {
              glow(x + Math.cos(a) * radius * .73 + Math.cos(k * .785) * spread,
                y + Math.sin(a) * radius * .73 + Math.sin(k * .785) * spread, 6, gold, 1.1 - age);
              budget--;
            }
          }
        }
        const gravity = radius * b.gravity;
        const fall = gravity * age * age;
        const trailAge = Math.max(0, age - (b.outline ? .075 : .19));
        const trail = radius * (1 - Math.exp(-trailAge * 3.7));
        const tailAge = Math.max(0, age - (b.outline ? .13 : .38));
        const tail = radius * (1 - Math.exp(-tailAge * 3.7));
        for (const s of b.sparks) {
          if (age >= s.life || budget <= 0) continue;
          budget--;
          const px = x + distance * s.dx, py = y + distance * s.dy + fall;
          const fade = Math.min(1, (s.life - age) * (b.outline ? 3 : 1.7));
          const shimmer = .75 + .25 * Math.cos(age * 22 + s.phase);
          ctx.strokeStyle = s.color;
          const tx = x + trail * s.dx;
          const ty = y + trail * s.dy + gravity * trailAge ** 2;
          ctx.globalAlpha = .38 * fade * shimmer;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x + tail * s.dx, y + tail * s.dy + gravity * tailAge ** 2);
          ctx.lineTo(tx, ty);
          ctx.stroke();
          if (!b.outline && s.phase > 3 && age > .38) glow(tx, ty, 4, pearl, fade * shimmer);
          ctx.globalAlpha = .85 * fade * shimmer;
          ctx.lineWidth = narrow ? 1.35 : 1.8;
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(px, py);
          ctx.stroke();
          glow(px, py, b.outline ? (narrow ? 6 : 10) : (narrow ? 7 : 10) * shimmer, s.color, fade);
          ctx.globalAlpha = fade * shimmer;
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(px - 1, py - 1, 2, 2);
        }
      }
      drawCloseUps(t, w, h, factor, mid);
      if (t >= 3350 && skyHeight > 10) {
        const gather = 1 - Math.min(1, (t - 3350) / 390) ** .6;
        const rain = Math.max(0, (t - 4390) / 610);
        const span = Math.min(w * .69, 350, skyHeight * 2.85);
        const size = Math.max(2.3, span / Math.sqrt(digitCount) * .35);
        const alpha = Math.min(1, (t - 3350) / 200, (5000 - t) / 260);
        ctx.globalAlpha = .38 * Math.max(0, 1 - gather * 8 - rain * 6);
        ctx.drawImage(year.mask, w / 2 - span / 2, skyTop + skyHeight * .47 - span / 6, span, span / 3);
        for (let i = 0; i < digitCount; i++) {
          const p = year.points[i];
          const x = w / 2 + span * (p.x + rain * p.drift * .25) + gather * w * Math.sin(p.phase) * .37;
          const y = skyTop + skyHeight * .47 + span * p.y + gather * h * .23 + rain ** 2 * h * .24 * p.speed;
          const twinkle = .82 + .18 * Math.cos(p.phase + t / 92);
          glow(x, y, size, gold, twinkle * alpha);
          ctx.globalAlpha = alpha;
          ctx.fillStyle = pearl;
          ctx.fillRect(x - 1, y - 1, 2, 2);
        }
      }
      if (quality === "lite") {
        protectControls(ctx, false);
        if (t >= closeUps[0].at) protectControls(near, true);
      }
      frame = requestAnimationFrame(draw);
    };
    function resume() {
      cancelAnimationFrame(frame);
      last = 0;
      const paused = document.hidden || !!root.querySelector("dialog[open]");
      for (const a of shakes) {
        if (paused && a.playState === "running") a.pause();
        if (!paused && a.playState === "paused") a.play();
      }
      if (!paused && !done) {
        frame = requestAnimationFrame(draw);
      }
    }
    const observer = new MutationObserver(start);
    const dialogs = new MutationObserver(resume);
    function start() {
      if (!root.querySelector("[data-arrived]")) return;
      observer.disconnect();
      root.setAttribute("data-show", quality);
      measure();
      dialogs.observe(root, {subtree:true, attributes:true, attributeFilter:["open"]});
      observerSize.observe(stage);
      observerSize.observe(node);
      window.addEventListener("scroll", measure, { passive: true });
      year = sampleYear();
      document.addEventListener("visibilitychange", resume);
      motion.addEventListener("change", stop);
      resume();
    }
    observer.observe(root, {subtree:true, attributes:true, attributeFilter:["data-arrived"]});
    start();
    return () => {
      stop();
      observer.disconnect();
    };
  }, [enabled, design]);
  return (
    <>
      <canvas className="fireworks" ref={canvas} aria-hidden="true" />
      <canvas className="closeFireworks" ref={foreground} aria-hidden="true" />
    </>
  );
}
