import { useEffect, useRef, useState } from "react";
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
  const fetchedInitialFull = useRef(false);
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
      fetchedInitialFull.current = true;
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
        .then((art) => {
          if (!active) return;
          setPreview({ style, art });
          // On first open, don't wait out the timer once the thumbnail is ready.
          // Keep the debounce for subsequent swipes through uncached designs.
          if (!fetchedInitialFull.current) fetchFull();
        })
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
    if (document.hidden || connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType ?? "")) return;
    // Warm only the neighbouring thumbnails. The style picker loads visible
    // thumbnails on demand; full-resolution layers belong to the chosen card.
    const n = templates.length;
    const jobs = [(style + 1) % n, (style - 1 + n) % n];
    let active = true;
    let timer: number;
    let cursor = 0;
    async function next() {
      if (!active || document.hidden) return;
      while (cursor < jobs.length && cachedArt(jobs[cursor], true)) cursor++;
      if (cursor >= jobs.length) return;
      const job = jobs[cursor++];
      try { await loadArt(job, true, "low"); } catch {}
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
