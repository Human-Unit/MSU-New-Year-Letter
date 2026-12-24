import { greetings } from "./greetings.ts";
import { count } from "./text-layout.ts";
import { templates, type Style } from "./templates.ts";

export const formats = {
  stories: { name: "Stories 9:16", height: 1920, ratio: "9:16" },
  post: { name: "Пост 4:5 (Instagram Post)", height: 1350, ratio: "4:5" },
  square: { name: "Квадрат 1:1 (Square)", height: 1080, ratio: "1:1" },
};
export type Format = keyof typeof formats;
export const initial = {
  format: "stories" as Format,
  style: 0,
  category: 4,
  choice: 0,
  custom: false,
  draft: "",
  recipient: "",
  sender: "",
  showCredit: true,
  textScale: 100,
};
// Order is part of the V2/V3 wire format. Append new effects only.
export const effects = ["fireworks", "confetti", "snow", "stars"] as const;
export const effectLabels = { fireworks: "Салют", confetti: "Конфетти", snow: "Метель", stars: "Звёзды" };
export const effectTrack = (effect: Gift["effect"] = "fireworks") =>
  `/assets/${effect}-2027.mp3` + (effect === "confetti" ? "?v=3" : "");
export type Gift = { effect: typeof effects[number]; envelope: boolean; midnight: boolean };
export const standardGift: Gift = { effect: "fireworks", envelope: false, midnight: false };

export type Model = typeof initial & {
  // The base card is always the landing card. Only the preceding frames are extra.
  gift?: Gift;
  roulette?: { style: number; draft?: string }[];
};

// Style suggestions are editor defaults only. Preset IDs and shared snapshots never change.
const suggestions: Partial<Record<Style["id"], readonly [number, number]>> = {
  campus: [0, 3], collage: [0, 1], diploma: [0, 0],
  polaris: [1, 0], flight: [1, 2],
  postcard: [2, 1], bridge: [2, 2], airmail: [2, 4],
  winter: [3, 4], typography: [5, 1], rhythm: [5, 2],
  cocoa: [6, 0],
};

export function suggestedGreeting(style: number) {
  const [category, choice] = suggestions[templates[style].id] ?? [initial.category, initial.choice];
  return { category, choice };
}

export function selectStyle(model: Model, style: number, followTheme: boolean): Model {
  if (model.style === style) return model;
  return { ...model, style, ...(followTheme && !model.custom ? suggestedGreeting(style) : {}) };
}

// Uniformly choose from every other preset, including other categories.
export function randomGreeting(m: Model, random = Math.random()) {
  const presets = greetings
    .flatMap((group, category) => group.items.map((_, choice) => ({ category, choice })))
    .filter((item) => item.category !== m.category || item.choice !== m.choice);
  return presets[Math.floor(random * presets.length)];
}

export function message(m: Model) {
  return m.custom ? m.draft : greetings[m.category].items[m.choice];
}

export function credit(m: Model) {
  if (m.showCredit === false) return "";
  return m.custom || m.sender.trim()
    ? "Создано в конструкторе Студсовета ФМГУ"
    : "С заботой, ваш Студенческий совет";
}

export function blankWish(m: Model) {
  return m.custom && !m.draft.replace(/[\s\p{Default_Ignorable_Code_Point}]/gu, "");
}

export function validate(m: Model, preview = false) {
  const text = message(m);
  if (!Number.isInteger(m.textScale) || m.textScale < 70 || m.textScale > 140)
    return "Выбери размер текста от 70 до 140 %.";
  if (!preview && blankWish(m))
    return "Напиши пожелание или выбери готовое.";
  if (count(text) > 220) return "Сократи пожелание до 220 символов.";
  if (count(m.recipient) > 40) return "Сократи имя получателя до 40 символов.";
  if (count(m.sender) > 40) return "Сократи подпись до 40 символов.";
  return "";
}

// Same order and per-card wishes in the recipient animation and GIF.
export function reelCards(model: Model): Model[] {
  const earlier = (model.roulette ?? []).map(({style, draft}) => ({
    ...model, style, ...(draft !== undefined && {custom: true, draft}),
  }));
  return [...earlier, model];
}
