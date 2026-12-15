import { memo, useEffect, useRef, useState } from "react";
import type { Assets } from "../lib/cards/assets";
import { credit, formats, initial, message, type Model } from "../lib/cards/model";
import { renderCard } from "../lib/cards/render";
import { templates } from "../lib/cards/templates";
import { createFile } from "../lib/cards/export";
import { Flake, Icon } from "./icons";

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
    strip.current?.querySelectorAll("canvas").forEach((canvas, style) => {
      renderCard(canvas, { ...initial, style, format }, assets);
    });
  }, [assets, format]);
  useEffect(() => {
    const row = strip.current;
    const item = row?.children[selected] as HTMLElement | undefined;
    if (!row || !item) return;
    const left = item.offsetLeft,
      right = left + item.offsetWidth;
    if (left < row.scrollLeft + 4 || right > row.scrollLeft + row.clientWidth - 4) {
      row.scrollTo({
        left: left - (row.clientWidth - item.offsetWidth) / 2,
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
    }
  }, [selected]);
  return (
    <>
      <div className="styleHead">
        <h2 id="styles">Стиль открытки</h2>
        <div className="arrows">
          <small>
            {selected + 1} / {templates.length}
          </small>
          <button
            aria-label="Предыдущий стиль"
            onClick={() => choose((selected + templates.length - 1) % templates.length)}
          >
            <Icon name="left" />
          </button>
          <button aria-label="Следующий стиль" onClick={() => choose((selected + 1) % templates.length)}>
            <Icon name="right" />
          </button>
        </div>
      </div>
      <div role="group" tabIndex={-1} aria-labelledby="styles" className="strip" ref={strip}>
        {templates.map(({ id, name }, i) => (
          <button key={id} aria-label={name} aria-pressed={selected === i} onClick={() => choose(i)}>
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
  assets,
  report,
  invalid,
}: {
  model: Model;
  assets?: Assets;
  report: (result: Result) => void;
  invalid?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const previous = useRef<Model | undefined>(undefined);
  const [drawn, setDrawn] = useState<Model>();
  useEffect(() => {
    if (!assets) return;
    let active = true;
    let timer: number;
    let transition: Animation | undefined;
    const frame = requestAnimationFrame(() => {
      const canvas = ref.current!;
      const prev = previous.current;
      const switched = prev && (prev.style !== model.style || prev.format !== model.format);
      const changed = prev && !model.custom && message(prev) !== message(model);
      const animate = (switched || changed) && !matchMedia("(prefers-reduced-motion: reduce)").matches;
      try {
        renderCard(canvas, model, assets);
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
  }, [model, assets, report]);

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
          aria-hidden={!!invalid || !drawn}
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
        {(invalid || !drawn) && (
          <div className="veil">
            <Flake />
            {invalid || "Готовим открытку…"}
          </div>
        )}
      </div>
    </div>
  );
}
