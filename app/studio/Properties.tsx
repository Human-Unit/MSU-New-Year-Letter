import { marks, colors, type Item } from "../../lib/studio/model";

export function Properties({
  item: o,
  update,
}: {
  item: Item;
  update: (v: Partial<Item>, field?: string) => void;
}) {
  const slider = (
    name: string,
    key: keyof Item,
    min: number,
    max: number,
    step: number,
    base: number,
  ) => {
    const value = Number(o[key] ?? base);
    return (
      <label>
        {name}
        <output>{+value.toFixed(2)}</output>
        <input
          type="range"
          aria-label={name}
          value={value}
          min={min}
          max={max}
          step={step}
          onChange={(e) => update({ [key]: +e.target.value }, key)}
        />
      </label>
    );
  };
  return (
    <div className="props">
      {o.k === "text" && (
        <>
          <textarea
            aria-label="Содержимое"
            maxLength={500}
            value={o.t}
            onChange={(e) => update({ t: e.target.value }, "t")}
          />
          <div className="settingRow">
            <select
              aria-label="Начертание"
              value={o.weight ?? 700}
              onChange={(e) => update({ weight: +e.target.value })}
            >
              {["Обычное", "Среднее", "Полужирное", "Жирное"].map((n, i) => (
                <option value={400 + i * 100} key={n}>
                  {n}
                </option>
              ))}
            </select>
            <select
              aria-label="Выравнивание"
              value={o.align ?? "center"}
              onChange={(e) => update({ align: e.target.value as Item["align"] })}
            >
              <option value="left">Слева</option>
              <option value="center">По центру</option>
              <option value="right">Справа</option>
            </select>
          </div>
          {slider("Размер шрифта", "size", 12, 300, 1, 86)}
          {slider("Межстрочный интервал", "line", 0.7, 2.5, 0.01, 1.12)}
          {slider("Межбуквенный интервал", "spacing", -4, 24, 1, 0)}
        </>
      )}
      {(o.k === "text" || o.k in marks) && (
        <div className="swatches">
          {colors.map((c) => (
            <button
              key={c}
              style={{ background: c }}
              aria-label={"Цвет " + c}
              aria-pressed={o.c === c}
              onClick={() => update({ c })}
            />
          ))}
          <input
            type="color"
            aria-label="Свой цвет"
            value={o.c}
            onChange={(e) => update({ c: e.target.value }, "c")}
          />
        </div>
      )}
      {o.photo && (
        <>
          {slider("Кадрирование", "crop", 1, 4, 0.01, 1)}
          {(o.crop ?? 1) > 1 && (
            <>
              {slider("По горизонтали", "cx", 0, 1, 0.01, 0.5)}
              {slider("По вертикали", "cy", 0, 1, 0.01, 0.5)}
            </>
          )}
        </>
      )}
      {slider("Масштаб", "s", 0.05, 6, 0.01, 1)}
      {slider("Поворот", "r", -360, 360, 1, 0)}
      {slider("Непрозрачность", "a", 0, 1, 0.01, 1)}
    </div>
  );
}
