"use client";
import { templates } from "../../../lib/cards/templates";
import { Fireworks } from "./Fireworks";

import { Reel } from "./Reel";
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { shortId, shortParts } from "../../../lib/cards/short-parts";
import { compactDesign, openLink } from "../../../lib/cards/link";
import type { Model } from "../../../lib/cards/model";
import { CardPreview, type Result } from "../../CardPreview";
import { Actions } from "../../Actions";
import { Icon } from "../../icons";
import { RecipientScene } from "./RecipientScene";
import "./recipient.css";
import { useAssets } from "../../useAssets";

export function Received({ design, short }: { design: string; short?: string }) {
  const [failure, setFailure] = useState(0);
  const [card, setCard] = useState<{ model: Model; url: string } | null>();
  const { assets, failed, reload, art, previewArt, artFailed, retryArt } = useAssets(card?.model.style);
  const [result, report] = useState<Result>();
  const [rolling, spin] = useState(false);
  const finish = useCallback(() => spin(false), []);
  const [replay, repeat] = useState(0);
  const search = useSearchParams();
  const [effects, setEffects] = useState(search.get("still") !== "1");
  useEffect(() => {
    let version = 0;
    let controller: AbortController | undefined;
    async function load() {
      const v = ++version;
      const { origin, pathname, hash } = location;
      setCard(undefined);
      controller?.abort();
      setFailure(0);
      try {
        let template = design, fragment = hash;
        if (short !== undefined) {
          if (!shortId.test(short) || !/^#[A-Za-z0-9_-]{24}$/.test(hash)) throw Error();
          controller = new AbortController();
          const response = await fetch("/api/short-card/" + short, {
            signal: AbortSignal.any([controller.signal, AbortSignal.timeout(6000)]),
            cache: "no-store", referrerPolicy: "no-referrer", redirect: "error",
          }).catch(() => null);
          if (!response?.ok) {
            if (v === version) setFailure(response?.status === 404 ? 404 : 503);
            throw Error();
          }
          const parts = shortParts(await response.json());
          if (!parts) throw Error();
          template = compactDesign(parts.design)!;
          fragment = "#" + parts.version + "." + hash.slice(1) + parts.tail;
        }
        const model = await openLink(template, fragment);
        if (v === version) {
          spin(!!model.roulette && !matchMedia("(prefers-reduced-motion: reduce)").matches);
          setCard({ model, url: origin + pathname + hash });
        }
      } catch {
        if (v === version) setCard(null);
      }
    }
    load();
    window.addEventListener("hashchange", load);
    return () => {
      controller?.abort();
      version++;
      window.removeEventListener("hashchange", load);
    };
  }, [design, short]);
  const current = result && result.model === card?.model ? result : undefined;
  const error = failed
    ? "Не удалось загрузить эмблему или шрифт."
    : artFailed
      ? "Не удалось загрузить иллюстрацию."
      : current?.error;
  const playing = rolling && effects && !error;
  return (
    <main className="received" data-still={!effects || undefined}>
      <RecipientScene effects={effects} />
      {card && !playing && <Fireworks design={templates[card.model.style].id} key={card.url + replay} enabled={effects} />}
      <header>
        <div className="brand">
          <span className="logo" aria-hidden="true" />
          <h1>Тебе открытка!</h1>
        </div>
        <div className="season">
          <span className="council">Студенческий совет ФМГУ</span>
          {effects && card && <button className="recipientEffects replay" disabled={playing} aria-label={card.model.roulette ? "Повторить рулетку" : "Повторить фейерверк"} onClick={() => {
            if (card.model.roulette && !matchMedia("(prefers-reduced-motion: reduce)").matches) spin(true);
            repeat(n => n + 1);
          }}>↻</button>}
          <button className="recipientEffects" aria-label={effects ? "Выключить эффекты" : "Включить эффекты"}
            aria-pressed={effects} onClick={() => { finish(); setEffects(value => !value); }}>
            <Icon name="preview" />
          </button>
        </div>
      </header>
      {card && playing ? (
        <Reel model={card.model} assets={assets} finish={finish} />
      ) : card ? (
        <>
          <CardPreview
            key={card.url}
            art={art}
            previewArt={previewArt}
            model={card.model}
            assets={assets}
            report={report}
            invalid={current?.retry ? undefined : error}
          />
          <Actions
            model={card.model}
            original={card.url}
            file={current?.file}
            error={error}
            retry={
              failed
                ? reload
                : artFailed
                  ? retryArt
                  : current?.retry
                    ? () => setCard({ ...card, model: { ...card.model } })
                    : undefined
            }
          />
        </>
      ) : (
        <div className="missing" role="status">
          {failure === 404 ? (
            <><h2>Срок действия открытки истёк</h2><p>Но новогоднее настроение можно подарить снова.</p></>
          ) : failure === 503 ? (
            <><h2>Открытка временно недоступна</h2><button onClick={() => location.reload()}>Повторить</button></>
          ) : card === null ? (
            <>
              <h2>Открытка не открылась</h2>
              <p>
                Проверь, что ссылка скопирована целиком, включая часть после #. Попроси отправителя
                прислать её ещё раз или отправить PNG.
              </p>
            </>
          ) : (
            "Открываем поздравление…"
          )}
        </div>
      )}
      <Link prefetch={false} className="own" href="/">
        Создать свою открытку
      </Link>
    </main>
  );
}
