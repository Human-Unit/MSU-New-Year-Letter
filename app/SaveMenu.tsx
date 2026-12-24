import { useEffect, useRef, useState } from "react";
import { effectLabels, formats, type Model } from "../lib/cards/model";
import { canShare } from "../lib/cards/export";
import { Icon } from "./icons";
import "./save.css";

type Props = { model: Model; download?: () => void };

export function SaveMenu({ model, download, close }: Props & { close: () => void }) {
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = modal.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog className="shareMenu saveMenu" ref={modal} aria-labelledby="save-title" onCancel={close}
      onClick={event => { if (event.target === modal.current) close(); }}>
      <div className="shareInner">
        <div className="shareTop">
          <h2 id="save-title">{model.roulette ? "Сохранить рулетку" : "Сохранить открытку"}</h2>
          <button aria-label="Закрыть" onClick={close}><Icon name="close" /></button>
        </div>
        <SaveOptions model={model} download={download} />
        {(model.gift?.envelope || model.gift?.midnight) && <p className="privacy">
          Конверт и таймер работают только по ссылке.
        </p>}
      </div>
    </dialog>
  );
}

type Format = "MP4" | "GIF";
type Job = { format: Format; file?: File; progress?: number; href?: string; failed?: string };

// Keep sharing on a fresh click. A video takes longer to encode than the
// browser's transient user activation lasts.
function ShareFile({ file, label }: { file: File; label: string }) {
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);
  async function send() {
    setPending(true);
    setFailed(false);
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) setFailed(true);
    } finally {
      setPending(false);
    }
  }
  return <>
    <button className="shareFile" disabled={pending} onClick={send}>
      <Icon name="share" />{label}
    </button>
    {failed && <p className="fileError" role="alert">Не удалось передать файл. Сохрани его и выбери вручную в приложении.</p>}
  </>;
}

export function SaveOptions({ model, download, instagram = false }: Props & { instagram?: boolean }) {
  const [sound, setSound] = useState(true);
  const [job, setJob] = useState<Job>();
  const controller = useRef<AbortController | null>(null);
  const feedback = useRef<HTMLDivElement>(null);
  const href = job?.href;
  const busy = job?.progress !== undefined;
  const readyVideo = job?.format === "MP4" && job.file;
  const shareVideo = readyVideo && canShare(readyVideo);
  const prepare = instagram && !!navigator.share && !readyVideo;
  const sendStory = instagram && shareVideo && readyVideo;
  useEffect(() => {
    feedback.current?.scrollIntoView({ block: "nearest" });
  }, [busy]);
  const effect = effectLabels[model.gift?.effect ?? "fireworks"];
  const height = formats[model.format].height;
  useEffect(() => () => {
    controller.current?.abort();
    controller.current = null;
  }, []);
  useEffect(() => () => {
    if (href) window.setTimeout(() => URL.revokeObjectURL(href), 10000);
  }, [href]);

  function saveFile(url: string, format: Format) {
    const a = document.createElement("a");
    a.href = url;
    a.download = "fmgu-newyear-2027." + format.toLowerCase();
    a.click();
  }

  async function save(format: Format) {
    if (controller.current) return;
    if (href && job?.format === format) return saveFile(href, format);
    const request = new AbortController();
    controller.current = request;
    const { signal } = request;
    const update = (progress: number) => {
      if (!signal.aborted) setJob({ format, progress });
    };
    update(0);
    try {
      const blob = format === "MP4"
        ? await (await import("../lib/cards/video")).makeVideo(model, signal, update, sound)
        : await (await import("../lib/cards/gif")).makeGif(model, signal, update);
      if (signal.aborted) return;
      const file = new File([blob], "fmgu-newyear-2027." + format.toLowerCase(), { type: blob.type });
      const url = URL.createObjectURL(file);
      setJob({ format, href: url, file });
      if (!instagram || !navigator.share) saveFile(url, format);
    } catch (error) {
      if (signal.aborted) return;
      // Stop the parallel artwork load before its progress can replace this error.
      request.abort();
      const reason = error instanceof Error && error.message;
      const failed = reason === "unsupported"
        ? "Этот браузер не записывает MP4. Попробуй другой браузер."
        : reason === "audio"
          ? "Звук недоступен. Попробуй снова или выключи звук для видео."
          : reason === "hidden"
            ? "Запись прервалась. Оставь вкладку открытой и попробуй снова."
            : "Не удалось сохранить " + format + ". Проверь соединение и попробуй снова.";
      setJob({ format, failed });
    } finally {
      if (controller.current === request) controller.current = null;
    }
  }

  return <div className="saveOptions">
    <div className="saveVideo">
      {sendStory ? <ShareFile file={sendStory} label="Поделиться видео" /> :
      <button className="saveRow" aria-label={(prepare ? "Подготовить MP4 " : "Сохранить MP4 ") + (sound ? "со звуком" : "без звука")}
        onClick={() => save("MP4")} disabled={busy}>
        <Icon name="video" />
        <span>{prepare ? "Подготовить видео" : instagram ? "Сохранить видео" : "Видео MP4"}<small>{effect} · {sound ? "со звуком" : "без звука"}</small></span>
        {!prepare && <Icon name="save" />}
      </button>}
      <button className="saveSound" role="switch" aria-checked={sound} aria-label="Звук в видео"
        disabled={busy} onClick={() => { setSound(!sound); if (job?.format === "MP4") setJob(undefined); }}>
        <Icon name={sound ? "volume" : "muted"} /><span>Звук</span><i aria-hidden="true" />
      </button>
    </div>
    {sendStory ? <button className="saveRow" onClick={() => save("MP4")}>
      <Icon name="video" />
      <span>Сохранить видео<small>{effect} · {sound ? "со звуком" : "без звука"}</small></span>
      <Icon name="save" />
    </button> : readyVideo && (shareVideo
      ? <ShareFile file={readyVideo} label="Поделиться видео" />
      : instagram && !!navigator.share && <p className="fileError">Браузер не передаёт видео. Сохрани MP4 и выбери его в Instagram.</p>)}
    {download && <button className="saveRow" aria-label="Сохранить изображение" disabled={busy} onClick={download}>
      <Icon name="image" />
      <span>{instagram ? "Сохранить фото" : "Фото PNG"}<small>{model.roulette ? "Финальная открытка" : "1080 × " + height + " px"}</small></span>
      <Icon name="save" />
    </button>}
    {!instagram && <button className="saveRow" aria-label="Сохранить GIF" disabled={busy} onClick={() => save("GIF")}>
      <Icon name="repeat" /><span>Анимация GIF<small>Без звука · по кругу</small></span>
      <Icon name="save" />
    </button>}
    {job && !(instagram && job.format === "GIF") && <div ref={feedback} className="saveFeedback" role={job.failed ? "alert" : "status"}>
      {busy ? <>
        <strong>{prepare ? "Готовим" : "Сохраняем"} {job.format} · {job.progress}%</strong>
        <progress aria-label="Сохранение" value={job.progress} max={100} />
        Оставь это окно открытым
      </> : href ? <>{job.format} готов. <a href={href} target="_blank" rel="noopener noreferrer">Открыть {job.format}</a></> : job.failed}
    </div>}
  </div>;
}
