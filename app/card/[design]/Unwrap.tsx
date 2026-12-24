import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { Gift } from "../../../lib/cards/model";
import "./unwrap.css";

const midnight = () => new Date(2027, 0, 1).getTime();

export function Unwrap({ gift, preview, reveal, effects }: {
  gift: Gift; preview: boolean; reveal: () => void; effects: boolean;
}) {
  const [seconds, setSeconds] = useState(() => gift.midnight ? Math.ceil((midnight() - Date.now()) / 1000) : 0);
  const [opening, setOpening] = useState(false);
  const start = useRef<number | null>(null);
  const dragged = useRef(false);
  const waiting = seconds > 0;
  useEffect(() => {
    if (!waiting) {
      if (!gift.envelope) reveal();
      return;
    }
    function tick() { setSeconds(Math.ceil((midnight() - Date.now()) / 1000)); }
    const timer = window.setInterval(tick, 500);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [waiting, gift.envelope, reveal]);
  useEffect(() => {
    if (!opening) return;
    const timer = window.setTimeout(reveal, 510);
    return () => clearTimeout(timer);
  }, [opening, reveal]);

  function open() {
    if (waiting || opening) return;
    if (!effects || matchMedia("(prefers-reduced-motion: reduce)").matches) reveal();
    else setOpening(true);
  }
  function drag(e: PointerEvent<HTMLButtonElement>) {
    if (start.current === null || waiting || opening) return;
    const progress = Math.min(1, Math.abs(e.clientX - start.current) / (e.currentTarget.offsetWidth * .43));
    e.currentTarget.style.setProperty("--tear", String(progress));
    if (progress > .1) dragged.current = true;
  }
  function release(e: PointerEvent<HTMLButtonElement>) {
    if (e.type === "pointerup" && start.current !== null &&
        Math.abs(e.clientX - start.current) >= e.currentTarget.offsetWidth * .43) open();
    start.current = null;
    e.currentTarget.style.removeProperty("--tear");
  }
  const units = [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24,
    Math.floor(seconds / 60) % 60, seconds % 60];
  return <div className="unwrap">
    <button className="letter" disabled={waiting} aria-label={waiting ? "Письмо до Нового года" : "Открыть конверт"}
      data-opening={opening || undefined}
      onPointerDown={e => {
        if (!e.isPrimary || e.button !== 0) return;
        dragged.current = false;
        start.current = e.clientX;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={drag} onPointerCancel={release} onPointerUp={release} onClick={e => { if (!dragged.current || e.detail === 0) open(); }}>
      <span className="letterInsert" aria-hidden="true"><span className="logo" />2027</span>
      <span className="letterPocket" aria-hidden="true" />
      <span className="tearLine" aria-hidden="true" />
    </button>
    {waiting ? <>
      <h2>До открытия подарка</h2>
      <div className="countdown" role="timer">
        {units.map((n, i) => <span key={i}>{String(n).padStart(2, "0")}<small>{["дн.", "ч.", "мин.", "сек."][i]}</small></span>)}
      </div>
      <p>1 января 2027 в 00:00 по твоему времени</p>
      {preview && <button className="jumpTime" onClick={() => setSeconds(0)}>Предпросмотр без ожидания</button>}
    </> : <p>Проведи по конверту или нажми на печать</p>}
  </div>;
}
