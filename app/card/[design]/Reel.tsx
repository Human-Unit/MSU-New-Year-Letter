import { useEffect, useRef } from "react";
import { loadArt, type Assets } from "../../../lib/cards/assets";
import { formats, type Model } from "../../../lib/cards/model";
import { renderCard } from "../../../lib/cards/render";

// The reel shares the exact bounding box of the full-resolution canvas underneath.
export function Reel({ model, assets, finish }: {
  model: Model; assets?: Assets; finish: () => void;
}) {
  const reel = useRef<HTMLDivElement>(null);
  const marker = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const host = reel.current!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) { finish(); return; }
    if (!assets) return;
    let active = true;
    let raf = 0;
    const timeout = window.setTimeout(finish, 9000);
    motion.addEventListener("change", finish);
    async function play(brand: Assets) {
      const frames = [...model.roulette!, model];
      const cards = await Promise.all(frames.map(async frame => {
        const art = await loadArt(frame.style, true);
        if (!active) return;
        const sheet = document.createElement("div");
        const canvas = document.createElement("canvas");
        sheet.appendChild(canvas);
        canvas.dataset.style = String(frame.style);
        canvas.width = 432;
        canvas.height = formats[model.format].height * 0.4;
        renderCard(canvas, frame === model ? model : {
          ...model, style: frame.style,
          ...(frame.draft !== undefined && { custom: true, draft: frame.draft }),
        }, brand, art);
        return sheet;
      }));
      if (!active) return;
      clearTimeout(timeout);
      const last = cards.length - 1;
      cards.forEach(sheet => host.appendChild(sheet!));
      // Cruise through the deck, brake over the final three cards, then settle.
      const brake = Math.min(3, last / 2);
      const speed = 195 + 350 / last;
      const cruise = speed * (last - brake);
      const duration = cruise + 2 * speed * brake;
      let time = 0, previous = 0;
      function tick(now: number) {
        if (!active) return;
        if (previous && !document.hidden) time += Math.min(48, now - previous);
        previous = now;
        const travel = Math.max(0, time - 340);
        const remaining = Math.max(0, (duration - travel) / (duration - cruise));
        const position = travel < cruise ? travel / speed : last - brake * remaining ** 2;
        const settle = Math.min(1, Math.max(0, (travel - duration + 280) / 690));
        const open = settle * settle * (3 - 2 * settle);
        const pulse = Math.cos(2 * Math.PI * position);
        if (marker.current) {
          marker.current.style.transform = "scale(" + (.84 + pulse * .16 + open * .55) + ")";
          marker.current.style.opacity = String(1 - open);
        }
        if (open > 0 && !host.hasAttribute("data-landing")) host.setAttribute("data-landing", "");
        cards.forEach((sheet, index) => {
          if (!sheet) return;
          const offset = index - position;
          const distance = Math.abs(offset);
          if (distance > 3) {
            if (!sheet.hidden) sheet.hidden = true;
            return;
          }
          if (sheet.hidden) sheet.hidden = false;
          const tilt = Math.tanh(offset * 1.6);
          const focus = Math.exp(-distance * distance * 2);
          const winner = index === last;
          const scale = .67 + .19 * focus + (winner ? .14 * open : 0);
          const x = 63 * offset + 13 * tilt;
          sheet.style.transform = "translate3d(" + x + "%,0,0) perspective(1100px) rotateY(" +
            (-34 * tilt) + "deg) rotateZ(" + (3 * tilt) + "deg) scale(" + scale + ")";
          sheet.style.zIndex = String(50 - Math.round(10 * distance));
          sheet.style.opacity = String(Math.max(0, 1 - distance ** 2 / 8) * (winner ? 1 : 1 - open));
          sheet.style.setProperty("--shine", (tilt * 100 + open * 100) + "%");
        });
        if (settle === 1) finish();
        else raf = requestAnimationFrame(tick);
      }
      tick(performance.now());
    }
    play(assets).catch(() => { if (active) finish(); });
    return () => {
      active = false;
      cancelAnimationFrame(raf);
      clearTimeout(timeout);
      motion.removeEventListener("change", finish);
      host.removeAttribute("data-landing");
      host.replaceChildren();
    };
  }, [assets, model, finish]);
  return <div className="reelScene">
    <svg className="reelOrbit" viewBox="0 0 1000 440" preserveAspectRatio="none" aria-hidden="true">
      <path id="orbit" d="M-40 299 Q500 523 1040 299" pathLength="1" />
      <use href="#orbit" />
      <use href="#orbit" />
    </svg>
    <div className="rolling" ref={reel} aria-hidden="true" />
    <svg ref={marker} className="reelMarker" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#ffdb8e" d="M24 0Q26 21 47 24Q26 27 24 48Q22 27 1 24Q22 21 24 0Z" />
      <path fill="white" d="M24 9L27 21L39 24L27 27L24 39L21 27L9 24L21 21Z" />
    </svg>
    <div className="reelSparks" aria-hidden="true">
      {Array.from({ length: 18 }, (_, i) =>
        <i key={i} style={{
          left: i % 2 ? "99%" : "1%", top: (8 + (i * 37) % 84) + "%",
          animationDelay: (i * 23 % 195) + "ms",
          rotate: (i % 2 ? 1 : -1) * (40 + i * 29 % 102) + "deg",
        }} />
      )}
    </div>
    <span className="sr" role="status">Рулетка открыток</span>
  </div>;
}
