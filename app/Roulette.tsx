import { useRef, useState } from "react";
import { initial, message, suggestedGreeting, validate, type Model } from "../lib/cards/model";
import type { Assets } from "../lib/cards/assets";
import { templates } from "../lib/cards/templates";
import { shareCard } from "../lib/cards/share-card";
import { StackLayer } from "./CardPreview";
import { ShareMenu } from "./Actions";
import { Icon } from "./icons";
import "./roulette.css";

const all = templates.map((_, i) => i);

export function Roulette({ model, assets, preview, error, clear }: {
  model: Model;
  assets?: Assets;
  preview: (model: Model) => void;
  error: string;
  clear: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [selected, select] = useState(all);
  const [landing, setLanding] = useState<number>();
  const [individual, separate] = useState(false);
  const [editing, edit] = useState<number>();
  const [drafts, write] = useState<Record<number, string>>({});
  const cached = useRef<{ key: string; url: Promise<string> } | null>(null);
  const [link, setLink] = useState<Promise<string>>();
  const final = selected.includes(landing ?? model.style) ? landing ?? model.style : selected[0];
  const active = editing !== undefined && selected.includes(editing) ? editing : final;
  const wish = (style: number) => drafts[style] ?? (style === model.style ? message(model)
    : message({ ...initial, ...suggestedGreeting(style) }));
  const frame = (style: number) => individual ? { style, draft: wish(style), custom: true } : { style };
  const invalid = selected.find(i => validate({ ...model, ...frame(i) }));
  const warning = selected.length < 2 ? "Выбери хотя бы две открытки." : invalid !== undefined
    ? templates[invalid].name + " — " + validate({ ...model, ...frame(invalid) }) : "";
  const target = selected.length ? { ...model, ...frame(final), roulette: selected.filter(i => i !== final).map(frame) } : model;
  function send(test: boolean) {
    clear();
    if (test) preview(target);
    else {
      const key = JSON.stringify(target);
      if (cached.current?.key !== key) {
        const url = shareCard(target, location.origin).catch(() => {
          if (cached.current?.key === key) cached.current = null;
          return "";
        });
        cached.current = { key, url };
      }
      setLink(cached.current.url);
    }
  }
  return <>
    <div className="rollTools">
      <button disabled={!assets || !!validate(model)} onClick={() => preview(model)}><Icon name="expand" />Предпросмотр</button>
      <button onClick={() => { clear(); setOpen(true); dialog.current?.showModal(); }}><Icon name="shuffle" />Рулетка</button>
    </div>
    {!open && error && <p role="alert">{error}</p>}
    <dialog className="shareMenu roulette" ref={dialog} aria-labelledby="rollTitle"
      onClose={() => { setOpen(false); clear(); }}
      onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}>
      <div className="shareTop">
        <h2 id="rollTitle">Рулетка открыток</h2>
        <button aria-label="Закрыть" onClick={() => dialog.current?.close()}><Icon name="close" /></button>
      </div>
      {open && <>
        <div className="rollBody" onChange={clear} onClick={clear}>
          <p>Открытки быстро пролетят одна за другой и остановятся на выбранной.</p>
          <label>Финальная открытка
            <select value={final ?? ""} disabled={!selected.length} onChange={e => setLanding(+e.target.value)}>
              {selected.map(i => <option key={i} value={i}>{templates[i].name}</option>)}
            </select>
          </label>
          <div className="rollModes">
            <button aria-pressed={!individual} onClick={() => separate(false)}>Общий текст</button>
            <button aria-pressed={individual} onClick={() => separate(true)}>Для каждой</button>
          </div>
          {individual && selected.length > 0 ? <>
            <select aria-label="Для какой открытки" value={active} onChange={e => edit(+e.target.value)}>
              {selected.map(i => <option key={i} value={i}>{templates[i].name}</option>)}
            </select>
            <textarea rows={3} aria-label="Пожелание для открытки" value={wish(active)}
              onChange={e => write({ ...drafts, [active]: e.target.value })} />
          </> : !individual && <p className="rollWish">{message(model)}</p>}
          <div className="rollCount"><strong>Выбрано {selected.length} из {all.length}</strong>
            <button onClick={() => select(selected.length === all.length ? [] : all)}>
              {selected.length === all.length ? "Снять выбор" : "Выбрать все"}
            </button>
          </div>
          <div className="rollGrid">
            {all.map(i => <button key={i} aria-pressed={selected.includes(i)}
              onClick={() => select(selected.includes(i) ? selected.filter(v => v !== i) : [...selected, i])}>
              <StackLayer style={i} format={model.format} assets={assets} />
              {templates[i].name}
            </button>)}
          </div>
        </div>
        <div className="rollFooter">
          {(warning || error) && <p role="alert">{warning || error}</p>}
          <button disabled={!!warning || !assets} onClick={() => send(true)}>Предпросмотр</button>
          <button disabled={!!warning || !assets} onClick={() => send(false)}>Поделиться</button>
        </div>
      </>}
    </dialog>
    {link && <ShareMenu studio={false} model={target}
      link={link} close={() => setLink(undefined)} />}
  </>;
}
