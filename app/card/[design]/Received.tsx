"use client";
import { templates } from "../../../lib/cards/templates";
import { prepareReply } from "../../reply";
import { Unwrap } from "./Unwrap";
import { Celebration } from "./Celebration";
import { Fireworks } from "./Fireworks";

import { Reel } from "./Reel";
import { useState, useEffect, useCallback, useRef, type RefObject } from "react";
import { createSoundtrack, type Soundtrack } from "./sound";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { shortId, shortParts } from "../../../lib/cards/short-parts";
import { maxTokenChars } from "../../../lib/cards/link-limits";
import { compactDesign, openLink } from "../../../lib/cards/link";
import { effectLabels, type Gift, type Model } from "../../../lib/cards/model";
import { CardPreview, type Result } from "../../CardPreview";
import { Actions } from "../../Actions";
import { Icon } from "../../icons";
import { RecipientScene } from "./RecipientScene";
import "./recipient.css";
import { useAssets } from "../../useAssets";

const title = "Тебе открытка!";

function SoundButton({ soundRef, onEnable, effect }: {
  effect: Gift["effect"];
  soundRef: RefObject<Soundtrack | null>; onEnable: () => void;
}) {
  const [status, setStatus] = useState<"off" | "loading" | "on">("off");
  const [unavailable, setUnavailable] = useState(false);
  const mute = useCallback(() => {
    soundRef.current?.close();
    soundRef.current = null;
    setStatus("off");
  }, [soundRef]);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    motion.addEventListener("change", mute);
    return () => {
      motion.removeEventListener("change", mute);
      mute();
    };
  }, [mute]);

  function toggle() {
    if (soundRef.current) return mute();
    try {
      const fail = () => {
        if (soundRef.current === player) {
          mute();
          setUnavailable(true);
        }
      };
      const player = createSoundtrack(fail, effect);
      soundRef.current = player;
      setStatus("loading");
      player.ready.then(() => {
        if (soundRef.current !== player) return;
        setStatus("on");
        onEnable();
      }, fail);
    } catch {
      setUnavailable(true);
    }
  }
  const active = status !== "off";
  const label = unavailable ? "Звук недоступен в этом браузере"
    : status === "loading" ? "Отменить загрузку звука"
    : (active ? "Выключить звук " : "Включить звук ") +
      (effect === "fireworks" ? "салюта" : "эффекта «" + effectLabels[effect] + "»");
  return <button className="recipientEffects soundToggle" title={label} aria-label={label}
    aria-pressed={active} aria-busy={status === "loading"} disabled={unavailable} onClick={toggle}>
    <Icon name={active ? "volume" : "muted"} />
  </button>;
}

function GreetingTitle() {
  return (
    <h1 className="greetingTitle" aria-label={title}>
      <span aria-hidden="true">
        {Array.from(title, (letter, index) =>
          <span key={index} style={{ animationDelay: 360 + index * 34 + "ms" }}>{letter}</span>
        )}
      </span>
      <svg aria-hidden="true" viewBox="0 0 300 44" preserveAspectRatio="none">
        <path className="titleArc" pathLength="1" d="M14 41 Q120 46 278 32" />
        <path className="titleArc titleGlint" pathLength="1" d="M14 41 Q120 46 278 32" />
        <g className="titleStar">
          <path fill="#ffcf78" d="M281 17 Q282 30 294 31 Q282 32 281 44 Q280 32 268 31 Q280 30 281 17" />
          <path fill="white" d="M281 24 L283 29 288 31 283 33 281 38 279 33 274 31 279 29Z" />
          <path fill="#fff8d4" d="M292 8 L293 12 297 13 293 14 292 18 291 14 287 13 291 12Z" />
        </g>
      </svg>
    </h1>
  );
}

// Only accept a fragment for this exact page. Never navigate to a pasted host
// or submit the pasted URL as form data.
function recoverFragment(input: string) {
  try {
    const url = new URL(input.trim());
    if (url.origin !== location.origin || url.pathname !== location.pathname ||
        url.username || url.password) return "";
    const hash = decodeURIComponent(url.hash);
    return hash.length <= maxTokenChars + 4 && /^#[A-Za-z0-9_.-]+$/.test(hash) ? hash : "";
  } catch { return ""; }
}

function LinkRecovery({ missing }: { missing: boolean }) {
  const [error, setError] = useState("");
  return <>
    <h2>Открытка не открылась</h2>
    <p>{missing ? "В адресе нет части после знака #." : "Не удалось прочитать поздравление по этой ссылке."}
      {" "}Скопируй ссылку из исходного сообщения и вставь её сюда.</p>
    <form className="recoverCard" onSubmit={event => {
      event.preventDefault();
      const field = event.currentTarget.querySelector("input")!;
      const hash = recoverFragment(field.value);
      if (!hash) {
        setError("Нужна полная ссылка на эту открытку, включая часть после #.");
      } else if (hash === location.hash) {
        setError("Это та же ссылка. Открой её в Chrome или Safari. Если не получится, попроси отправителя прислать открытку ещё раз.");
      } else {
        field.value = "";
        location.replace(hash);
      }
    }}>
      <input type="text" inputMode="url" aria-label="Ссылка на открытку" placeholder="Ссылка на открытку"
        autoComplete="off" autoCapitalize="none" spellCheck={false} onChange={() => setError("")} />
      <button type="submit">Открыть открытку</button>
      {error && <p role="alert">{error}</p>}
    </form>
    {!error && <p className="recoveryHint">Из мессенджера можно открыть ссылку в Chrome или Safari.</p>}
  </>;
}

export function Received({ design, short }: { design: string; short?: string }) {
  const [failure, setFailure] = useState<0 | 404 | 503 | "missing" | "browser">(0);
  const [loaded, setCard] = useState<{ model: Model; url: string } | null>();
  const [sealed, setSealed] = useState(false);
  const reveal = useCallback(() => setSealed(false), []);
  const gift = loaded?.model.gift;
  const card = sealed ? undefined : loaded;
  const fireworks = !gift || gift.effect === "fireworks";
  const { assets, failed, reload, art, previewArt, artFailed, retryArt } = useAssets(card?.model.style);
  const [result, report] = useState<Result>();
  const [rolling, spin] = useState(false);
  const finish = useCallback(() => spin(false), []);
  const [replay, repeat] = useState(0);
  const [soundStart, restartShow] = useState(0);
  const soundRef = useRef<Soundtrack | null>(null);
  const search = useSearchParams();
  const [effects, setEffects] = useState(search.get("still") !== "1");
  useEffect(() => {
    let version = 0;
    let controller: AbortController | undefined;
    async function load() {
      const v = ++version;
      const { origin, pathname } = location;
      setSealed(false);
      setCard(undefined);
      controller?.abort();
      setFailure(0);
      try {
        if (!location.hash) {
          setFailure("missing");
          setCard(null);
          return;
        }
        const hash = decodeURIComponent(location.hash);
        let template = design, fragment = hash;
        if (short !== undefined) {
          if (!shortId.test(short) || !/^#[A-Za-z0-9_-]{24}$/.test(hash)) throw Error();
          const pending = new AbortController();
          controller = pending;
          const timer = setTimeout(() => pending.abort(), 6000);
          const response = await fetch("/api/short-card/" + short, {
            signal: pending.signal,
            cache: "no-store", referrerPolicy: "no-referrer", redirect: "error",
          }).catch(() => null).finally(() => clearTimeout(timer));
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
          setSealed(!!(model.gift?.envelope || (model.gift?.midnight && Date.now() < new Date(2027, 0, 1).getTime())));
          spin(!!model.roulette && !matchMedia("(prefers-reduced-motion: reduce)").matches);
          setCard({ model, url: origin + pathname + hash });
        }
      } catch {
        if (v !== version) return;
        if (!window.crypto?.subtle || typeof DecompressionStream === "undefined")
          setFailure(previous => previous || "browser");
        setCard(null);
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
  const playing = !!card && rolling && effects && !error;
  return (
    <main className="received" data-rolling={playing || undefined} data-roulette={!!card?.model.roulette || undefined} data-still={!effects || undefined}>
      <RecipientScene effects={effects} />
      {card && !playing && effects && gift && !fireworks && assets && (art || previewArt) && <Celebration key={card.url + ":" + replay + ":" + soundStart} effect={gift.effect} soundRef={soundRef} />}
      {card && !playing && fireworks && <Fireworks design={templates[card.model.style].id}
        key={card.url + ":" + replay + ":" + soundStart} enabled={effects} soundRef={soundRef} />}
      <header>
        <div key={replay} className="giftHeading">
          <span className="giftSeal" aria-hidden="true">
            <span className="logo" />
            {Array.from({ length: 10 }, (_, i) =>
              <i key={i} style={{ rotate: i * 36 + "deg" }} />
            )}
          </span>
          <GreetingTitle />
        </div>
        {effects && card && <button disabled={playing} className="recipientEffects replay" aria-label={card.model.roulette ? "Повторить рулетку" : fireworks ? "Повторить фейерверк" : "Повторить эффект"} onClick={() => {
          if (card.model.roulette && !matchMedia("(prefers-reduced-motion: reduce)").matches) spin(true);
          repeat(n => n + 1);
        }}>↻</button>}
        <div className="effectControls">
          {effects && card && !error && <SoundButton effect={gift?.effect ?? "fireworks"} key={card.url} soundRef={soundRef} onEnable={() => {
            restartShow(n => n + 1);
          }} />}
          <button className="recipientEffects" aria-label={effects ? "Выключить эффекты" : "Включить эффекты"}
            aria-pressed={effects} onClick={() => { finish(); setEffects(value => !value); }}>
            <Icon name="preview" />
          </button>
        </div>
      </header>
      {sealed && loaded && gift ? (
        <Unwrap key={loaded.url} gift={gift} effects={effects} preview={search.get("preview") === "1"} reveal={reveal} />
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
          >
            {playing && <Reel model={card.model} assets={assets} finish={finish} />}
          </CardPreview>
          {playing && <button className="skipReel" onClick={finish}>
            Показать итог сразу <Icon name="right" />
          </button>}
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
          ) : failure === "browser" ? (
            <>
              <h2>Открой ссылку в браузере</h2>
              <p>Здесь недоступны функции для чтения открытки. Скопируй ссылку из сообщения и открой её в обновлённом Chrome или Safari.</p>
            </>
          ) : card === null ? (
            <LinkRecovery missing={failure === "missing"} />
          ) : (
            "Открываем поздравление…"
          )}
        </div>
      )}
      <div className="answerLinks">
        {card && <Link prefetch={false} className="own reply" href="/" onNavigate={() => prepareReply(card.model)}>
          Ответить открыткой
        </Link>}
        <Link prefetch={false} className="own" href="/">Создать свою открытку</Link>
      </div>
      {card && <footer className="councilSign">
        <span className="logo" aria-hidden="true" />
        С любовью, Студенческий совет ФМГУ
      </footer>}
    </main>
  );
}
