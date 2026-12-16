"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { openLink } from "../../../lib/cards/link";
import type { Model } from "../../../lib/cards/model";
import { CardPreview, type Result } from "../../CardPreview";
import { Actions } from "../../Actions";
import { Icon } from "../../icons";
import { RecipientScene } from "./RecipientScene";
import "./recipient.css";
import { useAssets } from "../../useAssets";

export function Received({ design }: { design: string }) {
  const [card, setCard] = useState<{ model: Model; url: string } | null>();
  const { assets, failed, reload, art, previewArt, artFailed, retryArt } = useAssets(card?.model.style);
  const [result, report] = useState<Result>();
  const [effects, setEffects] = useState(true);
  useEffect(() => {
    let version = 0;
    function load() {
      const v = ++version;
      const { origin, pathname, hash } = location;
      setCard(undefined);
      openLink(design, hash)
        .then((model) => {
          if (v === version) setCard({ model, url: origin + pathname + hash });
        })
        .catch(() => {
          if (v === version) setCard(null);
        });
    }
    load();
    window.addEventListener("hashchange", load);
    return () => {
      version++;
      window.removeEventListener("hashchange", load);
    };
  }, [design]);
  const current = result && result.model === card?.model ? result : undefined;
  const error = failed
    ? "Не удалось загрузить эмблему или шрифт."
    : artFailed
      ? "Не удалось загрузить иллюстрацию."
      : current?.error;
  return (
    <main className="received" data-still={!effects || undefined}>
      <RecipientScene effects={effects} />
      <header>
        <div className="brand">
          <span className="logo" aria-hidden="true" />
          <h1>Тебе открытка!</h1>
        </div>
        <div className="season">
          <span className="council">Студенческий совет ФМГУ</span>
          <button className="recipientEffects" aria-label={effects ? "Выключить эффекты" : "Включить эффекты"}
            aria-pressed={effects} onClick={() => setEffects((value) => !value)}>
            <Icon name="preview" />
          </button>
        </div>
      </header>
      {card ? (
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
          {card === null ? (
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
