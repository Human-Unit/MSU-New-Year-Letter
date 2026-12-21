import { useEffect, useRef } from "react";
import { loadArt, type Assets } from "../../../lib/cards/assets";
import { formats, type Model } from "../../../lib/cards/model";
import { renderCard } from "../../../lib/cards/render";

export function Reel({ model, assets, finish }: {
  model: Model; assets?: Assets; finish: () => void;
}) {
  const reel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = reel.current!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) { finish(); return; }
    if (!assets) return;
    let active = true;
    let animation: Animation | undefined;
    const timeout = window.setTimeout(finish, 9000);
    motion.addEventListener("change", finish);
    async function play(brand: Assets) {
      const frames = [...model.roulette!, model];
      const cards = await Promise.all(frames.map(async frame => {
        const art = await loadArt(frame.style, true);
        if (!active) return;
        const canvas = document.createElement("canvas");
        canvas.width = 432;
        canvas.height = formats[model.format].height * 0.4;
        renderCard(canvas, frame === model ? model : {
          ...model, style: frame.style,
          ...(frame.draft !== undefined && { custom: true, draft: frame.draft }),
        }, brand, art);
        return canvas;
      }));
      if (!active) return;
      // Start just past the landing card, then ease through the last few frames.
      const steps = Math.ceil(12 / frames.length) * frames.length - 1;
      for (let i = 0; i <= steps && active; i++) {
        const card = cards[i % cards.length]!;
        const previous = host.firstElementChild;
        host.appendChild(card);
        const duration = 132 + 380 * Math.pow(i / steps, 6);
        const options = { duration, easing: i === steps ? "cubic-bezier(.2,.7,.2,1)" : "linear" };
        previous?.animate([{transform:"translateY(0)"}, {transform:"translateY(-102%)"}], options);
        animation = card.animate([{transform:"translateY(102%)"}, {transform:"translateY(0)"}], options);
        await animation.finished;
        previous?.remove();
      }
    }
    // A failed decorative layer must never prevent delivery of the full card.
    const complete = () => { if (active) finish(); };
    play(assets).then(complete, complete);
    return () => {
      active = false;
      animation?.cancel();
      clearTimeout(timeout);
      motion.removeEventListener("change", finish);
      host.replaceChildren();
    };
  }, [assets, model, finish]);
  return <>
    <div className={"stage " + model.format}>
      <div className="poster rolling" ref={reel} aria-hidden="true" />
      <span className="sr" role="status">Рулетка открыток</span>
    </div>
    <button className="skipReel" onClick={finish}>Показать итог сразу</button>
  </>;
}
