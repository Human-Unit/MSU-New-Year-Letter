import { useEffect, useState } from "react";
import { loadAssets, loadArt, cachedArt, type Artwork, type Assets } from "../lib/cards/assets";
import { templates } from "../lib/cards/templates";

export function useAssets(style?: number, warm = false) {
  const [assets, setAssets] = useState<Assets>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    loadAssets()
      .then((value) => { if (active) setAssets(value); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [attempt]);

  const [artAttempt, retryArt] = useState(0);
  const [layer, setLayer] = useState<{ style: number; attempt: number; art?: Artwork }>();
  const [preview, setPreview] = useState<{ style: number; art: Artwork }>();
  useEffect(() => {
    if (style === undefined) return;
    let active = true;
    let started = false;
    let timer: number | undefined;
    const fetchFull = () => {
      if (!active || started) return;
      started = true;
      clearTimeout(timer);
      loadArt(style, false, "high")
        .then((art) => { if (active) setLayer({ style, attempt: artAttempt, art }); })
        .catch(() => { if (active) setLayer({ style, attempt: artAttempt }); });
    };
    if (cachedArt(style)) fetchFull();
    else {
      // Give the lightweight card a head start. A slow or failed thumbnail
      // never delays the full request by more than 150 ms.
      timer = window.setTimeout(fetchFull, 150);
      loadArt(style, true, "high")
        .then((art) => { if (active) setPreview({ style, art }); })
        .catch(() => {});
      // Avoid heavy requests for intermediate styles in a rapid swipe.
    }
    return () => { active = false; clearTimeout(timer); };
  }, [style, artAttempt]);

  const current = layer && layer.style === style && layer.attempt === artAttempt ? layer : undefined;
  const ready = style === undefined ? undefined : cachedArt(style);
  const art = current?.art ?? ready;
  const previewArt = style === undefined ? undefined :
    cachedArt(style, true) ?? (preview?.style === style ? preview.art : undefined);

  useEffect(() => {
    if (!warm || style === undefined || !assets || !art) return;
    const connection = (navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }).connection;
    if (connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType ?? "")) return;
    const n = templates.length;
    const order = [...new Set(Array.from({ length: n - 1 }, (_, i) => i + 1)
      .flatMap((d) => [(style + d) % n, (style - d + n) % n]))];
    // After the active full card, warm all lightweight styles and just the
    // two adjacent full styles, one request group at a time.
    const jobs = [
      ...order.slice(0, 2).map((index) => ({ index, small: true })),
      ...order.slice(0, 2).map((index) => ({ index, small: false })),
      ...order.slice(2).map((index) => ({ index, small: true })),
    ];
    let active = true;
    let timer: number;
    let cursor = 0;
    async function next() {
      if (!active) return;
      while (cursor < jobs.length && cachedArt(jobs[cursor].index, jobs[cursor].small)) cursor++;
      if (cursor >= jobs.length) return;
      const job = jobs[cursor++];
      try { await loadArt(job.index, job.small, "low"); } catch {}
      if (active) timer = window.setTimeout(next, 45);
    }
    timer = window.setTimeout(next, 400);
    return () => { active = false; clearTimeout(timer); };
  }, [warm, style, assets, art]);

  return {
    art, previewArt,
    artFailed: !!current && !current.art && !ready,
    retryArt: () => retryArt((n) => n + 1),
    assets, failed,
    reload: () => { setFailed(false); setAttempt((n) => n + 1); },
  };
}
