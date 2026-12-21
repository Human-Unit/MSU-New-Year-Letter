import { useState, useEffect, useRef } from "react";
import { canShare } from "../lib/cards/export";
import { createLink, socialLinks } from "../lib/cards/link";
import { shortId, splitShortCard } from "../lib/cards/short-parts";
import { message, type Model } from "../lib/cards/model";
import { Icon } from "./icons";

export function Actions({
  file,
  model,
  original,
  studioLink,
  compact,
  error,
  retry,
}: {
  file?: File;
  model: Model;
  original?: string;
  studioLink?: () => Promise<string>;
  compact?: boolean;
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
  const burst = useRef<HTMLSpanElement>(null);
  function download() {
    if (!current || !file) return;
    const link = document.createElement("a");
    link.href = current;
    link.download = file.name;
    link.click();
    const spark = burst.current;
    if (
      spark &&
      !spark.closest("[data-still]") &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      spark.getAnimations().forEach((a) => a.cancel());
      spark.animate(
        [
          { transform: "translateY(0) scale(.6)", opacity: 0 },
          { opacity: 1, offset: 0.3 },
          { transform: "translateY(-24px) scale(1.12)", opacity: 0 },
        ],
        { duration: 620, easing: "ease-out" },
      );
    }
    setNotice({
      file,
      message: "PNG готов. Если файл не скачался, открой PNG и сохрани изображение.",
    });
    setOpen(false);
  }
  return (
    <>
      <div className="dock">
        <fieldset className="actions" disabled={!current} aria-label="Экспорт открытки">
          <button className="primary" aria-label="Сохранить открытку" onClick={download}>
            <span aria-hidden="true" ref={burst} className="savedSpark">
              ✦ ˚ ✧
            </span>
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
          download={download}
          close={() => setOpen(false)}
        />
      )}
    </>
  );
}

function ShareMenu({
  model,
  file,
  studio,
  link,
  download,
  close,
}: {
  model: Model;
  file: File;
  studio: boolean;
  link: Promise<string>;
  download: () => void;
  close: () => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [url, setUrl] = useState<string>();
  const [info, setInfo] = useState("");
  const [manual, setManual] = useState("");
  const [instagram, setInstagram] = useState(false);
  const [shortEnabled, setShortEnabled] = useState(false);
  const [shortResult, setShortResult] = useState<{ url: string; expiresAt: string }>();
  const [shortBusy, setShortBusy] = useState(false);
  const shortPending = useRef(false);
  const parts = !studio && url ? splitShortCard(url, location.origin) : undefined;
  useEffect(() => {
    if (studio) return;
    const controller = new AbortController();
    fetch("/api/short-card", { signal: controller.signal, cache: "no-store" })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => { if (data?.enabled === true && !controller.signal.aborted) setShortEnabled(true); })
      .catch(() => {});
    return () => controller.abort();
  }, [studio]);

  async function createTemporaryLink() {
    if (!parts || shortPending.current || shortResult) return;
    shortPending.current = true;
    setShortBusy(true);
    setInfo("");
    try {
      const response = await fetch("/api/short-card", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parts.remote), signal: AbortSignal.timeout(6500),
      });
      if (response.status === 429) {
        setInfo("Достигнут лимит временных ссылок. Попробуйте позже или скопируйте обычную ссылку.");
        return;
      }
      if (!response.ok) throw Error();
      const data = await response.json();
      if (typeof data.id !== "string" || !shortId.test(data.id) || typeof data.expiresAt !== "string"
          || !Number.isFinite(Date.parse(data.expiresAt))) throw Error();
      const next = new URL("/s/" + data.id, location.origin);
      next.hash = parts.prefix;
      setShortResult({ url: next.href, expiresAt: data.expiresAt });
    } catch {
      setInfo("Временная ссылка недоступна. Обычную ссылку можно скопировать ниже.");
    } finally { shortPending.current = false; setShortBusy(false); }
  }
  const sendFile = canShare(file);
  const sendUrl = !!url && typeof navigator.share === "function" && !sendFile;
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
  async function share() {
    setInfo("");
    setManual("");
    try {
      if (sendFile) await navigator.share({ files: [file] });
      else if (sendUrl) await navigator.share({ url });
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
      setInfo("Не удалось поделиться. Сохрани PNG или скопируй ссылку.");
    }
  }
  const links = url ? socialLinks(url) : null;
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
              ? "Открытку увидит каждый, у кого есть полная ссылка. В превью ссылки имён и личного текста нет."
              : studio
                ? "Для фото и больших композиций используй PNG. Если ссылка недоступна, сохрани изображение или отправь его через системное меню."
                : "Не удалось создать ссылку. Открой сайт через HTTPS или отправь PNG."}
        </p>
        <div className="networks">
          {(["Telegram", "WhatsApp", "Instagram", "Facebook"] as const).map((network) =>
            network === "Instagram" ? (
              <button
                key={network}
                aria-expanded={instagram}
                onClick={() => {
                  setInstagram(!instagram);
                  setInfo("");
                  setManual("");
                }}
              >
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
        {instagram && (
          <p className="igHelp">
            Сохрани PNG и выбери его в Instagram при создании истории или поста.
            {sendFile ? " Можно также выбрать Instagram в системном меню, если он доступен." : ""}
          </p>
        )}
        <div className="shareList">
          {shortEnabled && parts && (!shortResult ? (
            <>
              <p className="privacy">Временная ссылка действует не более 30 дней. На сервере хранится только часть зашифрованной открытки без ключа. Обычная ссылка не истекает.</p>
              <button disabled={shortBusy} onClick={createTemporaryLink}>
                <Icon name="link" />
                {shortBusy ? "Готовим временную ссылку…" : "Создать временную ссылку"}
              </button>
            </>
          ) : (
            <>
              <p className="privacy">Временная ссылка действует до <time dateTime={shortResult.expiresAt}>{new Intl.DateTimeFormat("ru", { dateStyle: "long", timeStyle: "short" }).format(new Date(shortResult.expiresAt))}</time>.</p>
              <button onClick={() => copy(shortResult.url, "Временная ссылка скопирована")}>
                <Icon name="link" />
                Скопировать временную ссылку
              </button>
            </>
          ))}
          <button disabled={!url} onClick={() => copy(url!, "Ссылка скопирована")}>
            <Icon name="link" />
            Скопировать ссылку
          </button>
          <button onClick={download}>
            <Icon name="save" />
            Сохранить изображение
          </button>
          <button
            disabled={studio && !message(model).trim()}
            onClick={() =>
              copy(
                [model.recipient, message(model), model.sender]
                  .filter((s) => s.trim())
                  .join("\n\n"),
                "Текст скопирован",
              )
            }
          >
            <Icon name="text" />
            Скопировать текст публикации
          </button>
          {(sendFile || sendUrl) && (
            <button onClick={share}>
              <Icon name="share" />
              Системное меню {sendFile ? "(PNG)" : "(ссылка)"}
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
