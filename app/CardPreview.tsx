import { memo, useLayoutEffect, useEffect, useRef, useState } from "react";
import { type Assets, type Artwork, loadArt, cachedArt } from "../lib/cards/assets";
import { credit, formats, initial, message, type Model } from "../lib/cards/model";
import { renderCard } from "../lib/cards/render";
import { templates } from "../lib/cards/templates";
import { createFile } from "../lib/cards/export";
import { Flake, Icon } from "./icons";

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const wrap = (index: number) => (index + templates.length) % templates.length;
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));

// At rest, the neighbouring sheets peek from behind the active card.
function sidePose(side: number, lift = 0) {
  const remaining = 1 - clamp(lift, 0, 1);
  return `translate3d(${side * 15 * remaining}%, ${3.5 * remaining}%, 0) rotate(${side * 6 * remaining}deg) scale(${1 - 0.09 * remaining})`;
}
function activePose(dx: number, width: number) {
  return `translate3d(${dx}px, ${Math.abs(dx) * 0.035}px, 0) rotate(${clamp(dx / width * 19, -16, 16)}deg)`;
}
const spring = { duration: 300, easing: "cubic-bezier(.18,.85,.32,1.05)" };
type Gesture = {
  id: number; x: number; y: number; width: number;
  lastX: number; lastTime: number; velocity: number; maxTravel: number; axis?: "x" | "y";
};

function reveal(row: HTMLElement, index: number, instant = false) {
  const item = row.children[index] as HTMLElement | undefined;
  if (!item) return;
  const start = item.offsetLeft - 7;
  const end = item.offsetLeft + item.offsetWidth + 7 - row.clientWidth;
  if (start < row.scrollLeft - 1 || end > row.scrollLeft + 1)
    row.scrollTo({
      left: start < row.scrollLeft ? start : end,
      behavior: instant || reduced() ? "instant" : "smooth",
    });
}

export const Styles = memo(function Styles({
  selected,
  format,
  assets,
  choose,
}: {
  selected: number;
  format: Model["format"];
  assets?: Assets;
  choose: (index: number) => void;
}) {
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!assets) return;
    let active = true;
    const row = strip.current!;
    const thumbnails = row.querySelectorAll("canvas");
    const paint = (canvas: HTMLCanvasElement, style: number) => {
      const model = { ...initial, style, format };
      loadArt(style, true, "low")
        .catch(() => loadArt(style))
        .then((art) => {
          if (!active) return;
          renderCard(canvas, model, assets, art);
          canvas.style.visibility = "visible";
        })
        .catch(() => {
          if (active) canvas.style.visibility = "hidden";
        });
    };
    // Decode a couple of slots ahead while the visitor browses the strip.
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          observer.unobserve(entry.target);
          const canvas = entry.target as HTMLCanvasElement;
          paint(canvas, Array.from(thumbnails).indexOf(canvas));
        }
      },
      { root: row, rootMargin: "0px 260px" },
    );
    thumbnails.forEach((canvas) => observer.observe(canvas));
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [assets, format]);
  useLayoutEffect(() => {
    const row = strip.current!;
    const observer = new ResizeObserver(() => {
      const focused = Array.from(row.children).indexOf(document.activeElement!);
      const chosen = Array.from(row.children).findIndex(
        (el) => el.getAttribute("aria-pressed") === "true",
      );
      reveal(row, focused < 0 ? chosen : focused, true);
    });
    observer.observe(row);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    reveal(strip.current!, selected);
  }, [selected, format]);
  return (
    <>
      <div className="styleHead">
        <h2 id="styles">Стиль открытки</h2>
        <small className="styleHint">{templates.length} вариантов</small>
      </div>
      <div role="group" tabIndex={-1} aria-labelledby="styles" className="strip" ref={strip}>
        {templates.map(({ id, name }, i) => (
          <button
            key={id}
            aria-label={name}
            aria-pressed={selected === i}
            onFocus={(e) => {
              if (e.currentTarget.matches(":focus-visible")) reveal(strip.current!, i, true);
            }}
            onClick={() => choose(i)}
          >
            <span className="thumb">
              <canvas aria-hidden="true" width="324" height={formats[format].height * 0.3} />
              {selected === i && (
                <span className="check">
                  <Icon name="check" />
                </span>
              )}
            </span>
            {id === "festive" ? "Праздничный" : name}
          </button>
        ))}
      </div>
    </>
  );
});

export type Result = { model: Model; file?: File; error?: string; retry?: boolean };

export function CardPreview({
  model,
  art,
  previewArt,
  assets,
  report,
  invalid,
  navigate,
}: {
  model: Model;
  art?: Artwork;
  previewArt?: Artwork;
  assets?: Assets;
  report: (result: Result) => void;
  invalid?: string;
  navigate?: (direction: number) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const full = useRef<HTMLDialogElement>(null);
  const outgoing = useRef<HTMLCanvasElement>(null);
  const left = useRef<HTMLCanvasElement>(null);
  const right = useRef<HTMLCanvasElement>(null);
  const motion = useRef<Animation[]>([]);
  const gesture = useRef<Gesture | null>(null);
  const suppressClick = useRef(false);
  const placeholder = useRef<HTMLDivElement>(null);
  const poster = useRef<HTMLDivElement>(null);

  function stopMotion() {
    motion.current.forEach((animation) => animation.cancel());
    motion.current = [];
    if (outgoing.current) outgoing.current.hidden = true;
    poster.current?.removeAttribute("data-outgoing-side");
  }

  function resetPose(animate: boolean) {
    const layers = [ref.current, left.current, right.current, placeholder.current];
    const starts = layers.map((layer) => layer?.style.transform || "");
    const filters = layers.map((layer) => layer?.style.filter || "");
    stopMotion();
    layers.forEach((layer, i) => {
      if (!layer) return;
      layer.style.transform = "";
      layer.style.filter = "";
      const target = i === 0 || i === 3 ? "none" : sidePose(i === 1 ? -1 : 1);
      const filter = i === 0 || i === 3 ? "none" : "blur(.8px)";
      if (animate && starts[i] && !reduced()) {
        motion.current.push(layer.animate(
          [{ transform: starts[i], filter: filters[i] || filter }, { transform: target, filter }],
          { duration: 340, easing: "cubic-bezier(.18,.86,.34,1.12)" },
        ));
      }
    });
  }

  function moveStack(dx: number, width: number) {
    if (reduced()) return;
    const offset = clamp(dx, -width * 0.95, width * 0.95);
    const lift = clamp(Math.abs(offset) / (width * 0.62), 0, 1);
    if (ref.current) ref.current.style.transform = activePose(offset, width);
    if (placeholder.current) placeholder.current.style.transform = activePose(offset, width);
    for (const [layer, side] of [[left.current, -1], [right.current, 1]] as const) {
      if (!layer) continue;
      const progress = offset * side < 0 ? lift : 0;
      layer.style.transform = sidePose(side, progress);
      layer.style.filter = `blur(${0.8 * (1 - progress)}px)`;
    }
  }
  function expand() {
    const dialog = full.current!,
      src = ref.current!;
    const enlarged = dialog.querySelector("canvas")!;
    enlarged.width = src.width;
    enlarged.height = src.height;
    enlarged.getContext("2d")!.drawImage(src, 0, 0);
    dialog.showModal();
  }
  const previous = useRef<Model | undefined>(undefined);
  const [drawn, setDrawn] = useState<Model>();
  const [fullDrawn, setFullDrawn] = useState<Model>();
  const displayArt = art ?? previewArt;

  // Keep two actual personalised neighbouring previews ready. Use a half-size
  // canvas and existing decoded full artwork, or the lightweight thumbnail art.
  useLayoutEffect(() => {
    if (!navigate || !assets) return;
    let active = true;
    const frameIds: number[] = [];
    const prepare = (canvas: HTMLCanvasElement | null, direction: number) => {
      if (!canvas) return;
      const style = wrap(model.style + direction);
      const next = { ...model, style };
      if (canvas.dataset.style !== String(style)) canvas.hidden = true;
      const paint = (images: Artwork) => {
        if (!active) return;
        try {
          canvas.width = 540;
          canvas.height = formats[next.format].height / 2;
          renderCard(canvas, next, assets, images);
          canvas.dataset.style = String(style);
          canvas.hidden = false;
        } catch {
          canvas.hidden = true;
        }
      };
      const cached = cachedArt(style) ?? cachedArt(style, true);
      if (cached) paint(cached);
      else {
        loadArt(style, true, "low").then((images) => {
          if (active) frameIds.push(requestAnimationFrame(() => paint(cachedArt(style) ?? images)));
        }).catch(() => {
          // An optional side layer must never block the active card or export.
        });
      }
    };
    prepare(left.current, -1);
    prepare(right.current, 1);
    return () => {
      active = false;
      frameIds.forEach(cancelAnimationFrame);
    };
  }, [navigate, model, assets]);

  useEffect(() => {
    if (!assets || !displayArt) return;
    let active = true;
    let timer: number;
    let transition: Animation | undefined;
    let exitTransition: Animation | undefined;
    const frame = requestAnimationFrame(() => {
      const canvas = ref.current!;
      const prev = previous.current;
      const switched = prev && (prev.style !== model.style || prev.format !== model.format);
      const sliding = !!(navigate && prev && prev.style !== model.style && prev.format === model.format && !gesture.current);
      const forward = prev ? (model.style - prev.style + templates.length) % templates.length : 0;
      const direction = forward <= templates.length / 2 ? 1 : -1;
      const changed = prev && !model.custom && message(prev) !== message(model);
      const animate = (switched || changed) && !reduced() && !gesture.current;
      const old = outgoing.current;
      const incoming = direction > 0 ? right.current : left.current;
      const oldStart = canvas.style.transform || "none";
      const incomingStart = incoming?.dataset.style === String(model.style) && !incoming.hidden
        ? incoming.style.transform || sidePose(direction)
        : sidePose(direction);
      const incomingBlur = incoming?.style.filter || "blur(.8px)";
      motion.current.forEach((animation) => animation.cancel());
      motion.current = [];
      if (!gesture.current) canvas.style.transform = "";
      if (placeholder.current && !gesture.current) placeholder.current.style.transform = "";
      for (const layer of [left.current, right.current]) {
        if (layer && !gesture.current) {
          layer.style.transform = "";
          layer.style.filter = "";
        }
      }
      poster.current?.removeAttribute("data-outgoing-side");
      if (old) old.hidden = true;
      if (sliding && animate && old) {
        old.width = 540;
        old.height = formats[model.format].height / 2;
        old.getContext("2d")?.drawImage(canvas, 0, 0, old.width, old.height);
      }
      try {
        renderCard(canvas, model, assets, displayArt);
        previous.current = model;
        setDrawn(model);
        if (art) setFullDrawn(model);
      } catch (error) {
        report({ model, error: error instanceof Error ? error.message : "Проверь длину текста." });
        return;
      }
      if (sliding && animate && old) {
        old.hidden = false;
        const adjacent = prev && wrap(prev.style + direction) === model.style;
        if (adjacent) poster.current?.setAttribute("data-outgoing-side", direction > 0 ? "left" : "right");
        exitTransition = old.animate(
          [
            { transform: oldStart, opacity: 1 },
            { transform: `translate3d(${-direction * 108}%, 8%, 0) rotate(${-direction * 18}deg)`, opacity: 0 },
          ],
          { duration: 280, easing: "cubic-bezier(.2,.68,.3,1)" },
        );
        exitTransition.onfinish = () => {
          old.hidden = true;
          poster.current?.removeAttribute("data-outgoing-side");
        };
        transition = canvas.animate(
          [{ transform: incomingStart, filter: incomingBlur }, { transform: "none", filter: "blur(0px)" }],
          spring,
        );
        motion.current = [exitTransition, transition];
      } else if (animate) {
        transition = canvas.animate(
          switched
            ? [
                { opacity: 0.55, transform: "translateY(6px) rotate(-1deg)" },
                { opacity: 1, transform: "none" },
              ]
            : [{ opacity: 0.76 }, { opacity: 1 }],
          { duration: switched ? 200 : 145, easing: "cubic-bezier(.16,1,.3,1)" },
        );
        motion.current = [transition];
      }
      // A lightweight preview is never allowed to become an exported file.
      if (!art) return;
      timer = window.setTimeout(
        () => {
          createFile(canvas)
            .then((file) => {
              if (active) report({ model, file });
            })
            .catch(() => {
              if (active) report({ model, error: "Не удалось подготовить PNG.", retry: true });
            });
        },
        45,
      );
    });
    return () => {
      active = false;
      transition?.cancel();
      exitTransition?.cancel();
      if (outgoing.current) outgoing.current.hidden = true;
      poster.current?.removeAttribute("data-outgoing-side");
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [model, assets, art, displayArt, report, navigate]);

  const loading = drawn?.style !== model.style || drawn.format !== model.format;
  const readyForFullscreen = fullDrawn === model && drawn === model && !invalid;
  return (
    <div className={"stage " + model.format} id="preview" tabIndex={-1}>
      <div ref={poster} className={navigate ? "poster cardStack" : "poster"}>
        <canvas
          className="activeCard"
          width="1080"
          height={formats[model.format].height}
          ref={ref}
          role="img"
          aria-label="Предпросмотр открытки"
          aria-describedby="description"
          aria-hidden={!!invalid || loading}
        />
        {navigate && (
          <>
            <canvas ref={left} className="stackNeighbour stackLeft" aria-hidden="true" hidden width="0" height="0" />
            <canvas ref={right} className="stackNeighbour stackRight" aria-hidden="true" hidden width="0" height="0" />
            <canvas ref={outgoing} className="outgoingCard" aria-hidden="true" hidden width="0" height="0" />
          </>
        )}
        <span className="sr" id="description">
          {drawn &&
            !invalid &&
            [
              templates[drawn.style].name,
              "С Новым годом! 2027",
              drawn.recipient,
              message(drawn),
              drawn.sender,
              credit(drawn),
            ]
              .filter(Boolean)
              .join(". ")}
        </span>
        {(navigate || readyForFullscreen) && (
          <button
            className="expand"
            aria-label={readyForFullscreen ? "Открыть на весь экран" : "Листать открытки"}
            aria-haspopup={readyForFullscreen ? "dialog" : undefined}
            onPointerDown={(event) => {
              if (!navigate || !event.isPrimary || event.button !== 0) return;
              if (gesture.current) {
                suppressClick.current = true;
                return;
              }
              suppressClick.current = false;
              resetPose(false);
              gesture.current = {
                id: event.pointerId, x: event.clientX, y: event.clientY,
                width: event.currentTarget.clientWidth,
                lastX: event.clientX, lastTime: event.timeStamp, velocity: 0, maxTravel: 0,
              };
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              const from = gesture.current;
              if (!from || from.id !== event.pointerId) return;
              const dx = event.clientX - from.x;
              const dy = event.clientY - from.y;
              from.maxTravel = Math.max(from.maxTravel, Math.abs(dx), Math.abs(dy));
              if (!from.axis && from.maxTravel > 8) {
                from.axis = Math.abs(dx) > Math.abs(dy) * 1.15 ? "x" : "y";
              }
              if (from.axis !== "x") return;
              const elapsed = event.timeStamp - from.lastTime;
              if (elapsed > 0) from.velocity = (event.clientX - from.lastX) / elapsed;
              from.lastX = event.clientX;
              from.lastTime = event.timeStamp;
              moveStack(dx, from.width);
            }}
            onPointerUp={(event) => {
              const from = gesture.current;
              if (!navigate || !from || from.id !== event.pointerId) return;
              gesture.current = null;
              const dx = event.clientX - from.x;
              const dy = event.clientY - from.y;
              suppressClick.current = Math.max(from.maxTravel, Math.abs(dx), Math.abs(dy)) > 8;
              const velocity = event.timeStamp - from.lastTime < 100 ? from.velocity : 0;
              const horizontal = from.axis !== "y" && Math.abs(dx) > Math.abs(dy) * 1.2;
              const committed = Math.abs(dx) >= Math.min(62, from.width * 0.22) ||
                (Math.abs(dx) >= 22 && Math.abs(velocity) > 0.45 && Math.sign(velocity) === Math.sign(dx));
              if (horizontal && committed) {
                suppressClick.current = true;
                const direction = dx < 0 ? 1 : -1;
                // Navigation is independent of the renderer. The next style may
                // show a placeholder, and further gestures remain available.
                resetPose(false);
                navigate(direction);
              } else resetPose(true);
            }}
            onPointerCancel={(event) => {
              if (gesture.current?.id !== event.pointerId) return;
              gesture.current = null;
              suppressClick.current = true;
              resetPose(true);
            }}
            onLostPointerCapture={(event) => {
              if (gesture.current?.id !== event.pointerId) return;
              gesture.current = null;
              suppressClick.current = true;
              resetPose(true);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") suppressClick.current = false;
              if (navigate && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
                event.preventDefault();
                navigate(event.key === "ArrowRight" ? 1 : -1);
              }
            }}
            onClick={() => {
              if (navigate && suppressClick.current) {
                suppressClick.current = false;
                return;
              }
              if (readyForFullscreen) expand();
            }}
          >
            {readyForFullscreen && <span><Icon name="expand" /></span>}
          </button>
        )}
        {(invalid || loading) && (
          <div ref={placeholder} className="veil assemblingCard" aria-live="polite">
            <Flake />
            <strong>{invalid || "Ваша открытка собирается…"}</strong>
            {!invalid && navigate && <small>Можно листать дальше</small>}
          </div>
        )}
        {!invalid && !loading && !readyForFullscreen && navigate && (
          <span className="cardPending">Готовим полное качество…</span>
        )}
      </div>
      <dialog
        ref={full}
        className="full"
        aria-label="Открытка на весь экран"
        onClick={(e) => {
          if (e.target === full.current) full.current.close();
        }}
        onClose={() => {
          const copy = full.current?.querySelector("canvas");
          if (copy) copy.width = 0;
        }}
      >
        <button aria-label="Закрыть" onClick={() => full.current?.close()}>
          <Icon name="close" />
        </button>
        <canvas role="img" aria-label="Открытка" aria-describedby="description" />
      </dialog>
    </div>
  );
}
