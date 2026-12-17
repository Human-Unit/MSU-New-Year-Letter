// Order and IDs also identify existing share links.
export const templates = [
  { id: "cobalt", name: "Фирменный", parts: ["paper", "plane", "folds"], centered: true, color: "#fff" },
  { id: "campus", name: "Университет", parts: ["paper", "campus"], centered: true, color: "#101010" },
  { id: "winter", name: "Зимняя ночь", parts: ["city"], centered: true, color: "#fff" },
  {
    id: "festive",
    name: "Праздничный красный",
    parts: ["paper", "ruby", "sapphire"],
    centered: false,
    color: "#101010",
  },
  {
    id: "postcard",
    name: "Письмо",
    parts: ["paper", "stamp", "seal"],
    centered: false,
    color: "#101010",
  },
  {
    id: "typography",
    name: "Типографика",
    parts: ["paper", "ribbon"],
    centered: false,
    color: "#101010",
  },
  {
    id: "collage",
    name: "Студенческий",
    parts: ["paper", "hand", "rip"],
    centered: false,
    color: "#101010",
  },
  { id: "polaris", name: "Звезда", parts: ["paper", "polaris"], centered: false, color: "#101010" },
  { id: "moon", name: "Лунный свет", parts: ["paper", "moon"], centered: false, color: "#101010" },
  { id: "bridge", name: "На мосту", parts: ["paper", "bridge"], centered: false, color: "#101010" },
  { id: "silver", name: "Серебро", parts: ["paper", "silver"], centered: true, color: "#101010" },
  { id: "airmail", name: "Авиапочта", parts: ["paper", "envelope"], centered: false, color: "#101010" },
  { id: "rhythm", name: "Ритм", parts: ["paper"], centered: true, color: "#101010" },
  {
    id: "flight",
    name: "В полёт",
    parts: ["paper", "rip", "launch"],
    centered: false,
    color: "#101010",
  },
  { id: "cocoa", name: "Для двоих", parts: ["paper", "cocoa"], centered: false, color: "#101010" },
  {
    id: "diploma",
    name: "Красный диплом",
    parts: ["paper", "diploma"],
    centered: false,
    color: "#101010",
  },
] as const;

export type Style = (typeof templates)[number];
export type Part = Style["parts"][number];
