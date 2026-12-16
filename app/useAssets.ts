import { useEffect, useState } from "react";
import { loadAssets, loadArt, cachedArt, type Artwork, type Assets } from "../lib/cards/assets";
import { templates } from "../lib/cards/templates";

export function useAssets(style?: number, preload = false) {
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
    if (preload && !cachedArt(style)) {
      loadArt(style, true, "high").then((art) => {
        if (active) setPreview({ style, art });
      }).catch(() => {});
    }
    const fetchFull = () => {
      loadArt(style, false, "high")
        .then((art) => {
          if (active) setLayer({ style, attempt: artAttempt, art });
        })
        .catch(() => {
          if (active) setLayer({ style, attempt: artAttempt });
        });
    };
    // Avoid starting a full download for every intermediate card during a flick.
    const timer = window.setTimeout(fetchFull, preload && !cachedArt(style) ? 120 : 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [style, artAttempt, preload]);

  const current = layer && layer.style === style && layer.attempt === artAttempt ? layer : undefined;
  const ready = style === undefined ? undefined : cachedArt(style);
  const art = current?.art ?? ready;
  const previewArt = style === undefined ? undefined :
    cachedArt(style, true) ?? (preview?.style === style ? preview.art : undefined);

  // The entire compressed preview collection is only about 248 KB.
  // Warm previews before speculative full artwork. Cancel the queue on navigation.
  useEffect(() => {
    if (!preload || style === undefined || !assets || (!art && !previewArt)) return;
    const connection = (navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }).connection;
    if (connection?.saveData) return;
    const slow = /(^|-)2g$/.test(connection?.effectiveType ?? "");
    const count = templates.length;
    const order = Array.from(new Set(
      Array.from({ length: count }, (_, i) => i + 1)
        .flatMap((distance) => [(style + distance) % count, (style - distance + count) % count]),
    )).filter((index) => index !== style);
    const jobs = (slow ? order.slice(0, 2) : order).map((index) => ({ index, small: true }));
    // Full images only for the two neighbours, and only after the active full card.
    if (art && !slow) jobs.push(...order.slice(0, 2).map((index) => ({ index, small: false })));
    let active = true;
    let timer: number;
    let cursor = 0;
    async function next() {
      if (!active) return;
      while (cursor < jobs.length && cachedArt(jobs[cursor].index, jobs[cursor].small)) cursor++;
      if (cursor >= jobs.length) return;
      const job = jobs[cursor++];
      try { await loadArt(job.index, job.small, "low"); } catch {}
      if (active) timer = window.setTimeout(next, 35);
    }
    timer = window.setTimeout(next, 150);
    return () => { active = false; clearTimeout(timer); };
  }, [preload, style, art, previewArt, assets]);

  return {
    art, previewArt,
    artFailed: !!current && !current.art && !ready,
    retryArt: () => retryArt((n) => n + 1),
    assets, failed,
    reload: () => { setFailed(false); setAttempt((n) => n + 1); },
  };
}
