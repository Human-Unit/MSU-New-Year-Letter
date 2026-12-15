import { useEffect, useState } from "react";
import { loadAssets, type Assets } from "../lib/cards/assets";
export function useAssets() {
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
  return {
    assets,
    failed,
    reload: () => {
      setFailed(false);
      setAttempt((n) => n + 1);
    },
  };
}
