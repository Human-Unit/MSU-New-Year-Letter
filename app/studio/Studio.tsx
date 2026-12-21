import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import { Actions } from "../Actions";
import { Icon } from "../icons";
import { initial, formats, type Format } from "../../lib/cards/model";
import { restore, save, photo, type Draft } from "../../lib/studio/store";
import {
  blank,
  height,
  make,
  history,
  label,
  resize,
  uid,
  readStudio,
  studioLink,
  type Doc,
  type Item,
  type Kind,
} from "../../lib/studio/model";
import Canvas from "./Canvas";
import { Library } from "./Library";
import { Properties } from "./Properties";

export default function Studio({ view = false }: { view?: boolean }) {
  const [draft, setDraft] = useState<Draft>(),
    [invalid, fail] = useState(false);
  const [warning, warn] = useState("");
  useEffect(() => {
    let alive = true,
      version = 0;
    async function open() {
      const request = ++version;
      try {
        const d = view ? { doc: await readStudio(location.hash), photos: {} } : await restore();
        if (alive && request === version) {
          fail(false);
          setDraft(d);
        }
      } catch {
        if (!alive || request !== version) return;
        if (view) fail(true);
        else {
          warn("Не удалось открыть черновик. Изменения доступны только в этой вкладке.");
          setDraft({ doc: blank, photos: {} });
        }
      }
    }
    function reopen() {
      setDraft(undefined);
      void open();
    }
    void open();
    if (view) window.addEventListener("hashchange", reopen);
    return () => {
      alive = false;
      window.removeEventListener("hashchange", reopen);
    };
  }, [view]);
  if (invalid)
    return (
      <p className="opening">
        Ссылка повреждена. <Link href="/studio">Создать свою открытку</Link>
      </p>
    );
  if (!draft)
    return (
      <p role="status" className="opening">
        Открываем студию…
      </p>
    );
  return <Editor start={draft} view={view} warning={warning} />;
}

function Editor({ start, view, warning }: { start: Draft; view: boolean; warning: string }) {
  const [draft, setDraft] = useState(start),
    [ids, pick] = useState<string[]>([]);
  const [steps] = useState(() => history(start));
  const [output, result] = useState<{ doc: Doc; file: File }>();
  const [category, setCategory] = useState(0),
    [panel, show] = useState(""),
    [note, notify] = useState(warning);
  const [saveError, unsaved] = useState(false);
  const latest = useRef(draft),
    shell = useRef<HTMLDivElement>(null);
  const { doc } = draft;
  const selected = doc.items.filter((o) => ids.includes(o.id)),
    one = selected[0],
    locked = selected.some((o) => o.lock);
  const grouped = one?.g && selected.every((o) => o.g === one.g);
  useEffect(() => {
    const vv = window.visualViewport;
    function fit() {
      if (!shell.current || !vv) return;
      shell.current.style.height = vv.height + "px";
      shell.current.style.top = vv.offsetTop + "px";
    }
    fit();
    vv?.addEventListener("resize", fit);
    vv?.addEventListener("scroll", fit);
    return () => {
      vv?.removeEventListener("resize", fit);
      vv?.removeEventListener("scroll", fit);
    };
  }, []);
  function display(next: Draft, selection: string[]) {
    latest.current = next;
    setDraft(next);
    pick(selection);
    if (!warning) save(next).catch(() => unsaved(true));
  }
  function commit(next: Doc, selection = ids, photos = draft.photos, key = "") {
    if (next.items.length > 60) {
      notify("На открытке помещается до 60 элементов.");
      return;
    }
    const used = Object.fromEntries(
      next.items.filter((o) => o.photo).map((o) => [o.photo!, photos[o.photo!]]),
    );
    if (Object.keys(used).length > 6) {
      notify("Можно добавить до шести разных фото.");
      return;
    }
    display(steps.push({ doc: next, photos: used }, key), selection);
  }
  function select(id: string, multi = false) {
    if (view) return;
    const item = doc.items.find((o) => o.id === id);
    const group = doc.items
      .filter((o) => o.id === id || (item?.g && o.g === item.g))
      .map((o) => o.id);
    pick(
      !multi
        ? group
        : ids.includes(id)
          ? ids.filter((i) => !group.includes(i))
          : [...ids, ...group],
    );
    if (!multi && !item) show("");
  }
  function add(k: Kind, values: Partial<Item> = {}, extra?: Awaited<ReturnType<typeof photo>>) {
    const current = latest.current;
    const o = make(current.doc, k, values);
    if (k === "text") {
      const count = current.doc.items.filter((i) => i.k === "text").length;
      // A first left-aligned letter needs room to grow upwards and downwards
      // when the author adds paragraphs. Keep title and preset placements.
      const firstY = o.align === "left" ? 0.5 : 0.18;
      o.y =
        height(current.doc) *
        (o.size === 50 ? 0.82 : count === 0 ? firstY : count === 1 ? 0.78 : 0.5);
    }
    commit(
      { ...current.doc, items: [...current.doc.items, o] },
      [o.id],
      extra ? { ...current.photos, [extra.key]: extra.image } : current.photos,
    );
    show(k === "text" ? "settings" : "");
  }
  async function upload(file: File) {
    try {
      const p = await photo(file);
      add("photo", { photo: p.key }, p);
    } catch {
      notify("Не удалось загрузить фото. Выберите JPEG, PNG или WebP до 20 МБ.");
    }
  }
  function update(values: Partial<Item>, field?: string) {
    commit(
      { ...doc, items: doc.items.map((o) => (ids.includes(o.id) ? { ...o, ...values } : o)) },
      ids,
      draft.photos,
      field ? ids.join() + field : "",
    );
  }
  const rest = doc.items.filter((o) => !ids.includes(o.id));
  function duplicate() {
    const groups = new Map<string, string>();
    const copies = selected.map((o) => {
      if (o.g && !groups.has(o.g)) groups.set(o.g, uid());
      return {
        ...o,
        id: uid(),
        g: o.g ? groups.get(o.g) : undefined,
        x: o.x + (o.x > 1000 ? -45 : 45),
        y: o.y + (o.y > height(doc) - 40 ? -35 : 35),
      };
    });
    commit(
      { ...doc, items: [...doc.items, ...copies] },
      copies.map((o) => o.id),
    );
  }
  function arrange(up: boolean) {
    const items = rest.slice();
    const boundary = up ? selected.at(-1) : one;
    const i = rest.filter((o) => doc.items.indexOf(o) < doc.items.indexOf(boundary!)).length;
    let at = up ? Math.min(i + 1, rest.length) : Math.max(i - 1, 0);
    while (items[at]?.g && items[at].g === items[at - 1]?.g) at += up ? 1 : -1;
    items.splice(at, 0, ...selected);
    commit({ ...doc, items });
  }
  const controls = one && (
    <div className="layerTools">
      <button onClick={() => update({ lock: !locked })}>
        {locked ? "Разблокировать" : "Закрепить"}
      </button>
      {!locked && (
        <>
          {selected.length > 1 && (
            <button onClick={() => update({ g: grouped ? undefined : uid() })}>
              {grouped ? "Разгруппировать" : "Сгруппировать"}
            </button>
          )}
          <button onClick={duplicate}>Дублировать</button>
          <button onClick={() => arrange(true)}>Выше ↑</button>
          <button onClick={() => arrange(false)}>Ниже ↓</button>
          <button
            className="remove"
            onClick={() => {
              commit({ ...doc, items: rest }, []);
              show("");
            }}
          >
            Удалить
          </button>
        </>
      )}
    </div>
  );
  const file = output?.doc === doc ? output.file : undefined;
  const text = doc.items
    .filter((o) => o.k === "text")
    .map((o) => o.t)
    .join("\n");
  return (
    <div ref={shell} className={"builder" + (view ? " viewing" : "")} data-panel={panel}>
      <div className="mast">
        <Link href={view ? "/studio" : "/"} prefetch={false} className="returnLink">
          <i />
          {view ? "Создать свою открытку" : "Готовые открытки"}
        </Link>
        {!view && (
          <>
            <h1>Своя открытка</h1>
            <div className="history">
              <button
                aria-label="Отменить"
                disabled={!steps.canUndo}
                onClick={() => display(steps.undo(), [])}
              >
                <Icon name="reset" />
              </button>
              <button
                aria-label="Повторить"
                disabled={!steps.canRedo}
                onClick={() => display(steps.redo(), [])}
              >
                <Icon name="reset" />
              </button>
            </div>
          </>
        )}
        <Actions
          compact
          model={{ ...initial, custom: true, draft: text }}
          original={view ? location.href : undefined}
          studioLink={() => studioLink(doc, location.origin)}
          file={file}
        />
      </div>
      <div className="work">
        {!view && (
          <Library
            active={category}
            bg={doc.bg}
            add={add}
            set={(i) => {
              setCategory(i);
              show("catalog");
            }}
            apply={(bg) => {
              commit({ ...doc, bg }, []);
              show("");
            }}
            upload={upload}
            close={() => show("")}
          />
        )}
        <div className="canvasColumn">
          {!view && (
            <div className="formatRow">
              <select
                aria-label="Формат холста"
                value={doc.fmt}
                onChange={(e) => commit(resize(doc, e.target.value as Format))}
              >
                {Object.entries(formats).map(([k, f]) => (
                  <option key={k} value={k}>
                    {f.name.split(" ")[0]} · 1080 × {f.height}
                  </option>
                ))}
              </select>
              <button className="openSettings" onClick={() => show("settings")}>
                {one ? "Правка" : "Слои"} <Icon name="down" />
              </button>
            </div>
          )}
          <Canvas
            draft={draft}
            ids={ids}
            select={select}
            change={(items) => commit({ ...doc, items })}
            result={result}
            view={view}
          />
        </div>
        {!view && (
          <aside className="settings tray">
            <div className="trayTitle">
              <h2>{one ? "Свойства" : "Слои"}</h2>
              <button aria-label="Закрыть свойства" onClick={() => show("")}>
                <Icon name="close" />
              </button>
            </div>
            <div className="settingsBody" key={ids.join()}>
              {controls}
              {one && !locked && selected.length === 1 && <Properties item={one} update={update} />}
              {one && <h2>Слои</h2>}
              {!doc.items.length ? (
                <div className="emptyHint">
                  <Icon name="gallery" />
                  <strong>Чистый лист</strong>
                  <p>Выберите иллюстрацию, добавьте текст или загрузите фото.</p>
                </div>
              ) : (
                <>
                  <p>Отметьте несколько слоёв для группировки.</p>
                  {doc.items
                    .slice()
                    .reverse()
                    .map((o) => (
                      <div key={o.id} className="layerRow" data-picked={ids.includes(o.id)}>
                        <input
                          type="checkbox"
                          checked={ids.includes(o.id)}
                          aria-label={"Выбрать " + label(o)}
                          onChange={() => select(o.id, true)}
                        />
                        <button
                          onClick={() => {
                            select(o.id);
                            show("settings");
                          }}
                        >
                          <span>{label(o)}</span>
                          {o.g && " ◫"}
                          {o.lock && " · Закреплён"}
                        </button>
                      </div>
                    ))}
                </>
              )}
            </div>
          </aside>
        )}
      </div>
      {(note || saveError) && (
        <button
          role="alert"
          className="problem"
          onClick={() => {
            notify("");
            unsaved(false);
          }}
        >
          {note || "Не удалось сохранить черновик на устройстве. Скачайте PNG."}
          <Icon name="close" />
        </button>
      )}
    </div>
  );
}
