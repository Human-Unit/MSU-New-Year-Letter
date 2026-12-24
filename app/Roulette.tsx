import { GiftOptions } from "./GiftOptions";
import { SaveMenu } from "./SaveMenu";
import { useEffect, useRef, useState } from "react";
import { blankWish, formats, initial, message, suggestedGreeting, validate, type Model } from "../lib/cards/model";
import { count } from "../lib/cards/text-layout";
import { renderCard } from "../lib/cards/render";
import { loadArt, type Assets } from "../lib/cards/assets";
import { templates } from "../lib/cards/templates";
import { shareCard } from "../lib/cards/share-card";
import { StackLayer } from "./CardPreview";
import { ShareMenu } from "./Actions";
import { Icon } from "./icons";
import "./roulette.css";

const all = templates.map((_, i) => i);

function DraftCard({ model, assets }: { model: Model; assets?: Assets }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!assets) return;
    const canvas = ref.current!;
    let active = true;
    const frame = requestAnimationFrame(() => {
      loadArt(model.style, true).then(art => {
        if (active) renderCard(canvas, model, assets, art, blankWish(model));
      }).catch(() => {
        if (active) canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
      });
    });
    return () => { active = false; cancelAnimationFrame(frame); };
  }, [model, assets]);
  return <canvas className="rollFace" ref={ref} aria-hidden="true" width={540} height={formats[model.format].height / 2} />;
}

export function Roulette({ model, assets, preview, error, clear, patch }: {
  patch: (change: Partial<Model>) => void;
  model: Model;
  assets?: Assets;
  preview: (model: Model) => void;
  error: string;
  clear: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [saving, setSaving] = useState(false);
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
  const [common, setCommon] = useState<string>();
  const neighbor = (by: number) => selected[(selected.indexOf(active) + by + selected.length) % selected.length];
  const swipe = useRef<{ x: number; y: number } | null>(null);
  function move(by: number) {
    const next = neighbor(by);
    edit(next);
    const tile = dialog.current?.querySelectorAll(".rollTile")[next];
    tile?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  const wish = (style: number) => drafts[style] ?? (style === model.style ? message(model)
    : message({ ...initial, ...suggestedGreeting(style) }));
  const text = !selected.length ? "" : individual ? wish(active) : common ?? message(model);
  const frame = (style: number) => individual ? { style, draft: wish(style), custom: true } : { style };
  const base = individual || common === undefined ? model : { ...model, draft: common, custom: true };
  const invalid = selected.find(i => validate({ ...base, ...frame(i) }));
  const warning = selected.length < 2 ? "Выбери хотя бы две открытки." : invalid !== undefined
    ? templates[invalid].name + " — " + validate({ ...base, ...frame(invalid) }) : "";
  const target = selected.length ? { ...base, ...frame(final), roulette: selected.filter(i => i !== final).map(frame) } : model;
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
    <GiftOptions gift={model.gift} patch={patch} />
    {!open && error && <p role="alert">{error}</p>}
    <dialog className="roulette" ref={dialog} aria-labelledby="rollTitle"
      onClose={() => { setOpen(false); clear(); }}
      onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}>
      {open && <>
        <div className="rollTop">
          <h2 id="rollTitle">Рулетка открыток</h2>
          <button aria-label="Закрыть" onClick={() => dialog.current?.close()}><Icon name="close" /></button>
        </div>
        <div className="rollScene">
          {selected.length ? <>
            <div className="rollFan"
              onPointerDown={e => {
                if (selected.length < 2 || (e.target as Element).closest("button")) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                swipe.current = { x: e.clientX, y: e.clientY };
              }}
              onPointerCancel={() => { swipe.current = null; }}
              onPointerUp={e => {
                const start = swipe.current;
                swipe.current = null;
                if (!start) return;
                const dx = e.clientX - start.x;
                if (Math.abs(dx) > Math.max(34, Math.abs(e.clientY - start.y) * 1.4)) move(dx < 0 ? 1 : -1);
              }}>
              {selected.length > 1 && <button aria-label="Предыдущая открытка" onClick={() => move(-1)}><Icon name="left" /></button>}
              <div className="rollFocus" style={{ aspectRatio: 1080 / formats[model.format].height }}>
                {selected.length > 1 && [-1, 1].map(by =>
                  <div className="rollBack" key={by}>
                    <StackLayer style={neighbor(by)} format={model.format} assets={assets} />
                  </div>
                )}
                <DraftCard key={active} model={{ ...base, ...frame(active) }} assets={assets} />
              </div>
              {selected.length > 1 && <button aria-label="Следующая открытка" onClick={() => move(1)}><Icon name="right" /></button>}
            </div>
            <div className="rollCaption">
              <strong aria-live="polite">{templates[active].name}</strong>
              <button className="rollFinish" aria-pressed={active === final} disabled={active === final}
                onClick={() => setLanding(active)}>
                <Icon name="star" />{active === final ? "Финальная открытка" : "Сделать финальной"}
              </button>
            </div>
          </> : <strong>Выбери открытки в галерее</strong>}
        </div>
        <div className="rollBody" onChange={clear} onClick={clear}>
          <GiftOptions gift={model.gift} patch={patch} />
          <div className="rollModes">
            <button aria-pressed={!individual} onClick={() => separate(false)}>Общий текст</button>
            <button aria-pressed={individual} onClick={() => separate(true)}>Для каждой</button>
          </div>
          <div className="rollEditor">
            <label htmlFor="rollText">{individual && selected.length ? "Текст для «" + templates[active].name + "»" : "Пожелание для всех"}</label>
            <span>{count(text)} / 220</span>
            <textarea id="rollText" rows={3} value={text} disabled={!selected.length}
              placeholder="Напиши пожелание…"
              onChange={e => individual ? write({ ...drafts, [active]: e.target.value }) : setCommon(e.target.value)} />
          </div>
          <div className="rollCount"><strong>Открытки <span>{selected.length} из {all.length}</span></strong>
            <button onClick={() => select(selected.length === all.length ? [] : all)}>
              {selected.length === all.length ? "Снять выбор" : "Выбрать все"}
            </button>
          </div>
          <div className="rollGrid">
            {all.map(i => {
              const included = selected.includes(i);
              return <div className="rollTile" key={i} data-included={included} data-focused={active === i}>
                <button className="rollPick" aria-label={templates[i].name} aria-current={active === i}
                  onClick={() => { if (!included) select([...selected, i]); edit(i); }}>
                  <StackLayer style={i} format={model.format} assets={assets} />
                  {final === i && <Icon name="star" />}
                  {templates[i].name}
                </button>
                <button className="rollCheck" aria-pressed={included}
                  aria-label={(included ? "Убрать " : "Добавить ") + templates[i].name}
                  onClick={() => select(included ? selected.filter(v => v !== i) : [...selected, i])}>
                  <Icon name="check" />
                </button>
              </div>;
            })}
          </div>
        </div>
        <div className="rollFooter">
          {(warning || error) && <p role="alert">{warning || error}</p>}
          <button disabled={!!warning || !assets} onClick={() => send(true)}><Icon name="preview" />Предпросмотр</button>
          <button aria-haspopup="dialog" disabled={!!warning || !assets} onClick={() => setSaving(true)}>
            <Icon name="save" />Сохранить
          </button>
          <button disabled={!!warning || !assets} onClick={() => send(false)}><Icon name="share" />Поделиться</button>
        </div>
      </>}
    </dialog>
    {saving && <SaveMenu model={target} close={() => setSaving(false)} />}
    {link && <ShareMenu studio={false} model={target}
      link={link} close={() => setLink(undefined)} />}
  </>;
}
