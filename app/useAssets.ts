import { useEffect, useState } from "react";
import { loadAssets, loadArt, type Artwork, type Assets } from "../lib/cards/assets";
export function useAssets(style?: number) {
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
  return {
    art: current?.art,
    artFailed: !!current && !current.art,
    retryArt: () => retryArt((n) => n + 1),
    assets,
    failed,
    reload: () => {
      setFailed(false);
      setAttempt((n) => n + 1);
    },
  };
}
