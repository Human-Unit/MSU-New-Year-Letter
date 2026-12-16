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
      .then((value) => {
        if (active) setAssets(value);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  const [artAttempt, retryArt] = useState(0);
  const [layer, setLayer] = useState<{ style: number; attempt: number; art?: Artwork }>();
  useEffect(() => {
    if (style === undefined) return;
    let active = true;
    loadArt(style)
      .then((art) => {
        if (active) setLayer({ style, attempt: artAttempt, art });
      })
      .catch(() => {
        if (active) setLayer({ style, attempt: artAttempt });
      });
    return () => {
      active = false;
    };
  }, [style, artAttempt]);
  const current = layer && layer.style === style && layer.attempt === artAttempt ? layer : undefined;
  const ready = style === undefined ? undefined : cachedArt(style);
  const art = current?.art ?? ready;
  useEffect(() => {
    if (!preload || style === undefined || !art || !assets) return;
    let active = true;
    let timer: number | undefined;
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
    // Keep the first card on the critical path. Neighbours first, then one
    // background style at a time; the image cache deduplicates shared assets.
    const queue = slow ? order.slice(0, 2) : order;
    let cursor = 0;
    async function next() {
      if (!active) return;
      while (cursor < queue.length && cachedArt(queue[cursor])) cursor++;
      if (cursor >= queue.length) return;
      const index = queue[cursor++];
      try {
        await loadArt(index);
      } catch {
        // Speculative loading must never surface an error on the active card.
      }
      if (active) timer = window.setTimeout(next, 45);
    }
    timer = window.setTimeout(next, 40);
    return () => {
      active = false;
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [preload, style, art, assets]);
  return {
    art,
    artFailed: !!current && !current.art && !ready,
    retryArt: () => retryArt((n) => n + 1),
    assets,
    failed,
    reload: () => {
      setFailed(false);
      setAttempt((n) => n + 1);
    },
  };
}
