import { formats, initial, message, validate, type Format, type Model } from "./model.ts";
import { templates } from "./templates.ts";
import { greetings } from "./greetings.ts";
import { loveGreetings } from "./love-v2.ts";
import { greetings as v2Greetings } from "./greetings-v2.ts";

const presetTexts = [...v2Greetings.flatMap((group) => group.items), ...loveGreetings];

// These identifiers are permanent wire-format values, not UI ordering.
const compactStyles = [
  "cobalt", "campus", "winter", "festive", "postcard", "typography", "collage",
  "polaris", "moon", "bridge", "silver", "airmail", "rhythm", "flight", "cocoa", "diploma",
] as const;
const compactFormats = ["stories", "post", "square"] as const;
export function compactDesign(code: string) {
  if (!/^[0-9a-f][0-2]$/.test(code)) return null;
  return compactStyles[parseInt(code[0], 36)] + "-" + compactFormats[Number(code[1])];
}
export function compactCode(m: Model) {
  return compactStyles.findIndex((id) => id === templates[m.style].id).toString(36)
    + compactFormats.indexOf(m.format);
}

// The public route contains only catalog identifiers. Never send the fragment to the cover renderer.
export function designOf(m: Model) {
  return templates[m.style].id + "-" + m.format;
}
export function parseDesign(design: string) {
  const style = templates.findIndex((t) => design.startsWith(t.id + "-"));
  const format = design.slice(design.indexOf("-") + 1);
  if (style < 0 || !Object.hasOwn(formats, format)) return null;
  return { style, format: format as Format };
}

function encode(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}
function decode(token: string) {
  if (!/^[A-Za-z0-9_-]{82,12000}$/.test(token)) throw Error("link");
  const bytes = Uint8Array.from(atob(token.replaceAll("-", "+").replaceAll("_", "/")), (c) =>
    c.charCodeAt(0),
  );
  if (encode(bytes) !== token) throw Error("encoding");
  return bytes;
}
const encoder = new TextEncoder();
const aad = (design: string) => encoder.encode("fmgu-2027/1/" + design);

// Possession of the complete link grants access. Never persist the key separately.
export async function createLink(m: Model, origin: string) {
  if (validate(m)) throw Error("invalid");
  const design = designOf(m);
  const preset = presetTexts.indexOf(message(m));
  const fields: (string | number)[] = [!m.custom && preset >= 0 ? preset : message(m), m.recipient, m.sender];
  // Optional fourth field preserves the existing V2 layout for default cards.
  if (m.showCredit === false) fields.push(0);
  else while (fields.length > 1 && fields.at(-1) === "") fields.pop();
  const snapshot = encoder.encode(JSON.stringify(fields));
  return new URL("/c/" + compactCode(m) + "#v2." + (await sealCompact(design, snapshot)), origin).href;
}
export async function seal(design: string, snapshot: Uint8Array<ArrayBuffer>) {
  if (snapshot.length > 8192) throw Error("size");
  const raw = crypto.getRandomValues(new Uint8Array(32));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt"]);
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: aad(design) },
    key,
    snapshot,
  );
  const bytes = new Uint8Array(44 + data.byteLength);
  bytes.set(raw);
  bytes.set(iv, 32);
  bytes.set(new Uint8Array(data), 44);
  return encode(bytes);
}

export async function openLink(design: string, hash: string): Promise<Model> {
  const settings = parseDesign(design);
  if (!settings) throw Error("link");
  const fields = hash.startsWith("#v1.") ? await unseal(design, hash.slice(4))
    : hash.startsWith("#v2.") ? await openCompact(design, hash.slice(4))
    : null;
  if (!Array.isArray(fields) || (fields.length !== 4 && fields.length !== 5)) throw Error("fields");
  const [text, recipient, sender, custom, showCredit = true] = fields;
  if (
    typeof text !== "string" ||
    typeof recipient !== "string" ||
    typeof sender !== "string" ||
    typeof custom !== "boolean" ||
    typeof showCredit !== "boolean" ||
    /[\r\n]/.test(recipient + sender)
  )
    throw Error("fields");
  const model: Model = { ...initial, ...settings, recipient, sender, showCredit, custom: true, draft: text };
  // A forged link must never attribute arbitrary text to the council.
  if (!custom) {
    const category = greetings.findIndex((g) => g.items.includes(text));
    if (category >= 0)
      Object.assign(model, {
        custom: false,
        category,
        choice: greetings[category].items.indexOf(text),
        draft: "",
      });
  }
  if (validate(model)) throw Error("invalid");
  return model;
}

// V2 keeps a 128-bit random AES key in the fragment, plus a fresh 96-bit IV.
const aad2 = (design: string) => encoder.encode("fmgu-2027/2/" + design);
async function sealCompact(design: string, snapshot: Uint8Array<ArrayBuffer>) {
  if (snapshot.length > 8192) throw Error("size");
  const raw = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt"]);
  // Compress custom text only when this actually saves bytes, with a raw fallback.
  let body = snapshot;
  let flag = 0;
  if (snapshot.length >= 80 && typeof CompressionStream !== "undefined") {
    try {
      const compressed = new Uint8Array(await new Response(
        new Blob([snapshot]).stream().pipeThrough(new CompressionStream("deflate"))
      ).arrayBuffer());
      if (compressed.length < snapshot.length) { body = compressed; flag = 1; }
    } catch { /* Older browsers can still produce uncompressed V2 links. */ }
  }
  const payload = new Uint8Array(body.length + 1);
  payload[0] = flag;
  payload.set(body, 1);
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: aad2(design) }, key, payload);
  const bytes = new Uint8Array(28 + data.byteLength);
  bytes.set(raw); bytes.set(iv, 16); bytes.set(new Uint8Array(data), 28);
  return encode(bytes);
}

async function openCompact(design: string, token: string) {
  if (!/^[A-Za-z0-9_-]{62,12000}$/.test(token)) throw Error("link");
  const bytes = Uint8Array.from(atob(token.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));
  if (encode(bytes) !== token || bytes.length < 46) throw Error("encoding");
  const key = await crypto.subtle.importKey("raw", bytes.slice(0, 16), "AES-GCM", false, ["decrypt"]);
  const payload = new Uint8Array(await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: bytes.slice(16, 28), additionalData: aad2(design) }, key, bytes.slice(28),
  ));
  let body = payload.slice(1);
  if (payload[0] === 1) {
    const reader = new Blob([body]).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.length;
        if (size > 8192) { await reader.cancel(); throw Error("size"); }
        chunks.push(part.value);
      }
    } finally { reader.releaseLock(); }
    body = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.length; }
  } else if (payload[0] !== 0) throw Error("version");
  if (body.length > 8192) throw Error("size");
  const fields: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body));
  if (!Array.isArray(fields) || fields.length < 1 || fields.length > 4) throw Error("fields");
  const [value, recipient = "", sender = "", hidden] = fields;
  if (fields.length === 4 && hidden !== 0) throw Error("fields");
  const preset = typeof value === "number" && Number.isInteger(value) && value >= 0;
  const text = preset ? presetTexts[value] : value;
  if (typeof text !== "string") throw Error("fields");
  return [text, recipient, sender, !preset, hidden !== 0];
}

export async function unseal(design: string, token: string) {
  const bytes = decode(token);
  const key = await crypto.subtle.importKey("raw", bytes.slice(0, 32), "AES-GCM", false, [
    "decrypt",
  ]);
  const data = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: bytes.slice(32, 44), additionalData: aad(design) },
    key,
    bytes.slice(44),
  );
  const fields: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(data));
  return fields;
}
export function socialLinks(url: string) {
  const link = encodeURIComponent(url);
  return {
    Telegram: "https://t.me/share/url?url=" + link,
    WhatsApp: "https://wa.me/?text=" + link,
    Facebook: "https://www.facebook.com/sharer/sharer.php?u=" + link,
  };
}
