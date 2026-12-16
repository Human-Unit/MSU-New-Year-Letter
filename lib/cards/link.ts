import { formats, initial, message, validate, type Format, type Model } from "./model.ts";
import { templates } from "./templates.ts";
import { greetings } from "./greetings.ts";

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
  const snapshot = encoder.encode(JSON.stringify([message(m), m.recipient, m.sender, m.custom]));
  return new URL("/card/" + design + "#v1." + (await seal(design, snapshot)), origin).href;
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
  if (!settings || !hash.startsWith("#v1.")) throw Error("link");
  const fields = await unseal(design, hash.slice(4));
  if (!Array.isArray(fields) || fields.length !== 4) throw Error("fields");
  const [text, recipient, sender, custom] = fields;
  if (
    typeof text !== "string" ||
    typeof recipient !== "string" ||
    typeof sender !== "string" ||
    typeof custom !== "boolean" ||
    /[\r\n]/.test(recipient + sender)
  )
    throw Error("fields");
  const model: Model = { ...initial, ...settings, recipient, sender, custom: true, draft: text };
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
export function socialLinks(url: string, greeting = "") {
  const link = encodeURIComponent(url);
  return {
    Telegram: "https://t.me/share/url?url=" + link,
    WhatsApp: "https://wa.me/?text=" + encodeURIComponent([greeting.trim(), url].filter(Boolean).join("\n\n")),
    Facebook: "https://www.facebook.com/sharer/sharer.php?u=" + link,
  };
}
