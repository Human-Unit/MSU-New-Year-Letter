"use client";

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { preload } from "react-dom";
import { useAssets } from "./useAssets";
import { initial, formats, type Format, randomGreeting, selectStyle, type Model } from "../lib/cards/model";
import { createShareLink } from "../lib/cards/link";
import { greetings } from "../lib/cards/greetings";
import { count } from "../lib/cards/text-layout";
import { pendingReply, clearReply } from "./reply";
import { Roulette } from "./Roulette";
import { CardPreview, Styles, type Result } from "./CardPreview";
import { Actions } from "./Actions";
import { Festoon, Icon } from "./icons";

import { templates } from "../lib/cards/templates";
import { Winter, Crystals } from "./Winter";
import "./studio.css";
import "./frozen.css";
import "./scroll.css";
import "./tutorial.css";

const tools = [
  ["Стиль", "gallery"],
  ["Текст", "type"],
  ["Подпись", "signature"],
  ["Формат", "format"],
] as const;

const hints = [
  ["Выбери открытку", "Листай вбок. Для серии открыток выбери «Стиль» → «Рулетка».", "plane"],
  ["Добавь пару строк", "Открой «Текст» и выбери пожелание или напиши своё. Имена добавь в «Подписи».", "envelope"],
  ["Подари открытку", "В «Сохранить» выбери видео со звуком, PNG или GIF. Для ссылки нажми «Поделиться».", "hand"],
] as const;
const hintKey = "fmgu-guide-2027";
let guideSeen = false;

function rememberGuide() {
  guideSeen = true;
  try {
    localStorage.setItem(hintKey, "1");
  } catch {
    try { sessionStorage.setItem(hintKey, "1"); } catch { /* Memory only. */ }
  }
}

const desktopQuery = "(min-width: 760px)";
function watchLayout(listener: () => void) {
  const media = matchMedia(desktopQuery);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}
const isDesktop = () => matchMedia(desktopQuery).matches;

// Start the selected artwork before hydration, never the entire carousel.
function InitialRequests() {
  preload("/first-card.webp", { as: "image", fetchPriority: "high" });
  preload("/fonts/nt-somic.woff2", { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  for (const part of templates[initial.style].parts)
    preload("/assets/small/" + part + ".webp", { as: "image", fetchPriority: "high" });
  preload("/brand/emblem-blue.webp", { as: "image", fetchPriority: "high" });
  preload("/brand/emblem-light.webp", { as: "image", fetchPriority: "high" });
  for (const part of templates[initial.style].parts)
    preload("/assets/" + part + ".webp", { as: "image", fetchPriority: "low" });
  return null;
}

let modeDraft: Model | undefined;
let modeDraftFollowsTheme = true;
export default function Page() {
  const [model, setModel] = useState<Model>(() => pendingReply ?? modeDraft ?? initial);
  const [reply] = useState(() => !!pendingReply);
  useEffect(() => {
    if (reply) clearReply();
  }, [reply]);
  // Never replace a deliberate preset selection or manually written message.
  const followTheme = useRef(!reply && modeDraftFollowsTheme);
  const { assets, failed, reload, art, previewArt, artFailed, retryArt } = useAssets(model.style, true);
  const [result, report] = useState<Result>();
  const current = result?.model === model ? result : undefined;
  const patch = useCallback(
    (change: Partial<Model>) => {
      if ("category" in change || "choice" in change || change.custom === true || "draft" in change)
        followTheme.current = false;
      setModel((prev) =>
        (Object.keys(change) as (keyof Model)[]).every((key) => prev[key] === change[key])
          ? prev : { ...prev, ...change });
    },
    [],
  );
  const choose = useCallback((style: number) => {
    const follow = followTheme.current;
    setModel((prev) => selectStyle(prev, style, follow));
  }, []);
  const items = greetings[model.category].items;
  const move = (by: number) => patch({ choice: (model.choice + items.length + by) % items.length });
  const error = failed
    ? "Не удалось загрузить эмблему или шрифт."
    : artFailed
      ? "Не удалось загрузить иллюстрацию."
      : current?.error;

  const [effects, setEffects] = useState(true);
  const [previewError, setPreviewError] = useState("");
  const [resetId, resetRoll] = useState(0);
  async function previewGreeting(target: Model) {
    setPreviewError("");
    const tab = window.open("about:blank", "_blank");
    if (!tab) {
      setPreviewError("Разреши открытие новой вкладки для предпросмотра.");
      return;
    }
    tab.opener = null;
    try {
      const url = new URL(await createShareLink(target, location.origin));
      if (target.gift?.midnight) url.searchParams.set("preview", "1");
      if (!effects) url.searchParams.set("still", "1");
      tab.location.replace(url.href);
      document.getElementById("extra")?.hidePopover();
    } catch (err) {
      tab.close();
      setPreviewError(err instanceof Error && err.message === "size"
        ? "Слишком много текста для ссылки. Сократи пожелания или выбери меньше открыток."
        : "Не удалось открыть предпросмотр. Попробуй ещё раз.");
    }
  }
  const [tool, setTool] = useState(0);
  const workspace = useRef<HTMLDivElement>(null);
  const studio = useRef<HTMLElement>(null);
  const deck = useRef<HTMLDivElement>(null);
  const confirm = useRef<HTMLDialogElement>(null);
  const start = useRef<{ x: number; y: number; horizontal: boolean } | null>(null);
  const dragFrame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(dragFrame.current), []);
  function settleDeck(deck: HTMLElement) {
    cancelAnimationFrame(dragFrame.current);
    dragFrame.current = 0;
    deck.removeAttribute("data-dragging");
    deck.style.removeProperty("--drag");
    deck.style.removeProperty("--tilt");
  }

  const swiped = useRef(false);
  const desktop = useSyncExternalStore(watchLayout, isDesktop, () => false);
  const [hint, setHint] = useState<number | null>(null);
  const guide = useRef<HTMLElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (reply || guideSeen) return;
    const frame = requestAnimationFrame(() => {
      try {
        if (localStorage.getItem(hintKey)) return;
      } catch { /* Some embedded browsers only allow session storage. */ }
      let dismissed = false;
      try { dismissed = sessionStorage.getItem(hintKey) === "1"; } catch { /* Optional. */ }
      // Migrate earlier dismissals and remember the first display even if the tab closes.
      rememberGuide();
      if (!dismissed) setHint(0);
    });
    return () => cancelAnimationFrame(frame);
  }, [reply]);

  function dismissGuide() {
    setHint(null);
    more.current?.focus({ preventScroll: true });
  }

  const tutorial = hint !== null && (
    <section className="quickGuide" aria-label="Как сделать открытку" ref={guide} tabIndex={-1}>
      <div aria-live="polite" aria-atomic="true" className="guideCopy">
        <h2 key={hint}>{hints[hint][0]}</h2>
        <span className="sr">Шаг {hint + 1} из {hints.length}</span>
        <div key={hints[hint][2]} className="guideArt" aria-hidden="true"
          style={{ backgroundImage: "url(/assets/small/" + hints[hint][2] + ".webp)" }} />
        {hints.map(([name, text], i) => <p key={name} aria-hidden={hint !== i}>{text}</p>)}
      </div>
      <div className="guideNav">
        <button onClick={dismissGuide}>Пропустить</button>
        <span className="guideSteps" aria-hidden="true">
          {hints.map(([name], i) => <i key={name} data-current={i === hint || undefined} />)}
        </span>
        {hint > 0 && (
          <button aria-label="Назад" onClick={() => {
            if (hint === 1) guide.current?.focus();
            setHint(hint - 1);
          }}>
            <Icon name="left" />
          </button>
        )}
        <button className="guideNext" onClick={() => hint === hints.length - 1 ? dismissGuide() : setHint(hint + 1)}>
          {hint === hints.length - 1 ? "Готово" : "Далее"}
          <Icon name={hint === hints.length - 1 ? "check" : "right"} />
        </button>
      </div>
    </section>
  );
  const [expanded, setExpanded] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const target = useRef<{ top: number; reached: boolean } | null>(null);
  const step = (by: number) => {
    const next = (model.style + templates.length + by) % templates.length;
    if (desktop && tool === 0 && next >= 6) setExpanded(true);
    const follow = followTheme.current;
    setModel((prev) => selectStyle(prev, (prev.style + templates.length + by) % templates.length, follow));
  };

  const wheelStep = useEffectEvent(step);
  useEffect(() => {
    const element = deck.current!;
    let last = -Infinity;
    let distance = 0;
    let committed = false;
    function swipe(event: WheelEvent) {
      if (event.ctrlKey || event.metaKey || start.current) return;
      const { deltaX, deltaY, deltaMode, timeStamp } = event;
      if (Math.abs(deltaX) <= Math.abs(deltaY)) {
        if (isDesktop() && !(event.target as Element).closest("dialog")) {
          target.current = null;
          panel.current!.scrollTop += deltaY * (deltaMode === 1 ? 16 : 1);
        }
        return;
      }
      if (event.cancelable) event.preventDefault();
      // A trackpad continues emitting inertial events after the fingers lift.
      if (timeStamp - last > 220) {
        distance = 0;
        committed = false;
      }
      last = timeStamp;
      if (committed) return;
      const unit = deltaMode === 1 ? 16 : deltaMode === 2 ? element.clientWidth : 1;
      distance += deltaX * unit;
      if (Math.abs(distance) >= 44) {
        committed = true;
        wheelStep(Math.sign(distance));
      }
    }
    element.addEventListener("wheel", swipe, { passive: false });
    return () => element.removeEventListener("wheel", swipe);
  }, []);

  function navigate(index: number) {
    if (!desktop) {
      const box = workspace.current!;
      const section = panel.current!.children[index] as HTMLElement;
      const top = Math.min(box.scrollHeight - box.clientHeight,
        section.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop -
        parseFloat(box.style.getPropertyValue("--mini")) - box.querySelector(".tools")!.clientHeight);
      target.current = { top, reached: false };
      setTool(index);
      box.scrollTo({ top, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
      return;
    }
    if (index === 0 && model.style >= 6) setExpanded(true);
    setTool(index);
    scrollSection(index, desktop && !matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function scrollSection(index: number, smooth = false) {
    const box = panel.current!;
    const section = box.children[index] as HTMLElement;
    const top = Math.min(section.offsetTop, box.scrollHeight - box.clientHeight);
    target.current = { top, reached: Math.abs(top - box.scrollTop) < 0.5 };
    box.scrollTo({
      top,
      behavior: smooth ? "smooth" : "instant",
    });
  }

  useLayoutEffect(() => {
    if (desktop) return;
    const box = workspace.current!;
    const board = deck.current!.parentElement!;
    const tools = box.querySelector<HTMLElement>(".tools")!;
    const dock = box.querySelector<HTMLElement>(".dock")!;
    const sections = Array.from(panel.current!.children);
    let frame = 0, distance = 1, ratio = 1, last = -1;
    let positions: number[] = [];
    function update() {
      frame = 0;
      const y = box.scrollTop;
      const atEnd = y >= box.scrollHeight - box.clientHeight - 1;
      const progress = Math.min(1, Math.max(0, y / distance));
      panel.current!.style.setProperty("--cut", Math.max(0, y - distance) + "px");
      board.style.setProperty("--zoom", String(1 - progress * (1 - ratio)));
      if (target.current) {
        if (Math.abs(y - target.current.top) < 1) target.current.reached = true;
        else if (!target.current.reached) return;
        else target.current = null;
        last = -1;
        if (target.current) return;
      }
      const index = atEnd ? 3 :
        Math.max(0, positions.filter(top => top <= y + 12).length - 1);
      if (index !== last) { last = index; setTool(index); }
    }
    function sync() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    function measure() {
      const available = box.clientHeight - tools.offsetHeight - dock.offsetHeight;
      const height = Math.max(110, available);
      const mini = innerHeight <= 450 ? 0 : Math.max(0, Math.min(196, Math.round(available * .36)));
      distance = height - mini;
      ratio = Math.max(0, (mini - 34) / Math.max(1, height - 34));
      board.style.setProperty("--end-scale", String(ratio));
      board.style.setProperty("--distance", distance + "px");
      box.style.setProperty("--large", height + "px");
      box.style.setProperty("--mini", mini + "px");
      box.style.setProperty("--dock", dock.offsetHeight + "px");
      const offset = box.getBoundingClientRect().top + mini + tools.offsetHeight - box.scrollTop;
      positions = sections.map(s => s.getBoundingClientRect().top - offset);
      sync();
    }
    const observer = new ResizeObserver(measure);
    [box, dock, tools, ...sections].forEach(el => observer.observe(el));
    measure();
    box.addEventListener("scroll", sync, { passive: true });
    return () => {
      observer.disconnect();
      box.removeEventListener("scroll", sync);
      cancelAnimationFrame(frame);
      box.scrollTop = 0;
      target.current = null;
    };
  }, [desktop]);

  function trackScroll() {
    if (!desktop) return;
    const box = panel.current!;
    // Two anchors can share the same bottom edge. Keep the requested one
    // until a manual scroll actually leaves that position.
    if (target.current) {
      if (Math.abs(target.current.top - box.scrollTop) < 0.5) {
        target.current.reached = true;
        return;
      }
      if (!target.current.reached) return;
      interruptScroll();
    }
    const atEnd = box.scrollTop + box.clientHeight >= box.scrollHeight - 1;
    const index =
      Array.from(box.children).filter(
        (section) =>
          (section as HTMLElement).offsetTop <=
          box.scrollTop + Math.min(desktop ? 180 : 64, box.clientHeight * 0.32),
      ).length - 1;
    setTool(atEnd ? 3 : Math.max(0, index));
  }
  function interruptScroll() {
    target.current = null;
  }

  const lastFormat = useRef(model.format);
  useLayoutEffect(() => {
    const changed = lastFormat.current !== model.format;
    lastFormat.current = model.format;
    if (desktop && changed && tool === 3) {
      // Resizing all the thumbnails above must not displace the format controls.
      const box = panel.current!;
      box.scrollTop = box.scrollHeight;
    }
  }, [desktop, model.format, tool]);

  const lastStyle = useRef(model.style);
  useLayoutEffect(() => {
    const changed = lastStyle.current !== model.style;
    lastStyle.current = model.style;
    if (!changed || !desktop || tool !== 0) return;
    const selected = panel.current?.querySelector<HTMLElement>(".strip [aria-pressed=true]");
    if (selected?.offsetHeight) selected.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [model.style, desktop, tool]);

  function collapse() {
    workspace.current?.scrollTo({ top: 0 });
    studio.current?.removeAttribute("data-typing");
    studio.current
      ?.querySelectorAll<HTMLButtonElement>(".tools button")
      [tool]?.focus({ preventScroll: true });
  }

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    let viewportFrame = 0;
    function updateViewport() {
      viewportFrame = 0;
      if (!viewport || viewport.scale !== 1 || !studio.current) return;
      const root = studio.current;
      const visible = viewport.height + "px";
      const offset = viewport.offsetTop + "px";
      if (root.style.getPropertyValue("--visible") !== visible) root.style.setProperty("--visible", visible);
      if (root.style.getPropertyValue("--offset") !== offset) root.style.setProperty("--offset", offset);
      // Keep the sheet still between pointerdown, blur and click on another tool.
      const field = document.activeElement;
      if (viewport.height >= 555) root.removeAttribute("data-typing");
      else if (field?.matches(".field input,.inspector textarea")) {
        root.setAttribute("data-typing", "");
        field.scrollIntoView({ block: "nearest" });
      }
    }
    function sync() {
      if (!viewportFrame) viewportFrame = requestAnimationFrame(updateViewport);
    }
    sync();
    viewport.addEventListener("resize", sync);
    viewport.addEventListener("scroll", sync);
    document.addEventListener("focusin", sync);
    return () => {
      cancelAnimationFrame(viewportFrame);
      viewport.removeEventListener("resize", sync);
      viewport.removeEventListener("scroll", sync);
      document.removeEventListener("focusin", sync);
    };
  }, []);

  return (
    <main
      ref={studio}
      data-still={!effects || undefined}
      className={desktop ? "studio" : "studio editing flow"}
      onKeyDown={(e) => {
        if (e.target instanceof Element && e.target.closest("dialog,[popover]")) return;
        if (e.key !== "Escape") return;
        if (!desktop && workspace.current?.scrollTop && !guide.current?.contains(e.target as Node)) collapse();
        else if (hint !== null) dismissGuide();
        else if (!desktop) collapse();
      }}
    >
      {model === initial && <InitialRequests />}
      <header>
        <div className="brand">
          <span className="logo" aria-hidden="true" />
          <div className="wordmark">
            <h1><span>Новогодние </span>открытки</h1>
            <span className="byline"><span>Студенческий совет </span>ФМГУ</span>
          </div>
        </div>
        <div className="season">
          <Festoon />
          <Link
            className="createOwn"
            aria-label="Создать свою открытку"
            prefetch={false}
            href="/studio"
            onNavigate={() => {
              modeDraft = model;
              modeDraftFollowsTheme = followTheme.current;
            }}
          >
            <Icon name="compose" />
            <span>Создать<span className="ownSuffix"> свою</span></span>
          </Link>
          <button ref={more} aria-label="Ещё" popoverTarget="extra">
            <Icon name="more" />
          </button>
          <div popover="auto" id="extra" onToggle={() => setPreviewError("")}>
            <button onClick={() => {
              document.getElementById("extra")?.hidePopover();
              rememberGuide();
              setHint(0);
              requestAnimationFrame(() => guide.current?.focus({ preventScroll: true }));
            }}>
              <Icon name="help" /> Как сделать открытку
            </button>
            <button aria-pressed={effects} onClick={() => setEffects((v) => !v)}>
              <Icon name="preview" />
              {effects ? "Выключить эффекты" : "Включить эффекты"}
            </button>
            <button
              onClick={() => {
                document.getElementById("extra")?.hidePopover();
                confirm.current?.showModal();
              }}
            >
              <Icon name="reset" />
              Сбросить открытку
            </button>
          </div>
        </div>
      </header>

      <Winter effects={effects} />
      {!desktop && tutorial}
      <div className="workspace" ref={workspace} onPointerDown={interruptScroll} onWheel={interruptScroll}>
        <div className="artboard">
          <div
            className="deck"
            ref={deck}
            role="group"
            aria-label="Выбор открытки"
            onKeyDown={(e) => {
              if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey ||
                  (e.target as Element).closest("dialog") ||
                  (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
              e.preventDefault();
              step(e.key === "ArrowRight" ? 1 : -1);
            }}
            onPointerDown={(e) => {
              const target = e.target as Element;
              if (
                !e.isPrimary ||
                e.button !== 0 ||
                target.closest(".turn") ||
                (target.closest("dialog") && !target.closest(".fullCard"))
              )
                return;
              swiped.current = false;
              // A simple tap must not interrupt an in-flight transition.
              delete e.currentTarget.dataset.swipeStyle;
              start.current = { x: e.clientX, y: e.clientY, horizontal: false };
            }}
            onPointerMove={(e) => {
              if (!start.current || !e.isPrimary) return;
              if (e.pointerType === "mouse" && !(e.buttons & 1)) { start.current = null; settleDeck(e.currentTarget); return; }
              const dx = e.clientX - start.current.x;
              if (!start.current.horizontal) {
                const dy = Math.abs(e.clientY - start.current.y);
                // Once scrolling vertically, a diagonal drift must not turn a card.
                if (dy > 8 && dy > Math.abs(dx)) { start.current = null; return; }
                if (Math.abs(dx) <= 8 || Math.abs(dx) <= dy) return;
                start.current.horizontal = true;
                e.currentTarget
                  .querySelectorAll(".poster,.poster canvas,.behind,.iceFlash,.fullCard")
                  .forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
                const surface = e.currentTarget.querySelector(".full[open] .fullCard") ?? e.currentTarget;
                surface.setPointerCapture(e.pointerId);
                swiped.current = true;
                e.currentTarget.setAttribute("data-dragging", "");
              }
              if (!effects || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
              const travel = Math.max(-1, Math.min(1, dx / 150));
              const element = e.currentTarget;
              cancelAnimationFrame(dragFrame.current);
              dragFrame.current = requestAnimationFrame(() => {
                dragFrame.current = 0;
                element.style.setProperty("--drag", travel * 64 + "px");
                element.style.setProperty("--tilt", travel * 14 + "deg");
              });
            }}
            onLostPointerCapture={(e) => {
              // Touch capture first transfers from the expand button to the deck.
              if (
                e.isPrimary &&
                (e.target === e.currentTarget || (e.target as Element).matches(".fullCard"))
              ) {
                start.current = null;
                settleDeck(e.currentTarget);
              }
            }}
            onPointerCancel={(e) => {
              start.current = null;
              settleDeck(e.currentTarget);
            }}
            onPointerUp={(e) => {
              if (!start.current || !e.isPrimary) return;
              const dx = e.clientX - start.current.x;
              if (start.current.horizontal && Math.abs(dx) > 32 && Math.abs(dx) > Math.abs(e.clientY - start.current.y)) {
                swiped.current = true;
                const by = dx < 0 ? 1 : -1;
                e.currentTarget.dataset.swipeStyle = String((model.style + templates.length + by) % templates.length);
                step(by);
              }
              start.current = null;
              settleDeck(e.currentTarget);
            }}
            onClickCapture={(e) => {
              if (swiped.current && e.detail && (e.target as Element).closest(".expand"))
                e.stopPropagation();
              swiped.current = false;
            }}
          >
            <Crystals />
            <button className="turn left" aria-label="Предыдущий стиль" onClick={() => step(-1)}>
              <Icon name="left" />
            </button>
            <CardPreview
              stack
              art={art}
              previewArt={previewArt}
              model={model}
              assets={assets}
              report={report}
              invalid={current?.retry ? undefined : error}
            />

            <button className="turn right" aria-label="Следующий стиль" onClick={() => step(1)}>
              <Icon name="right" />
            </button>
          </div>
          <div className="caption" aria-live="polite" aria-atomic="true">
            {templates[model.style].name}
            <small>
              {model.style + 1} / {templates.length}
            </small>
          </div>
        </div>
        <aside className="inspector" aria-label="Настройки открытки">

          <div
            className="tools"
            data-active={tool}
            role="group"
            aria-label="Инструменты"
          >
            {tools.map(([name, icon], i) => (
              <button
                key={icon}
                aria-controls={"section-" + i}
                aria-pressed={tool === i}
                onClick={() => navigate(i)}
              >
                <Icon name={icon} />
                {name}
              </button>
            ))}
          </div>
          {desktop && tutorial}
          <div
            id="panel"
            tabIndex={-1}
            ref={panel}
            onScroll={trackScroll}
            onWheel={interruptScroll}
            onPointerDown={interruptScroll}
            onKeyDown={interruptScroll}
            onFocus={(e) => {
              const section = e.target.closest("section");
              if (section) setTool(Array.from(e.currentTarget.children).indexOf(section));
            }}
          >
            <section id="section-0" className={expanded ? "expanded" : ""}>
              <Roulette key={resetId} model={model} patch={patch} assets={assets} preview={previewGreeting}
                error={previewError} clear={() => setPreviewError("")} />
              <Styles
                format={model.format}
                selected={model.style}
                assets={assets}
                choose={choose}
                desktop={desktop}
              />
              {desktop && (
                <button
                  className="moreStyles"
                  aria-expanded={expanded}
                  onClick={() => {
                    if (expanded) panel.current!.scrollTop = 0;
                    setExpanded(!expanded);
                  }}
                >
                  {expanded ? "Свернуть" : `Все ${templates.length} стилей`}
                  <Icon name="down" />
                </button>
              )}
            </section>
            <section id="section-1" className="wishes">
              <div className="wishHead">
                <h2 id="wish">Текст</h2>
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
                            ?.animate(
                              [{ transform: "rotate(0deg)" }, { transform: "rotate(180deg)" }],
                              {
                                duration: 215,
                                easing: "ease-out",
                              },
                            );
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
              <div className="sizeControl">
                <label htmlFor="textScale">Размер текста</label>
                <input type="range" min={70} max={140} step={5} id="textScale"
                  value={model.textScale} aria-valuetext={model.textScale + "%"}
                  onChange={(e) => patch({ textScale: e.currentTarget.valueAsNumber })} />
                <button type="button" aria-label="Вернуть размер текста 100%" title="Вернуть 100%"
                  onClick={() => patch({ textScale: 100 })}>{model.textScale}%</button>
              </div>
            </section>

            <section id="section-2" className="personal" aria-label="Персонализировать">
              <h2>Подпись</h2>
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
              <button type="button" className="creditToggle" role="switch"
                aria-checked={model.showCredit} aria-label="Подпись Студсовета"
                onClick={() => patch({ showCredit: !model.showCredit })}>
                <span className="creditCopy">
                  <strong>Подпись Студсовета</strong>
                  <small>Показывать на открытке</small>
                </span>
                <span className="creditTrack" aria-hidden="true"><i /></span>
              </button>
            </section>
            <section id="section-3">
              <h2>Формат открытки</h2>
              <div className="formats" role="group" aria-label="Формат открытки">
                {(Object.keys(formats) as Format[]).map((format) => (
                  <button
                    key={format}
                    aria-label={formats[format].name}
                    aria-pressed={format === model.format}
                    onClick={() => patch({ format })}
                    title={"1080 × " + formats[format].height}
                  >
                    <span
                      className="ratio"
                      style={{ aspectRatio: "1080/" + formats[format].height }}
                      aria-hidden="true"
                    />
                    <strong>
                      {format === "post" ? "Пост" : format === "square" ? "Квадрат" : "Stories"}
                    </strong>
                    <small>{formats[format].ratio}</small>
                    <small>1080 × {formats[format].height}</small>
                  </button>
                ))}
              </div>
            </section>
          </div>
        </aside>
        <Actions
          model={model}
          file={current?.file}
          error={error}
          retry={
            failed ? reload : artFailed ? retryArt : current?.retry ? () => setModel((prev) => ({ ...prev })) : undefined
          }
          compact
        />
      </div>
      <dialog className="confirmation" ref={confirm} aria-labelledby="reset-title">
        <h2 id="reset-title">Сбросить открытку?</h2>
        <p>Стиль, формат, текст, подпись и настройки подарка вернутся к исходным значениям.</p>
        <form method="dialog">
          <button>Отмена</button>
          <button
            onClick={() => {
              followTheme.current = true;
              resetRoll(n => n + 1);
              setModel({ ...initial });
              setTool(0);
              setExpanded(false);
              interruptScroll();
              panel.current?.scrollTo({ top: 0, behavior: "instant" });
              collapse();
            }}
          >
            Сбросить
          </button>
        </form>
      </dialog>
    </main>
  );
}
