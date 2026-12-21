import { memo, useEffect, useId, useRef } from "react";
import { Flake } from "./icons";

const lights = ["#25c7ff", "#ffbb49", "#ff315b", "#16e8bc", "#b88fff", "#ffbb55", "#fb4265"];

export function Garland({ strand }: { strand: number }) {
  const id = useId();
  return (
    <svg viewBox="0 0 350 105" preserveAspectRatio="none">
      <defs>
        <g id={id}>
          <path d="M0 0v9" stroke="#546fa8" strokeWidth="2" />
          <rect x="-3.5" y="7" width="7" height="7" rx="2" fill="#364579" />
          <ellipse cy="20" rx="8" ry="11" fill="currentColor" />
          <ellipse cy="20" rx="4.8" ry="7.4" fill="#fff9ed" />
          <ellipse cx="-1.5" cy="18" rx="2" ry="4" fill="white" opacity=".85" />
        </g>
      </defs>
      <path d="M0 -6 Q175 122 350 -6" fill="none" stroke="#b4cbff" strokeWidth="1.6" />
      {lights.map((_, i) => {
        const color = lights[(i + strand * 2) % lights.length];
        const t = (i + 0.5) / lights.length;
        const y = -6 + 256 * t * (1 - t);
        return (
          <use
            key={i}
            href={"#" + id}
            transform={`translate(${350 * t} ${y}) rotate(${(1 - 2 * t) * 24})`}
            className="bulb"
            style={{
              color,
              animationDuration: 3.3 + ((strand + i * 3) % 7) * 0.45 + "s",
              animationDelay: -(i + strand) * 1.3 + "s",
            }}
          />
        );
      })}
    </svg>
  );
}

export const Winter = memo(function Winter({ effects }: { effects: boolean }) {
  const scene = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = scene.current!;
    const root = node.parentElement!;
    const layers = node.querySelectorAll<HTMLElement>(".valley, .present");
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const fine = matchMedia("(pointer:fine) and (min-width:1024px)");
    const device = navigator as Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean };
    };
    let lite =
      (device.deviceMemory ?? 8) <= 4 ||
      navigator.hardwareConcurrency <= 4 ||
      !!device.connection?.saveData;
    let frame = 0,
      move = 0,
      previous = 0,
      slow = 0,
      count = 0;
    function sample(t: number) {
      if (previous && t - previous > 26) slow++;
      previous = t;
      if (++count < 75) frame = requestAnimationFrame(sample);
      else if (slow > 16) {
        lite = true;
        refresh();
      }
    }
    function parallax(e: PointerEvent) {
      if (move || e.pointerType !== "mouse" || root.querySelector(".deck[data-dragging]")) return;
      move = requestAnimationFrame(() => {
        const x = (e.clientX / innerWidth - 0.5) * 12 + "px";
        const y = (e.clientY / innerHeight - 0.5) * 8 + "px";
        layers.forEach((layer) => {
          layer.style.setProperty("--px", x);
          layer.style.setProperty("--py", y);
        });
        move = 0;
      });
    }
    function refresh() {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(move);
      move = 0;
      window.removeEventListener("pointermove", parallax);
      root.toggleAttribute("data-sleep", document.hidden);
      root.toggleAttribute("data-lite", lite);
      if (document.hidden || reduce.matches || !effects || lite) return;
      previous = 0;
      count = 0;
      slow = 0;
      frame = requestAnimationFrame(sample);
      if (fine.matches) window.addEventListener("pointermove", parallax, { passive: true });
    }
    refresh();
    document.addEventListener("visibilitychange", refresh);
    reduce.addEventListener("change", refresh);
    fine.addEventListener("change", refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      reduce.removeEventListener("change", refresh);
      fine.removeEventListener("change", refresh);
      window.removeEventListener("pointermove", parallax);
      cancelAnimationFrame(frame);
      cancelAnimationFrame(move);
    };
  }, [effects]);
  return (
    <div ref={scene} className="winterScene" aria-hidden="true">
      <div className="valley" />
      <div className="bough" />
      <div className="present" />
      <div className="rowan" />
      <div className="garland">
        {Array.from({ length: 6 }, (_, i) => (
          <Garland key={i} strand={i} />
        ))}
      </div>

      <Snow />
    </div>
  );
});

export function Crystals() {
  return (
    <div className="crystals" aria-hidden="true">
      <Flake />
      <Flake />
      <Flake />
      <Flake />
      <i />
      <i />
      <i />
    </div>
  );
}

export function Snow() {
  return (
    <div className="snow" aria-hidden="true">
      {Array.from({ length: 56 }, (_, i) => (
        <i
          key={i}
          style={{
            top: ((i * 61.8) % 100) + "%",
            left: ((i * 37.41) % 100) + "%",
            width: 1.5 + (i % 4) + "px",
            animationDelay: -((i * 7.237) % (12 + (i % 13))) + "s",
            animationDuration: 23 - (i % 4) * 4 + (i % 3) + "s",
          }}
        />
      ))}
    </div>
  );
}
