"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { useAssets } from "./useAssets";
import { initial, formats, type Format, randomGreeting, type Model } from "../lib/cards/model";
import { greetings } from "../lib/cards/greetings";
import { templates } from "../lib/cards/templates";
import { count } from "../lib/cards/text-layout";
import { CardPreview, Styles, type Result } from "./CardPreview";
import { Actions } from "./Actions";
import { Festoon, Icon } from "./icons";

let modeDraft: Model | undefined;
export default function Page() {
  const [model, setModel] = useState(() => modeDraft ?? initial);
  const { assets, failed, reload, art, previewArt, artFailed, retryArt } = useAssets(model.style, true);
  const [result, report] = useState<Result>();
  const current = result?.model === model ? result : undefined;
  const patch = useCallback(
    (change: Partial<Model>) => setModel((prev) => ({ ...prev, ...change })),
    [],
  );
  const choose = useCallback((style: number) => patch({ style }), [patch]);
  const navigate = useCallback((direction: number) => {
    setModel((prev) => ({ ...prev, style: (prev.style + direction + templates.length) % templates.length }));
  }, []);
  const items = greetings[model.category].items;
  const move = (by: number) => patch({ choice: (model.choice + items.length + by) % items.length });
  const error = failed
    ? "Не удалось загрузить эмблему или шрифт."
    : artFailed
      ? "Не удалось загрузить иллюстрацию."
      : current?.error;

  return (
    <main className="editor">
      <header>
        <div className="brand">
          <span className="logo" role="img" aria-label="Студенческий совет ФМГУ" />
          <div>
            <h1>Новогодние открытки</h1>
            <p>Создай открытку и поздравь близких</p>
          </div>
        </div>
        <Link className="createOwn" href="/studio" prefetch={false} onNavigate={() => {modeDraft=model}}>＋ Создать свою</Link>
        <div className="season">
          <span className="council">Студенческий совет ФМГУ</span>
          <Festoon />
        </div>
      </header>

      <div className="workspace">
        <div className="artboard">
          <div className="formats" role="group" aria-label="Формат открытки">
            {(Object.keys(formats) as Format[]).map((format) => (
              <button
                key={format}
                aria-label={formats[format].name}
                aria-pressed={format === model.format}
                onClick={() => patch({ format })}
                title={"1080 × " + formats[format].height}
              >
                <span style={{ aspectRatio: "1080/" + formats[format].height }} aria-hidden="true" />
                {format === "post" ? "Пост" : format === "square" ? "Квадрат" : "Stories"}{" "}
                <small>{formats[format].ratio}</small>
              </button>
            ))}
          </div>
          <CardPreview
            art={art}
            previewArt={previewArt}
            model={model}
            assets={assets}
            report={report}
            invalid={current?.retry ? undefined : error}
            navigate={navigate}
          />
          <div className="cardNavigation" aria-label="Переключение открыток">
            <button aria-label="Предыдущий стиль" onClick={() => navigate(-1)}>
              <Icon name="left" />
            </button>
            <div className="cardPosition" aria-live="polite" aria-atomic="true">
              <strong>{templates[model.style].name}</strong>
              <small>{model.style + 1} / {templates.length} <span aria-hidden="true">·</span> Листай открытку</small>
            </div>
            <button aria-label="Следующий стиль" onClick={() => navigate(1)}>
              <Icon name="right" />
            </button>
          </div>
        </div>
        <div className="controls">
          <section className="stylePicker">
            <Styles format={model.format} selected={model.style} assets={assets} choose={choose} />
          </section>

          <section className="wishes">
            <div className="wishHead">
              <h2 id="wish">Пожелание</h2>
              <div className="mode" role="group" aria-labelledby="wish">
                <button aria-pressed={!model.custom} onClick={() => patch({ custom: false })}>
                  Готовое
                </button>
                <button aria-pressed={model.custom} onClick={() => patch({ custom: true })}>
                  Свой текст
                </button>
              </div>
            </div>
            {model.custom ? (
              <label className="custom">
                <span className="sr">Твоё пожелание</span>
                <textarea
                  name="wish"
                  placeholder="Напиши своё пожелание…"
                  autoComplete="off"
                  spellCheck={false}
                  value={model.draft}
                  onChange={(e) => patch({ draft: e.target.value })}
                  aria-describedby="length status"
                  aria-invalid={
                    !!error &&
                    !current?.retry &&
                    !failed &&
                    !artFailed &&
                    count(model.recipient) <= 40 &&
                    count(model.sender) <= 40
                  }
                />
                <small id="length">{count(model.draft)} / 220</small>
              </label>
            ) : (
              <div className="catalog">
                <div className="options">
                  <label className="category">
                    <span className="sr">Категория пожеланий</span>
                    <select
                      name="category"
                      value={model.category}
                      onChange={(e) => patch({ category: Number(e.target.value), choice: 0 })}
                    >
                      {greetings.map(({ name }, i) => (
                        <option key={name} value={i}>
                          {name}
                        </option>
                      ))}
                    </select>
                    <Icon name="down" />
                  </label>
                  <button
                    className="shuffle"
                    aria-label="Случайное пожелание"
                    onClick={(e) => {
                      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
                        e.currentTarget
                          .querySelector("svg")
                          ?.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(180deg)" }], {
                            duration: 215,
                            easing: "ease-out",
                          });
                      }
                      patch(randomGreeting(model));
                    }}
                  >
                    <Icon name="shuffle" />
                    Случайное
                  </button>
                </div>
                <div className="wish">
                  <p aria-live="polite" aria-atomic="true">
                    <span key={model.category + "-" + model.choice}>{items[model.choice]}</span>
                  </p>
                  <div className="pager">
                    <button aria-label="Предыдущее пожелание" onClick={() => move(-1)}>
                      <Icon name="left" />
                    </button>
                    <small>
                      {model.choice + 1} / {items.length}
                    </small>
                    <button aria-label="Следующее пожелание" onClick={() => move(1)}>
                      <Icon name="right" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>

          <section className="personal" aria-label="Персонализировать">
            <div className="personalHead"><h2>Личные детали</h2><small>Необязательно</small></div>
            <div id="fields">
              {(["recipient", "sender"] as const).map((key) => {
                const n = count(model[key]);
                return (
                  <div key={key} className="field">
                    <label htmlFor={key}>{key === "recipient" ? "Кому" : "От кого"}</label>
                    <small id={key + "-count"}>{n} / 40</small>
                    <input
                      id={key}
                      name={key}
                      value={model[key]}
                      autoComplete="off"
                      spellCheck={false}
                      placeholder={key === "recipient" ? "Имя получателя" : "Твоя подпись"}
                      aria-invalid={n > 40}
                      aria-describedby={key + "-count" + (n > 40 ? " " + key + "-error" : "")}
                      onChange={(e) => patch({ [key]: e.target.value })}
                    />
                    {n > 40 && <span id={key + "-error"}>Сократи до 40 символов</span>}
                  </div>
                );
              })}
            </div>
            <button
              className="return"
              onClick={() => {
                const stage = document.getElementById("preview");
                stage?.focus({ preventScroll: true });
                stage?.scrollIntoView({
                  block: "center",
                  behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
                    ? "instant"
                    : "smooth",
                });
              }}
            >
              <Icon name="preview" />
              Посмотреть открытку
            </button>
          </section>

          <Actions
            model={model}
            file={current?.file}
            error={error}
            retry={failed ? reload : artFailed ? retryArt : current?.retry ? () => patch({}) : undefined}
            reset={() => {
              setModel({ ...initial });
            }}
          />
        </div>
      </div>
    </main>
  );
}
