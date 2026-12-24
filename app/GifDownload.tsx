import { useEffect, useRef, useState } from "react";
import type { Model } from "../lib/cards/model";
import { Icon } from "./icons";

export function GifDownload({ model, compact, disabled, video = false }: {
  model: Model; compact?: boolean; disabled?: boolean; video?: boolean;
}) {
  // The editor recreates the model while switching focus. Only edits invalidate a file.
  const format = video ? "MP4" : "GIF";
  const label = "Сохранить " + format;
  const audio = video && (!model.gift || model.gift.effect === "fireworks");
  const caption = label + (audio ? " со звуком" : video ? " без звука" : "");
  const key = JSON.stringify(model);
  const job = useRef<AbortController | null>(null);
  const [state, setState] = useState<{ key: string; progress?: number; href?: string; failed?: string }>();
  const current = state?.key === key ? state : undefined;
  const href = current?.href;
  useEffect(() => () => {
    job.current?.abort();
    job.current = null;
    if (href) window.setTimeout(() => URL.revokeObjectURL(href), 10000);
  }, [key, href]);

  function download(url: string) {
    const a = document.createElement("a");
    a.href = url;
    a.download = "fmgu-newyear-2027." + format.toLowerCase();
    a.click();
  }
  async function save() {
    if (href) return download(href);
    if (job.current) return;
    const controller = new AbortController();
    job.current = controller;
    const { signal } = controller;
    const update = (progress: number) => {
      if (!signal.aborted) setState({ key, progress });
    };
    update(0);
    try {
      const make = video ? (await import("../lib/cards/video")).makeVideo : (await import("../lib/cards/gif")).makeGif;
      if (signal.aborted) return;
      const blob = await make(model, signal, update);
      if (signal.aborted) return;
      const url = URL.createObjectURL(blob);
      setState({ key, href: url });
      download(url);
    } catch (error) {
      if (!signal.aborted) setState({ key, failed: error instanceof Error && error.message === "unsupported"
        ? "Этот браузер не записывает MP4. Сохрани GIF или открой в другом браузере."
        : error instanceof Error && error.message === "hidden"
          ? "Запись остановилась. Запусти её снова и оставь вкладку открытой."
          : "Не удалось собрать " + format + ". Проверь соединение и попробуй ещё раз." });
    } finally {
      if (job.current === controller) job.current = null;
    }
  }

  const busy = current?.progress !== undefined;
  return <>
    <button type="button" className="gifSave" aria-label={caption} title={caption}
      disabled={disabled || busy} aria-busy={busy} onClick={save}>
      {!compact && <Icon name="save" />}
      {busy ? (compact ? "" : "Собираем " + format + "… ") + current.progress + "%" : compact ? format : caption}
    </button>
    {video && busy && <p className="gifStatus" role="status">Оставь вкладку открытой до конца записи.</p>}
    {(href || current?.failed) && <p className="gifStatus" role={href ? "status" : "alert"}>
      {href ? <>{format} готов. <a href={href} target="_blank" rel="noopener noreferrer">Открыть {format}</a></>
        : current?.failed}
    </p>}
  </>;
}
