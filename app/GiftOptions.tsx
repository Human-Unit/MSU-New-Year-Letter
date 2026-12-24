import { useEffect, useState } from "react";
import { effects, standardGift, type Gift, type Model } from "../lib/cards/model";
import { Icon } from "./icons";
import "./gift-options.css";

const labels = { fireworks: "Салют", confetti: "Конфетти", snow: "Метель", stars: "Звёзды" };
const paths = {
  fireworks: "M12 3V8M12 16V21M3 12H8M16 12H21M5 5L9 9M15 15L19 19M5 19L9 15M15 9L19 5",
  confetti: "M3 21L7 9L15 17ZM6 14L10 18M12 12L17 7M10 7Q13 5 11 2M16 13Q18 10 22 12M19 3L20 4M20 17L21 18",
  snow: "M12 2V22M9 5L12 8L15 5M9 19L12 16L15 19M3 7L21 17M3 17L21 7M4 10L7 9L6 5M18 19L17 15L20 14M4 14L7 15L6 19M18 5L17 9L20 10",
  stars: "M15 2L17 7L22 9L17 11L15 16L13 11L8 9L13 7ZM3 16L7 12M6 20L11 15M12 21L14 19",
};

export function GiftOptions({ gift = standardGift, patch }: {
  gift?: Gift; patch: (change: Partial<Model>) => void;
}) {
  const [past, setPast] = useState(false);
  useEffect(() => {
    const refresh = () => setPast(Date.now() >= new Date(2027, 0, 1).getTime());
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, []);
  function change(part: Partial<Gift>) {
    const next = { ...gift, ...part };
    patch({ gift: next.midnight || next.envelope || next.effect !== "fireworks" ? next : undefined });
  }
  return <details className="giftOptions">
    <summary><Icon name="star" />Как откроется подарок
      <span>{labels[gift.effect]}{gift.envelope && " · ✉"}{gift.midnight && " · 00:00"}</span>
      <Icon name="down" />
    </summary>
    <div role="group" aria-label="Праздничный эффект" className="giftEffects">
      {effects.map(effect => <button type="button" key={effect} aria-pressed={gift.effect === effect}
        onClick={() => change({ effect })}>
        <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[effect]} /></svg>
        {labels[effect]}
      </button>)}
    </div>
    <button className="creditToggle" type="button" role="switch" aria-checked={gift.envelope}
      onClick={() => change({ envelope: !gift.envelope })}>
      Спрятать в конверт<span className="creditTrack" aria-hidden="true"><i /></span>
    </button>
    {(!past || gift.midnight) && <button className="creditToggle" type="button" role="switch" aria-checked={gift.midnight}
      onClick={() => change({ midnight: !gift.midnight })}>
      Открыть в полночь 1 января<span className="creditTrack" aria-hidden="true"><i /></span>
    </button>}
    {gift.midnight && <p>1 января 2027 года в 00:00 по часам получателя. Часы можно перевести. В файлах отсчёта нет.</p>}
  </details>;
}
