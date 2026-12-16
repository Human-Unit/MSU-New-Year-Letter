import { useState, useEffect, useRef } from "react";
import { canShare } from "../lib/cards/export";
import { createLink, socialLinks } from "../lib/cards/link";
import { message, type Model } from "../lib/cards/model";
import { Icon } from "./icons";

export function Actions({
  file,
  model,
  original,
  compact,
  studioLink,
  reset,
  error,
  retry,
}: {
  file?: File;
  model: Model;
  original?: string;
  compact?: boolean;
  studioLink?: () => Promise<string>;
  reset?: () => void;
  error?: string;
  retry?: () => void;
}) {
  const [notice, setNotice] = useState<{ file: File; message: string }>();
  const [url, setUrl] = useState<{ file: File; href: string }>();
  const current = url?.file === file ? url?.href : undefined;
  const status = notice?.file === file ? notice?.message : undefined;
  useEffect(() => {
    if (!file) return;
    const href = URL.createObjectURL(file);
    const frame = requestAnimationFrame(() => setUrl({ file, href }));
    return () => {
      cancelAnimationFrame(frame);
      window.setTimeout(() => URL.revokeObjectURL(href), 10000);
    };
  }, [file]);

  const [open, setOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<{ file: File; url: Promise<string> }>();
  function download(keepOpen = false) {
    if (!current || !file) return;
    const link = document.createElement("a");
    link.href = current;
    link.download = file.name;
    link.click();
    setNotice({ file, message: "Если файл не скачался, открой PNG и сохрани изображение." });
    if (!keepOpen) setOpen(false);
  }
  return (
    <>
      <div className="dock">
        <fieldset className="actions" disabled={!current} aria-label="Экспорт открытки">
          <button
            className="primary"
            aria-label={compact ? "Сохранить открытку" : undefined}
            onClick={() => download()}
          >
            <Icon name="save" />
            {!current && !error ? "Готовим PNG…" : compact ? "Сохранить" : "Сохранить открытку"}
          </button>
          <button
            className="secondary"
            aria-label="Поделиться"
            onClick={() => {
              if (!file) return;
              if (snapshot?.file !== file)
                setSnapshot({
                  file,
                  url: original
                    ? Promise.resolve(original)
                    : (studioLink ? studioLink() : createLink(model, location.origin)).catch(
                        () => "",
                      ),
                });
              setOpen(true);
            }}
          >
            <Icon name="share" />
            <span>Поделиться</span>
          </button>
        </fieldset>
        {reset && (
          <button className="reset" aria-label="Сбросить" title="Сбросить" onClick={reset}>
            <Icon name="reset" />
          </button>
        )}
        <div id="status" role="status" className={error ? "error" : "notice"}>
          {error || status}
          {status && current && (
            <>
              {" "}
              <a href={current} target="_blank" rel="noopener noreferrer">
                Открыть PNG
              </a>
            </>
          )}
          {retry && <button onClick={retry}>Повторить</button>}
        </div>
      </div>
      {open && file && snapshot?.file === file && (
        <ShareMenu
          model={model}
          file={file}
          studio={!!studioLink}
          link={snapshot.url}
          imageUrl={current!}
          download={download}
          close={() => setOpen(false)}
        />
      )}
    </>
  );
}

function ShareMenu({
  studio,
  model,
  file,
  link,
  imageUrl,
  download,
  close,
}: {
  model: Model;
  file: File;
  studio: boolean;
  link: Promise<string>;
  imageUrl: string;
  download: (keepOpen?: boolean) => void;
  close: () => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [url, setUrl] = useState<string>();
  const [info, setInfo] = useState("");
  const [manual, setManual] = useState("");
  const [fallback, setFallback] = useState(false);
  const [sharing, setSharing] = useState(false);
  useEffect(() => {
    const dialog = modal.current!;
    dialog.showModal();
    let active = true;
    link.then((value) => {
      if (active) setUrl(value);
    });
    return () => {
      active = false;
      dialog.close();
    };
  }, [link]);
  useEffect(() => {
    if (info) modal.current?.querySelector(".feedback")?.scrollIntoView({ block: "nearest" });
  }, [info]);
  async function copy(text: string, success: string) {
    try {
      await navigator.clipboard.writeText(text);
      setManual("");
      setInfo(success);
    } catch {
      setManual(text);
      setInfo("Выдели и скопируй вручную.");
    }
  }
  async function instagramShare() {
    setInfo("");
    setManual("");
    setFallback(false);
    if (!canShare(file)) {
      download(true);
      setFallback(true);
      return;
    }
    setSharing(true);
    try {
      // The current PNG is already available. Call share before any awaited work.
      await navigator.share({ files: [file] });
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
      setInfo("Не удалось открыть меню отправки.");
      setFallback(true);
    } finally {
      setSharing(false);
    }
  }
  const links = url ? socialLinks(url, studio ? "" : message(model)) : null;
  return (
    <dialog
      ref={modal}
      className="shareMenu"
      aria-labelledby="share-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === modal.current) close();
      }}
    >
      <div className="shareInner">
        <div className="shareTop">
          <h2 id="share-title">Поделиться открыткой</h2>
          <button onClick={close} aria-label="Закрыть">
            <Icon name="close" />
          </button>
        </div>
        <p className="privacy">
          {url === undefined
            ? "Готовим ссылку…"
            : url
              ? "Любой с полной ссылкой сможет открыть открытку."
              : studio
                ? "Для фото и больших композиций используй PNG. Сохрани изображение или отправь его через системное меню."
                : "Не удалось создать ссылку. Открой сайт через HTTPS или отправь PNG."}
        </p>
        <div className="networks">
          {(["Telegram", "WhatsApp", "Instagram", "Facebook"] as const).map((network) =>
            network === "Instagram" ? (
              <button key={network} disabled={sharing} onClick={instagramShare}>
                <Icon name={network} />
                {network}
              </button>
            ) : (
              <a
                key={network}
                href={links?.[network]}
                aria-disabled={!links}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Icon name={network} />
                {network}
              </a>
            ),
          )}
        </div>
        {fallback && (
          <div className="igHelp">
            <p>Сохрани PNG и выбери его в Instagram для публикации.</p>
            <div className="igActions">
              <a href={imageUrl} target="_blank" rel="noopener noreferrer">
                Открыть PNG
              </a>
              <a href="https://www.instagram.com/" target="_blank" rel="noopener noreferrer">
                Открыть Instagram
              </a>
            </div>
          </div>
        )}
        <div className="shareList">
          <button disabled={!url} onClick={() => copy(url!, "Ссылка скопирована")}>
            <Icon name="link" />
            Скопировать ссылку
          </button>
          <button onClick={() => download()}>
            <Icon name="save" />
            {studio ? "Сохранить изображение" : "Сохранить открытку"}
          </button>
          {studio && message(model).trim() && (
            <button onClick={() => copy(message(model), "Текст скопирован")}>
              <Icon name="text" />
              Скопировать текст публикации
            </button>
          )}
          {studio && canShare(file) && (
            <button onClick={instagramShare}>
              <Icon name="share" />
              Системное меню (PNG)
            </button>
          )}
        </div>
        <p role="status" className="feedback">
          {info}
        </p>
        {manual && (
          <textarea
            readOnly
            aria-label="Для копирования"
            value={manual}
            onFocus={(e) => e.target.select()}
            ref={(el) => {
              el?.focus();
            }}
          />
        )}
      </div>
    </dialog>
  );
}
