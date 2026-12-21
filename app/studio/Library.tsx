import { art, marks, backgrounds, type Item, type Kind } from "../../lib/studio/model";
import { greetings } from "../../lib/cards/greetings";
import { Icon } from "../icons";
import { useState } from "react";
const symbols = {
  snow: "❄",
  star: "✦",
  crescent: "☾",
  confetti: "⁕",
  rect: "▬",
  circle: "●",
  line: "━",
  slope: "◢",
};
const groups = ["Иллюстрации", "Декор", "Текст", "Фигуры", "Фото", "Фоны"];
const glyphs = ["gallery", "signature", "type", "format", "Instagram", "preview"] as const;
const names = [
  "Синий",
  "Васильковый",
  "Красный",
  "Чёрный",
  "Белый",
  "Серый",
  "Лёд",
  "Ночь",
  "Бумага",
  "Лунный свет",
  "На мосту",
  "Город",
];
const thumb = (k: string) => "url(/assets/small/" + k + ".webp) center / contain no-repeat";
export function Library({
  bg,
  apply,
  add,
  upload,
  active,
  set,
  close,
}: {
  bg: string;
  apply: (bg: string) => void;
  add: (k: Kind, v?: Partial<Item>) => void;
  upload: (file: File) => void;
  active: number;
  set: (i: number) => void;
  close: () => void;
}) {
  const [category, pick] = useState(4);
  const elements = (
    Object.keys({ ...art, ...marks }) as (keyof typeof art | keyof typeof marks)[]
  ).filter((k) =>
    active === 0
      ? !Object.hasOwn(marks, k) && !["paper", "ribbon", "rip", "folds", "silver"].includes(k)
      : active === 1
        ? ["snow", "star", "crescent", "confetti", "ribbon", "rip", "folds", "silver"].includes(k)
        : ["rect", "circle", "line", "slope"].includes(k),
  );
  return (
    <>
      <nav className="libraryNav" aria-label="Элементы">
        {groups.map((g, i) => (
          <button key={g} aria-label={g} aria-pressed={active === i} onClick={() => set(i)}>
            <Icon name={glyphs[i]} />
            {g}
          </button>
        ))}
      </nav>
      <section className="catalog tray">
        <div className="trayTitle">
          <h2>{groups[active]}</h2>
          <button onClick={close} aria-label="Закрыть каталог">
            <Icon name="close" />
          </button>
        </div>
        <div className="catalogBody" key={active}>
          {active === 5 ? (
            <div className="samples">
              {backgrounds.map((k, i) => (
                <button
                  key={k}
                  aria-pressed={bg === k}
                  aria-label={names[i]}
                  title={names[i]}
                  style={{
                    background:
                      k === "ice"
                        ? "linear-gradient(140deg,white,#aecbff)"
                        : k === "night"
                          ? "linear-gradient(145deg,#3a53d1,#081454)"
                          : k.startsWith("#")
                            ? k
                            : thumb(k).replace("contain", "cover"),
                  }}
                  onClick={() => apply(k)}
                />
              ))}
            </div>
          ) : active === 4 ? (
            <>
              <label className="importPhoto">
                ＋ Выбрать фото
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) upload(file);
                    e.target.value = "";
                  }}
                />
              </label>
              <p>
                JPEG, PNG или WebP до 20 МБ. Фото останется в черновике на устройстве. Готовую
                открытку можно отправить как PNG.
              </p>
            </>
          ) : active === 2 ? (
            <div className="words">
              <button onClick={() => add("text", { t: "Ваш текст", size: 54, weight: 500, line: 1.25, align: "left" })}>
                ＋ Свой текст
              </button>
              <button onClick={() => add("text", { t: "С Новым годом!", size: 122 })}>
                С Новым годом!
              </button>
              <button onClick={() => add("text", { t: "2027", size: 270 })}>2027</button>
              <select
                aria-label="Категория поздравлений"
                value={category}
                onChange={(e) => pick(+e.target.value)}
              >
                {greetings.map((g, i) => (
                  <option key={i} value={i}>
                    {g.name}
                  </option>
                ))}
              </select>
              {greetings[category].items.map((t) => (
                <button key={t} onClick={() => add("text", { t, size: 50, weight: 500 })}>
                  {t}
                </button>
              ))}
            </div>
          ) : (
            <div className="tiles">
              {elements.map((k) => (
                <button
                  key={k}
                  title={{ ...art, ...marks }[k]}
                  aria-label={{ ...art, ...marks }[k]}
                  onClick={() => add(k)}
                >
                  {k in symbols ? (
                    symbols[k as keyof typeof symbols]
                  ) : (
                    <span style={{ background: thumb(k) }} />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
