import { SaveMenu, SaveOptions } from "./SaveMenu";
import { useState, useEffect, useRef } from "react";
import { canShare } from "../lib/cards/export";
import { shareCard } from "../lib/cards/share-card";
import { socialLinks } from "../lib/cards/link";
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
  const [saving, setSaving] = useState<File>();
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
    setSaving(undefined);
    setOpen(false);
  }
  return (
    <>
      <div className="dock">
        <fieldset className="actions" disabled={!current} aria-label="Экспорт открытки">
          <button className="primary" aria-label="Сохранить открытку" aria-haspopup={studioLink ? undefined : "dialog"}
            onClick={studioLink ? download : () => setSaving(file)}>
            <span aria-hidden="true" ref={burst} className="savedSpark">
              ✦ ˚ ✧
            </span>
            <Icon name="save" />
            {compact ? "Сохранить" : "Сохранить открытку"}
          </button>
          <button
            className="secondary"
            aria-label="Поделиться"
            onClick={() => {
              if (!file) return;
              if (snapshot?.file !== file)
                setSnapshot({
                  file,
                  url: (studioLink
                    ? (original ? Promise.resolve(original) : studioLink())
                    : shareCard(model, location.origin, original)).catch(() => original ?? ""),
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
      {file && saving === file && <SaveMenu model={model} download={download} close={() => setSaving(undefined)} />}
      {open && file && snapshot?.file === file && (
        <ShareMenu
          model={model}
          file={file}
          studio={!!studioLink}
          original={original}
          link={snapshot.url}
          download={download}
          close={() => setOpen(false)}
        />
      )}
    </>
  );
}

export function ShareMenu({
  model,
  file,
  studio,
  original,
  link,
  download,
  close,
}: {
  model: Model;
  file?: File;
  studio: boolean;
  original?: string;
  link: Promise<string>;
  download?: () => void;
  close: () => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [url, setUrl] = useState<string>();
  const [info, setInfo] = useState("");
  const [manual, setManual] = useState("");
  const [instagram, setInstagram] = useState(false);
  const sendFile = !!file && canShare(file);
  const instantPhoto = sendFile && !model.roulette && !model.gift?.midnight && !model.gift?.envelope;
  const sendUrl = !!url && typeof navigator.share === "function" && (!sendFile || !!model.gift || !!model.roulette);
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
  async function share(asFile: boolean) {
    setInfo("");
    setManual("");
    try {
      if (asFile && file) await navigator.share({ files: [file] });
      else if (sendUrl) await navigator.share({ url });
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
      setInfo(asFile
        ? "Не удалось передать фото. Сохрани его и выбери из галереи."
        : "Не удалось поделиться. Скопируй ссылку.");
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
          <h2 id="share-title">{model.roulette ? "Поделиться рулеткой" : "Поделиться открыткой"}</h2>
          <button onClick={close} aria-label="Закрыть">
            <Icon name="close" />
          </button>
        </div>
        <p className="privacy" hidden={instagram}>
          {url === undefined
            ? "Готовим ссылку…"
            : url
              ? (!original && url.startsWith(location.origin + "/s/") ? "Ссылка будет действовать 30 дней. "
                : model.roulette && !url.startsWith(location.origin + "/s/")
                  ? "Используется полная ссылка. При отправке проверь, что она скопирована целиком. " : "")
                + "Открытку увидит каждый, у кого есть полная ссылка. В превью ссылки имён и личного текста нет."
              : model.roulette ? "Не удалось создать ссылку. Проверь HTTPS или сократи поздравления." : studio
                ? "Для фото и больших композиций используй PNG. Если ссылка недоступна, сохрани изображение или отправь его через системное меню."
                : "Не удалось создать ссылку. Открой сайт через HTTPS или отправь PNG."}
        </p>
        {model.gift && !instagram && <p className="privacy">Для открытия с эффектами отправь ссылку. Файлы можно посмотреть сразу.</p>}
        <div className="networks">
          {(["Telegram", "WhatsApp", "Instagram", "Facebook"] as const).map((network) =>
            network === "Instagram" ? (
              <button
                key={network}
                aria-expanded={instagram}
                title={instantPhoto && !instagram ? "Открыть меню телефона с фото" : undefined}
                onClick={() => {
                  setInstagram(!instagram);
                  setInfo("");
                  setManual("");
                  // Invoke native sharing within the tap, even if the link is still loading.
                  if (!instagram && instantPhoto) void share(true);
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
          <section className="igHelp" aria-label="Истории Instagram">
            <h3>В историю Instagram</h3>
            <p>{sendFile || (!studio && !!navigator.share)
              ? "Выбери Instagram → «Истории» в меню телефона. Если доступны только сообщения, сохрани файл и добавь его в историю из галереи."
              : "Сохрани файл на телефон и выбери его в Instagram при создании истории."}</p>
            {(model.gift?.midnight || model.gift?.envelope) && <p>Файл сразу покажет открытку. Для таймера или конверта добавь ссылку стикером «Ссылка».</p>}
            {sendFile && <button className="shareFile" onClick={() => share(true)}>
              <Icon name="share" />{model.roulette ? "Поделиться финальным фото" : "Поделиться фото"}
            </button>}
          </section>
        )}
        <div className="shareList" hidden={instagram && !studio && !model.gift?.midnight && !model.gift?.envelope}>
          <button disabled={!url} onClick={() => copy(url!, "Ссылка скопирована")}>
            <Icon name="link" />
            Скопировать ссылку
          </button>
          {studio && download && <button onClick={download}>
            <Icon name="save" />
            Сохранить изображение
          </button>}
          <button
            hidden={instagram}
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
          {sendUrl && !instagram && <button onClick={() => share(false)}>
            <Icon name="share" />Системное меню (ссылка)
          </button>}
          {sendFile && !instagram && <button onClick={() => share(true)}>
            <Icon name="share" />Системное меню (PNG)
          </button>}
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
        {!studio && <SaveOptions model={model} download={download} instagram={instagram} />}
      </div>
    </dialog>
  );
}
