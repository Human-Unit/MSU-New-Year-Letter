"use client";
import { memo, useEffect, useRef } from "react";
import { Garland } from "../../Winter";

export const RecipientScene = memo(function RecipientScene({ effects }: { effects: boolean }) {
  const scene = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = scene.current!;
    const root = node.parentElement!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const fine = matchMedia("(pointer: fine) and (min-width: 1024px)");
    const device = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    let lite = (device.deviceMemory ?? 8) <= 4 || navigator.hardwareConcurrency <= 4 || !!device.connection?.saveData;
    let frame = 0, sample = 0, previous = 0, slow = 0, count = 0;
    let x = 0, y = 0;
    function move(e: PointerEvent) {
      if (e.pointerType !== "mouse" || root.querySelector("dialog[open]")) return;
      x = (e.clientX / innerWidth - .5) * 16;
      y = (e.clientY / innerHeight - .5) * 10;
      if (!frame) frame = requestAnimationFrame(() => {
        frame = 0;
        node.style.setProperty("--scene-x", x + "px");
        node.style.setProperty("--scene-y", y + "px");
      });
    }
    function measure(t: number) {
      if (previous && t - previous > 28) slow++;
      previous = t;
      if (++count < 72) sample = requestAnimationFrame(measure);
      else if (slow > 18) { lite = true; refresh(); }
    }
    function refresh() {
      cancelAnimationFrame(frame); cancelAnimationFrame(sample); frame = 0;
      window.removeEventListener("pointermove", move);
      root.toggleAttribute("data-sleep", document.hidden);
      root.toggleAttribute("data-lite", lite);
      if (!effects || reduced.matches || lite) {
        node.style.removeProperty("--scene-x");
        node.style.removeProperty("--scene-y");
      }
      if (!effects || reduced.matches || lite || document.hidden) return;
      if (fine.matches) window.addEventListener("pointermove", move, { passive: true });
      previous = slow = count = 0;
      sample = requestAnimationFrame(measure);
    }
    refresh();
    document.addEventListener("visibilitychange", refresh);
    reduced.addEventListener("change", refresh);
    fine.addEventListener("change", refresh);
    return () => {
      cancelAnimationFrame(frame); cancelAnimationFrame(sample);
      window.removeEventListener("pointermove", move);
      document.removeEventListener("visibilitychange", refresh);
      reduced.removeEventListener("change", refresh);
      fine.removeEventListener("change", refresh);
    };
  }, [effects]);
  return (
    <div className="recipientScene" ref={scene} aria-hidden="true">
      <div className="recipientLandscape" />
      <div className="recipientHalo" />
      <div className="recipientGarland">
        {Array.from({ length: 4 }, (_, i) => <Garland key={i} strand={i} />)}
      </div>
      <div className="recipientSnow">
        {Array.from({ length: 42 }, (_, i) => (
          <i key={i} data-near={i % 4 === 0 || undefined}
            style={{ left: ((i * 37.41) % 100) + "%",
              width: (i % 4 === 0 ? 4 : 1.5 + i % 3) + "px",
              animationDuration: (i % 4 === 0 ? 12 + i % 5 : 20 + i % 11) + "s",
              animationDelay: -(i * 3.719 % 27) + "s" }} />
        ))}
      </div>
    </div>
  );
});
