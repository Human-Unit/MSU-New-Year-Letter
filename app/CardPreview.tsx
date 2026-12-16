import { memo, useLayoutEffect, useEffect, useRef, useState } from "react";
import { type Assets, type Artwork, loadArt } from "../lib/cards/assets";
import { credit, formats, initial, message, type Model } from "../lib/cards/model";
import { renderCard } from "../lib/cards/render";
import { templates } from "../lib/cards/templates";
import { createFile } from "../lib/cards/export";
import { Flake, Icon } from "./icons";

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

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
      loadArt(style, true)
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
  assets,
  report,
  invalid,
  navigate,
}: {
  model: Model;
  art?: Artwork;
  assets?: Assets;
  report: (result: Result) => void;
  invalid?: string;
  navigate?: (direction: number) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const full = useRef<HTMLDialogElement>(null);
  const gesture = useRef<{ id: number; x: number; y: number } | null>(null);
  const suppressClick = useRef(false);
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
  useEffect(() => {
    if (!assets || !art) return;
    let active = true;
    let timer: number;
    let transition: Animation | undefined;
    const frame = requestAnimationFrame(() => {
      const canvas = ref.current!;
      const prev = previous.current;
      const switched = prev && (prev.style !== model.style || prev.format !== model.format);
      const changed = prev && !model.custom && message(prev) !== message(model);
      const animate = (switched || changed) && !reduced();
      try {
        renderCard(canvas, model, assets, art);
        previous.current = model;
        setDrawn(model);
      } catch (error) {
        report({ model, error: error instanceof Error ? error.message : "Проверь длину текста." });
        return;
      }
      if (animate) {
        transition = canvas.animate(
          switched
            ? [
                { opacity: 0.55, transform: "translateY(6px) rotate(-1deg)" },
                { opacity: 1, transform: "none" },
              ]
            : [{ opacity: 0.76 }, { opacity: 1 }],
          { duration: switched ? 200 : 145, easing: "cubic-bezier(.16,1,.3,1)" },
        );
      }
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
        animate ? 200 : 120,
      );
    });
    return () => {
      active = false;
      transition?.cancel();
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [model, assets, art, report]);

  const loading = drawn?.style !== model.style || drawn.format !== model.format;
  return (
    <div className={"stage " + model.format} id="preview" tabIndex={-1}>
      <div className="poster">
        <canvas
          width="1080"
          height={formats[model.format].height}
          ref={ref}
          role="img"
          aria-label="Предпросмотр открытки"
          aria-describedby="description"
          aria-hidden={!!invalid || loading}
        />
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
        {!invalid && drawn === model && (
          <button
            className="expand"
            aria-label="Открыть на весь экран"
            aria-haspopup="dialog"
            onPointerDown={(event) => {
              if (!navigate || !event.isPrimary || event.button !== 0) return;
              suppressClick.current = false;
              gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerUp={(event) => {
              const from = gesture.current;
              if (!navigate || !from || from.id !== event.pointerId) return;
              gesture.current = null;
              const dx = event.clientX - from.x;
              const dy = event.clientY - from.y;
              suppressClick.current = Math.max(Math.abs(dx), Math.abs(dy)) > 15;
              if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.3) {
                navigate(dx < 0 ? 1 : -1);
              }
            }}
            onPointerCancel={() => {
              gesture.current = null;
              suppressClick.current = true;
            }}
            onKeyDown={(event) => {
              if (navigate && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
                event.preventDefault();
                navigate(event.key === "ArrowRight" ? 1 : -1);
              }
            }}
            onClick={(event) => {
              if (navigate && event.detail !== 0 && suppressClick.current) {
                suppressClick.current = false;
                return;
              }
              expand();
            }}
          >
            <span>
              <Icon name="expand" />
            </span>
          </button>
        )}
        {(invalid || loading) && (
          <div className="veil">
            <Flake />
            {invalid || "Готовим открытку…"}
          </div>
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
