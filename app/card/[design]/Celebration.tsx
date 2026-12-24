import { useEffect, useRef, type RefObject } from "react";
import { celebrate } from "../../../lib/cards/celebration";
import type { Gift } from "../../../lib/cards/model";
import type { Soundtrack } from "./sound";

export function Celebration({ effect, soundRef }: {
  effect: Gift["effect"]; soundRef: RefObject<Soundtrack | null>;
}) {
  const back = useRef<HTMLCanvasElement>(null);
  const front = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const rear = back.current!.getContext("2d");
    const near = front.current!.getContext("2d");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (!rear || !near || motion.matches) return;
    const layers = [rear, near];
    const root = rear.canvas.closest("main")!;
    const lite = navigator.hardwareConcurrency <= 4;
    const tilt = effect === "confetti" ? 1.7 : effect === "snow" ? 1.1 : .6;
    const space = root.querySelector(".poster")?.animate([
      { scale: "1", rotate: "0deg" },
      { scale: ".84", rotate: tilt + "deg", offset: .16 },
      { scale: ".83", rotate: -tilt + "deg", offset: .42 },
      { scale: ".84", rotate: tilt + "deg", offset: .65 },
      { scale: ".85", rotate: "0deg", offset: .79 },
      { scale: "1", rotate: "0deg" },
    ], { duration: 5000, easing: "ease-in-out" });
    space?.pause();
    let time = 0, last = 0, frame = 0, running = false;
    function resize() {
      if (time >= 5) return;
      const ratio = Math.min(lite ? 1 : 1.5, devicePixelRatio, Math.sqrt(1200000 / (innerWidth * innerHeight)));
      for (const ctx of layers) {
        ctx.canvas.width = innerWidth * ratio;
        ctx.canvas.height = innerHeight * ratio;
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      }
    }
    function finish() {
      cancelAnimationFrame(frame);
      space?.cancel();
      soundRef.current?.stop();
      time = 5;
      for (const ctx of layers) ctx.canvas.width = ctx.canvas.height = 1;
    }
    function draw(now: number) {
      if (!last) {
        space?.play();
        soundRef.current?.play(time * 1000);
      } else time += (now - last) / 1000;
      last = now;
      if (time >= 5) return finish();
      for (const ctx of layers) {
        ctx.clearRect(0, 0, innerWidth, innerHeight);
        celebrate(ctx, effect, innerWidth, innerHeight, time, ctx === near, lite);
      }
      frame = requestAnimationFrame(draw);
    }
    function sync() {
      if (time >= 5) return;
      if (motion.matches) return finish();
      const visible = !document.hidden && !root.querySelector("dialog[open]");
      if (visible === running) return;
      running = visible;
      last = 0;
      if (visible) frame = requestAnimationFrame(draw);
      else {
        cancelAnimationFrame(frame);
        space?.pause();
        soundRef.current?.stop();
      }
    }
    const observer = new MutationObserver(sync);
    observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ["open"] });
    resize();
    sync();
    window.addEventListener("resize", resize);
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      finish();
      observer.disconnect();
      window.removeEventListener("resize", resize);
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [effect, soundRef]);
  return <>
    <canvas className="fireworks" data-celebration={effect} ref={back} aria-hidden="true" />
    <canvas className="closeFireworks" ref={front} aria-hidden="true" />
  </>;
}
