import { useEffect, useRef, useState } from "react";
import type { Model } from "../lib/cards/model";
import { Icon } from "./icons";

export function GifDownload({ model, compact, disabled }: {
  model: Model; compact?: boolean; disabled?: boolean;
}) {
  // The editor recreates the model while switching focus. Only edits invalidate a file.
  const key = JSON.stringify(model);
  const job = useRef<AbortController | null>(null);
  const [state, setState] = useState<{ key: string; progress?: number; href?: string; failed?: boolean }>();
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
    a.download = "fmgu-newyear-2027.gif";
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
      const { makeGif } = await import("../lib/cards/gif");
      if (signal.aborted) return;
      const blob = await makeGif(model, signal, update);
      if (signal.aborted) return;
      const url = URL.createObjectURL(blob);
      setState({ key, href: url });
      download(url);
    } catch {
      if (!signal.aborted) setState({ key, failed: true });
    } finally {
      if (job.current === controller) job.current = null;
    }
  }

  const busy = current?.progress !== undefined;
  return <>
    <button type="button" className="gifSave" aria-label="Сохранить GIF" title="Сохранить GIF"
      disabled={disabled || busy} aria-busy={busy} onClick={save}>
      {!compact && <Icon name="save" />}
      {busy ? (compact ? "" : "Собираем GIF… ") + current.progress + "%" : compact ? "GIF" : "Сохранить GIF"}
    </button>
    {(href || current?.failed) && <p className="gifStatus" role={href ? "status" : "alert"}>
      {href ? <>GIF готов. <a href={href} target="_blank" rel="noopener noreferrer">Открыть GIF</a></>
        : "Не удалось собрать GIF. Проверь текст и загрузку иллюстраций, затем повтори."}
    </p>}
  </>;
}
