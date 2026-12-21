import { memo, useLayoutEffect, useEffect, useRef, useState } from "react";
import { type Assets, type Artwork, loadArt, cachedArt } from "../lib/cards/assets";
import { blankWish, credit, formats, initial, message, suggestedGreeting, type Model } from "../lib/cards/model";
import { renderCard } from "../lib/cards/render";
import { templates } from "../lib/cards/templates";
import { createFile } from "../lib/cards/export";
import { createPngQueue } from "../lib/cards/png-queue";
import { Flake, Icon } from "./icons";
import { Snow } from "./Winter";
import "./card-glass.css";

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function reveal(row: HTMLElement, index: number, instant = false) {
  const item = row.children[index] as HTMLElement;
  const start = item.offsetLeft - 7;
  const end = item.offsetLeft + item.offsetWidth + 7 - row.clientWidth;
  if (start < row.scrollLeft - 1 || end > row.scrollLeft + 1)
    row.scrollTo({
      left: start < row.scrollLeft ? start : end,
      behavior: instant || reduced() ? "instant" : "smooth",
    });
}

// The picker and the two cards behind the poster use identical, non-personal art.
// Reuse mounted canvases without retaining any extra pixel buffers after unmount.
const tiles = new WeakMap<Artwork, Partial<Record<Model["format"], WeakRef<HTMLCanvasElement>>>>();
function drawTile(canvas: HTMLCanvasElement, style: number, format: Model["format"], assets: Assets, art: Artwork) {
  const variants = tiles.get(art) ?? {};
  const source = variants[format]?.deref();
  if (source && source.width === canvas.width && source.height === canvas.height) {
    if (source !== canvas) canvas.getContext("2d", { alpha: false })!.drawImage(source, 0, 0);
  } else {
    renderCard(canvas, { ...initial, style, format, ...suggestedGreeting(style) }, assets, art);
  }
  variants[format] = new WeakRef(canvas);
  tiles.set(art, variants);
}

export const Styles = memo(function Styles({
  selected,
  format,
  assets,
  choose,
  desktop,
}: {
  desktop: boolean;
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
    const queue: (() => void)[] = [];
    let frame = 0;
    function flush() {
      frame = 0;
      // Avoid rendering gallery tiles on the same frames as a live gesture.
      if (!row.closest(".studio")?.querySelector(".deck[data-dragging]")) queue.shift()?.();
      if (active && queue.length) frame = requestAnimationFrame(flush);
    }
    const paint = (canvas: HTMLCanvasElement, style: number) => {
      loadArt(style, true, "low")
        .catch(() => loadArt(style, false, "low"))
        .then((art) => {
          if (!active) return;
          queue.push(() => {
            try {
              drawTile(canvas, style, format, assets, art);
              canvas.style.visibility = "visible";
            } catch { canvas.style.visibility = "hidden"; }
          });
          if (!frame) frame = requestAnimationFrame(flush);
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
      { root: desktop ? row.closest("#panel") : row, rootMargin: desktop ? "120px 0px" : "0px 96px" },
    );
    thumbnails.forEach((canvas) => observer.observe(canvas));
    return () => {
      active = false;
      observer.disconnect();
      cancelAnimationFrame(frame);
      queue.length = 0;
    };
  }, [assets, format, desktop]);
  useLayoutEffect(() => {
    const row = strip.current!;
    if (desktop) return;
    const observer = new ResizeObserver(() => {
      const focused = Array.from(row.children).indexOf(document.activeElement!);
      const chosen = Array.from(row.children).findIndex(
        (el) => el.getAttribute("aria-pressed") === "true",
      );
      reveal(row, focused < 0 ? chosen : focused, true);
    });
    observer.observe(row);
    return () => observer.disconnect();
  }, [desktop]);
  useLayoutEffect(() => {
    if (!desktop) reveal(strip.current!, selected, true);
  }, [selected, format, desktop]);
  return (
    <>
      <div className="styleHead">
        <h2 id="styles">Стиль открытки</h2>
        <small>{templates.length} стилей</small>
      </div>
      <div role="group" tabIndex={-1} aria-labelledby="styles" className="strip" ref={strip}>
        {templates.map(({ id, name }, i) => (
          <button
            key={id}
            aria-label={name}
            aria-pressed={selected === i}
            onFocus={(e) => {
              if (!e.currentTarget.matches(":focus-visible")) return;
              if (desktop)
                e.currentTarget.scrollIntoView({ block: "nearest", behavior: "instant" });
              else reveal(strip.current!, i, true);
            }}
            onClick={() => choose(i)}
          >
            <span className="thumb">
              <canvas key={format} aria-hidden="true" width="324" height={formats[format].height * 0.3} />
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

export const StackLayer = memo(function StackLayer({
  style,
  format,
  assets,
}: {
  style: number;
  format: Model["format"];
  assets?: Assets;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!assets) return;
    let active = true;
    (cachedArt(style, true) ? Promise.resolve(cachedArt(style, true)!) : loadArt(style, true, "low"))
      .then((parts) => {
        if (active && ref.current)
          drawTile(ref.current, style, format, assets, parts);
      })
      .catch(() => {}); // A missing decorative thumbnail leaves a blank sheet.
    return () => {
      active = false;
    };
  }, [style, format, assets]);
  return <canvas ref={ref} width={324} height={formats[format].height * 0.3} aria-hidden="true" />;
});

export type Result = { model: Model; file?: File; error?: string; retry?: boolean };

export const CardPreview = memo(function CardPreview({
  model,
  art,
  previewArt,
  assets,
  report,
  invalid,
  stack,
  children,
}: {
  children?: React.ReactNode;
  model: Model;
  art?: Artwork;
  previewArt?: Artwork;
  assets?: Assets;
  report: (result: Result) => void;
  invalid?: string;
  stack?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const full = useRef<HTMLDialogElement>(null);
  const [enlargedView, setEnlargedView] = useState(false);
  function syncFullscreen() {
    const src = ref.current!;
    const enlarged = full.current!.querySelector("canvas")!;
    if (enlarged.width !== src.width) enlarged.width = src.width;
    if (enlarged.height !== src.height) enlarged.height = src.height;
    enlarged.getContext("2d")!.drawImage(src, 0, 0);
    return enlarged;
  }
  function expand() {
    syncFullscreen();
    full.current!.showModal();
    setEnlargedView(true);
  }
  const previous = useRef<Model | undefined>(undefined);
  const [preparePng] = useState(createPngQueue);
  // A quality upgrade is not a new navigation transition.
  const motion = useRef<Animation[]>([]);
  useEffect(() => () => motion.current.forEach((animation) => animation.cancel()), []);
  const [drawn, setDrawn] = useState<Model>();
  const [fullDrawn, setFullDrawn] = useState<Model>();
  const displayArt = art ?? previewArt;
  useEffect(() => {
    if (!assets || !displayArt) return;
    let active = true;
    let cancelExport: (() => void) | undefined;
    const frame = requestAnimationFrame(() => {
      const canvas = ref.current!;
      const prev = previous.current;
      const switched = prev && (prev.style !== model.style || prev.format !== model.format);
      const changed = prev && !model.custom && message(prev) !== message(model);
      const dragging = !!canvas.closest(".deck[data-dragging]");
      const deck = canvas.closest<HTMLElement>(".deck");
      const swipe = deck?.dataset.swipeStyle === String(model.style) && !!switched;
      if (switched && deck) delete deck.dataset.swipeStyle;
      const animate = (switched || changed) && !reduced() && !dragging && !canvas.closest("[data-still]");
      if (switched || changed || dragging || reduced()) {
        motion.current.forEach((animation) => animation.cancel());
        motion.current = [];
      }
      function play(element: Element, frames: Keyframe[], duration: number, easing: string) {
        const animation = element.animate(frames, { duration, easing });
        motion.current.push(animation);
        animation.onfinish = animation.oncancel = () => {
          motion.current = motion.current.filter((item) => item !== animation);
        };
      }
      try {
        renderCard(canvas, model, assets, displayArt, stack);
        previous.current = model;
        setDrawn(model);
        if (art) setFullDrawn(model);
      } catch (error) {
        report({ model, error: error instanceof Error ? error.message : "Проверь длину текста." });
        return;
      }
      const enlarged = full.current?.open;
      if (enlarged) syncFullscreen();
      if (animate) {
        const delta = (model.style - prev.style + templates.length) % templates.length;
        const direction = delta > templates.length / 2 ? -1 : 1;
        if (delta && !enlarged) {
          const gleam = canvas.parentElement?.querySelector(".iceFlash");
          if (gleam && !canvas.closest("[data-still],[data-lite]"))
            play(gleam,
              [
                { transform: "translateX(-110%)", opacity: 0 },
                { opacity: 0.75, offset: 0.42 },
                { transform: "translateX(110%)", opacity: 0 },
              ],
              370, "ease-out",
            );
          canvas
            .closest(".stage")
            ?.querySelectorAll(".behind")
            .forEach((layer) => {
              if (!swipe) play(layer, [{ translate: direction * 5 + "% 0" }, { translate: "0 0" }],
                220, "cubic-bezier(.16,1,.3,1)");
            });
        }
        if (stack && switched && !enlarged && !swipe) {
          const poster = canvas.parentElement!;
          play(poster,
            [
              { transform: delta
                ? `translateX(${direction * 12}%) rotate(${direction * 8}deg) scale(.97)`
                : "scale(.97)" },
              { transform: "none" },
            ],
            240, "cubic-bezier(.16,1,.3,1)",
          );
        }
        const surface = enlarged ? full.current!.querySelector(".fullCard")! : canvas;
        play(surface,
          switched && (!stack || enlarged) && !swipe
            ? [
                {
                  opacity: 0.7,
                  transform: delta
                    ? `translateX(${direction * 12}%) rotate(${direction * 4}deg) scale(.96)`
                    : "scale(.96)",
                },
                { opacity: 1, transform: "none" },
              ]
            : [{ opacity: switched ? 0.94 : 0.86 }, { opacity: 1 }],
          switched ? 220 : 145, "cubic-bezier(.16,1,.3,1)",
        );
      }
      // Only the full-resolution artwork can become an exported PNG.
      if (!art || blankWish(model)) return;
      const editing = prev && !switched && (model.draft !== prev.draft || model.sender !== prev.sender ||
        model.recipient !== prev.recipient || model.textScale !== prev.textScale);
      // Let rapid carousel changes settle before encoding a discarded full-size PNG.
      cancelExport = preparePng(async () => {
        try {
          const file = await createFile(canvas);
          if (active) report({ model, file });
        } catch {
          if (active) report({ model, error: "Не удалось подготовить PNG.", retry: true });
        }
      }, editing || (stack && switched));
    });
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      cancelExport?.();
    };
  }, [model, assets, art, displayArt, report, stack, preparePng]);

  const loading = drawn?.style !== model.style || drawn.format !== model.format;
  return (
    <div className={"stage " + model.format} id="preview" tabIndex={-1}
      data-arrived={!stack && !loading && !invalid ? "" : undefined}>
      {stack &&
        [-1, 1].map((by) => {
          const style = (model.style + templates.length + by) % templates.length;
          return (
            <div key={by} className={by < 0 ? "behind prior" : "behind next"}>
              <StackLayer key={style + model.format} style={style} format={model.format} assets={assets} />
            </div>
          );
        })}
      <div className="poster">
        {children}
        <canvas
          width="1080"
          height={formats[model.format].height}
          ref={ref}
          role="img"
          aria-label="Предпросмотр открытки"
          aria-describedby="description"
          aria-hidden={!!invalid || loading}
        />
        <span className="iceMask" aria-hidden="true">
          <span className="iceFlash" />
        </span>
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
        {(enlargedView || (!invalid && drawn === model && fullDrawn === model)) && (
          <button
            className="expand"
            aria-label="Открыть на весь экран"
            aria-haspopup="dialog"
            onClick={expand}
          >
            <span>
              <Icon name="expand" />
            </span>
          </button>
        )}
        {(invalid || loading) && (
          <div className="veil" aria-live={invalid ? undefined : "polite"} aria-hidden={!!invalid}>
            <Flake />
            {invalid || "Ваша открытка собирается…"}
            {stack && !invalid && model === initial && <span className="firstCard" aria-hidden="true" />}
          </div>
        )}
      </div>
      {!stack && !loading && !invalid && (
        <div className="arrivalSnow" aria-hidden="true">
          {Array.from({ length: 12 }, (_, i) => (
            <i key={i} style={{ left: (15 + (i * 29) % 70) + "%", top: (18 + (i * 17) % 65) + "%",
              animationDelay: (i % 4) * 60 + "ms" }}>✦</i>
          ))}
        </div>
      )}
      <dialog
        ref={full}
        className="full"
        aria-label="Открытка на весь экран"
        onClick={(e) => {
          if (e.target === full.current) full.current.close();
        }}
        onClose={() => {
          setEnlargedView(false);
          const copy = full.current?.querySelector("canvas");
          if (copy) copy.width = 0;
        }}
      >
        {enlargedView && <Snow />}
        <button aria-label="Закрыть" onClick={() => full.current?.close()}>
          <Icon name="close" />
        </button>
        <div className="fullCard">
          <canvas role="img" aria-label="Открытка" aria-describedby="description" />
          <span className="iceMask" aria-hidden="true">
            {enlargedView && !loading && !invalid && (
              <span key={drawn?.style} className="iceFlash" />
            )}
          </span>
          {enlargedView && (invalid || loading) && (
            <div className="veil" role="status">
              <Flake />
              {invalid || "Ваша открытка собирается…"}
            {stack && !invalid && model === initial && <span className="firstCard" aria-hidden="true" />}
            </div>
          )}
        </div>
      </dialog>
    </div>
  );
});
