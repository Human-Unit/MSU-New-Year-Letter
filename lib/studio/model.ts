import { formats, type Format } from "../cards/model.ts";
import { seal, unseal } from "../cards/link.ts";

export const art = {
  ruby: "Красный шар",
  sapphire: "Синий шар",
  plane: "Самолёт",
  campus: "Университет",
  polaris: "Звезда",
  envelope: "Конверт",
  hand: "Подарок",
  stamp: "Марка",
  seal: "Печать",
  launch: "Самолёт с лентой",
  silver: "Серебро",
  ribbon: "Лента",
  folds: "Складки",
  rip: "Край бумаги",
  city: "Зимний город",
  moon: "Лунный свет",
  bridge: "На мосту",
  paper: "Бумага",
  cocoa: "Какао для двоих",
  diploma: "Дед Мороз с дипломом",
};
export const marks = {
  snow: "Снежинка",
  star: "Искра",
  crescent: "Луна",
  confetti: "Конфетти",
  rect: "Прямоугольник",
  circle: "Круг",
  line: "Линия",
  slope: "Диагональ",
};
export const colors = ["#132fc1", "#3a53d1", "#c11316", "#101010", "#ffffff", "#eeeeee"];
export const backgrounds = [...colors, "ice", "night", "paper", "moon", "bridge", "city"];
export type Kind = keyof typeof art | keyof typeof marks | "text" | "photo";
export type Item = {
  id: string;
  k: Kind;
  x: number;
  y: number;
  s: number;
  r: number;
  a: number;
  c: string;
  lock?: boolean;
  g?: string;
  t?: string;
  size?: number;
  weight?: number;
  align?: "left" | "center" | "right";
  line?: number;
  spacing?: number;
  photo?: string;
  crop?: number;
  cx?: number;
  cy?: number;
};
export type Doc = { v: 1; fmt: Format; bg: string; items: Item[] };
export const blank: Doc = { v: 1, fmt: "post", bg: "#ffffff", items: [] };
export const height = (d: Doc) => formats[d.fmt].height;
export const uid = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
export const label = (o: Item) =>
  o.k === "text"
    ? o.t?.slice(0, 30) || "Текст"
    : o.k === "photo"
      ? "Фото"
      : { ...art, ...marks }[o.k];
export function make(d: Doc, k: Kind, values: Partial<Item> = {}): Item {
  return {
    id: uid(),
    k,
    x: 540,
    y: height(d) / 2,
    s: 1,
    r: 0,
    a: 1,
    c:
      d.bg === "#132fc1" ||
      ["night", "bridge", "moon", "#101010", "#3a53d1", "#c11316"].includes(d.bg)
        ? "#ffffff"
        : "#132fc1",
    ...values,
  };
}
export function resize(d: Doc, fmt: Format): Doc {
  const factor = formats[fmt].height / height(d);
  return { ...d, fmt, items: d.items.map((o) => ({ ...o, y: o.y * factor })) };
}
export function history<T>(value: T) {
  const past: T[] = [],
    future: T[] = [];
  let current = value,
    last = "",
    time = 0;
  return {
    get canUndo() {
      return !!past.length;
    },
    get canRedo() {
      return !!future.length;
    },
    push(next: T, key = "") {
      if (!key || key !== last || Date.now() - time > 600) past.push(current);
      last = key;
      time = Date.now();
      if (past.length > 40) past.shift();
      future.length = 0;
      return (current = next);
    },
    undo() {
      last = "";
      if (past.length) {
        future.push(current);
        current = past.pop()!;
      }
      return current;
    },
    redo() {
      last = "";
      if (future.length) {
        past.push(current);
        current = future.pop()!;
      }
      return current;
    },
  };
}
const range = (n: unknown, min: number, max: number) =>
  typeof n === "number" && n >= min && n <= max;
const id = (s: unknown) => typeof s === "string" && /^[a-z0-9-]{1,36}$/i.test(s);
export function valid(d: Doc, local = false) {
  if (
    !d ||
    d.v !== 1 ||
    typeof d.fmt !== "string" ||
    !Object.hasOwn(formats, d.fmt) ||
    !backgrounds.includes(d.bg) ||
    !Array.isArray(d.items) ||
    d.items.length > 60
  )
    return false;
  const seen = new Set<string>();
  return d.items.every((o) => {
    if (
      !o ||
      !id(o.id) ||
      seen.has(o.id) ||
      typeof o.k !== "string" ||
      !Object.hasOwn({ ...art, ...marks, text: 1, photo: 1 }, o.k)
    )
      return false;
    seen.add(o.id);
    return (
      (o.k === "photo" ? local && id(o.photo) : o.photo === undefined) &&
      (o.g === undefined || id(o.g)) &&
      (o.lock === undefined || typeof o.lock === "boolean") &&
      range(o.x, -10000, 10000) &&
      range(o.y, -10000, 10000) &&
      range(o.s, 0.01, 20) &&
      range(o.r, -360, 360) &&
      range(o.a, 0, 1) &&
      typeof o.c === "string" &&
      /^#[\da-f]{6}$/i.test(o.c) &&
      (o.k !== "text" ? o.t === undefined : typeof o.t === "string" && o.t.length <= 500) &&
      range(o.size ?? 80, 12, 300) &&
      range(o.line ?? 1, 0.7, 2.5) &&
      range(o.spacing ?? 0, -4, 24) &&
      [400, 500, 600, 700].includes(o.weight ?? 700) &&
      ["left", "center", "right"].includes(o.align ?? "center") &&
      range(o.crop ?? 1, 1, 4) &&
      range(o.cx ?? 0.5, 0, 1) &&
      range(o.cy ?? 0.5, 0, 1)
    );
  });
}
export async function studioLink(d: Doc, origin: string) {
  if (!valid(d)) throw Error("PNG");
  const token = await seal("studio/1", new TextEncoder().encode(JSON.stringify(d)));
  const url = new URL("/studio/view#s1." + token, origin).href;
  if (url.length > 4000) throw Error("PNG");
  return url;
}
export async function readStudio(hash: string) {
  if (!hash.startsWith("#s1.") || hash.length > 4000) throw Error("link");
  const d = (await unseal("studio/1", hash.slice(4))) as Doc;
  if (!valid(d)) throw Error("link");
  return d;
}
