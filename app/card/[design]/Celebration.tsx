import { useEffect, useRef } from "react";
import { celebrate } from "../../../lib/cards/celebration";
import type { Gift } from "../../../lib/cards/model";

export function Celebration({ effect }: { effect: Gift["effect"] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (!ctx || motion.matches) return;
    const root = canvas.closest("main")!;
    // Leave room for the sky on narrow screens. Keep the toolbar fixed.
    const space = root.querySelector(".poster")?.animate([
      { scale: "1" }, { scale: ".84", offset: .14 },
      { scale: ".84", offset: .78 }, { scale: "1" },
    ], { duration: 5000, easing: "ease-in-out" });
    let time = 0, last = 0, frame = 0;
    function resize() {
      const ratio = Math.min(1.5, devicePixelRatio, Math.sqrt(1200000 / (innerWidth * innerHeight)));
      canvas.width = innerWidth * ratio;
      canvas.height = innerHeight * ratio;
      ctx!.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    function draw(now: number) {
      if (last) time += (now - last) / 1000;
      last = now;
      ctx!.clearRect(0, 0, innerWidth, innerHeight);
      if (time >= 5) { space?.cancel(); return; }
      celebrate(ctx!, effect, innerWidth, innerHeight, time);
      frame = requestAnimationFrame(draw);
    }
    function sync() {
      cancelAnimationFrame(frame);
      last = 0;
      if (motion.matches) {
        space?.cancel();
        time = 5;
        ctx!.clearRect(0, 0, innerWidth, innerHeight);
      }
      if (time >= 5) return;
      if (!document.hidden && !root.querySelector("dialog[open]")) {
        if (space?.playState === "paused") space.play();
        frame = requestAnimationFrame(draw);
      } else space?.pause();
    }
    const observer = new MutationObserver(sync);
    observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ["open"] });
    resize();
    sync();
    window.addEventListener("resize", resize);
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      cancelAnimationFrame(frame);
      space?.cancel();
      observer.disconnect();
      window.removeEventListener("resize", resize);
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [effect]);
  return <canvas className="fireworks" data-celebration={effect} ref={ref} aria-hidden="true" />;
}
