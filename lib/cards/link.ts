import { maxTokenChars, rouletteBytes, singleCardBytes } from "./link-limits.ts";
import { effects, formats, initial, message, validate, type Format, type Model } from "./model.ts";
import { templates } from "./templates.ts";
import { greetings } from "./greetings.ts";
import { loveGreetings } from "./love-v2.ts";
import { greetings as v2Greetings } from "./greetings-v2.ts";

import { compactCyrillicJson, readCyrillicJson, packSnapshot } from "./wire-text.ts";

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
function readFrames(input: unknown, base: Model) {
  if (!Array.isArray(input) || !input.length || input.length >= templates.length) throw Error("frames");
  const seen = new Set([base.style]);
  const individual = Array.isArray(input[0]);
  return input.map((item) => {
    if (individual !== Array.isArray(item)) throw Error("frames");
    const id = individual ? item[0] : item;
    const style = templates.findIndex(t => t.id === id);
    if (style < 0 || seen.has(style)) throw Error("style");
    seen.add(style);
    if (!individual) return { style };
    const draft = item[1];
    if (!base.custom || item.length !== 2 || typeof draft !== "string" ||
        validate({ ...base, style, custom: true, draft })) throw Error("message");
    return { style, draft };
  });
}

function giftSettings(value: unknown) {
  if (!Array.isArray(value) || value.length !== 2) throw Error("gift");
  const [id, flags] = value;
  if (!Number.isInteger(id) || !effects[id] || !Number.isInteger(flags) || flags < 0 || flags > 3)
    throw Error("gift");
  return { effect: effects[id], envelope: !!(flags & 1), midnight: !!(flags & 2) };
}

function snapshotJson(m: Model, preset: number) {
  const fields: unknown[] = [!m.custom && preset >= 0 ? preset : message(m), m.recipient, m.sender];
  // Preserve existing layouts. A null reel reserves slot six on single gifts.
  if (m.roulette || m.gift) {
    const frames = m.roulette?.map(({ style, draft }) => draft === undefined
      ? templates[style].id : [templates[style].id, draft]);
    if (frames) readFrames(frames, m);
    fields.push(Number(m.showCredit), m.textScale, frames ?? null);
  } else if (m.textScale !== 100) fields.push(Number(m.showCredit), m.textScale);
  else if (m.showCredit === false) fields.push(0);
  else while (fields.length > 1 && fields.at(-1) === "") fields.pop();
  if (m.gift) {
    const options = [effects.indexOf(m.gift.effect), Number(m.gift.envelope) + 2 * Number(m.gift.midnight)];
    giftSettings(options);
    fields.push(options);
  }
  const json = JSON.stringify(fields);
  if (encoder.encode(json).length > (m.roulette ? rouletteBytes : singleCardBytes)) throw Error("size");
  return json;
}

// Keep the original V2 writer available: existing links and callers stay compatible.
export async function createLink(m: Model, origin: string) {
  if (validate(m)) throw Error("invalid");
  const json = snapshotJson(m, presetTexts.indexOf(message(m)));
  const payload = await packSnapshot(encoder.encode(json));
  return new URL("/c/" + compactCode(m) + "#v2." + await sealCompact(designOf(m), payload), origin).href;
}

// A public catalogue selection contains no custom message, recipient, or signature.
// Anything personalized stays in the protected fragment; never use an external shortener.
export async function createShareLink(m: Model, origin: string, original?: string) {
  if (validate(m)) throw Error("invalid");
  const preset = presetTexts.indexOf(message(m));
  const url = new URL("/c/" + compactCode(m), origin);
  if (!m.gift && !m.roulette && !m.custom && preset >= 0 && !m.recipient && !m.sender && m.showCredit !== false && m.textScale === 100) {
    url.hash = "p" + preset.toString(36);
    return url.href;
  }
  const json = snapshotJson(m, preset);
  const utf8 = encoder.encode(json);
  const cyrillic = compactCyrillicJson(json);
  const [usual, alternate] = await Promise.all([
    packSnapshot(utf8),
    cyrillic && cyrillic.length < utf8.length ? packSnapshot(cyrillic) : undefined,
  ]);
  const useAlternate = alternate !== undefined && alternate.length < usual.length;
  const payload = useAlternate ? alternate : usual;
  url.hash = (useAlternate ? "v3." : "v2.") + await sealCompact(designOf(m), payload);
  // On the recipient page, keep a shorter/equally short original link.
  return original?.startsWith(url.origin + "/") && original.length <= url.href.length ? original : url.href;
}

function catalogueFields(hash: string) {
  const match = /^#p([0-9a-z]{1,2})$/.exec(hash);
  if (!match) throw Error("catalogue");
  const n = parseInt(match[1], 36);
  if (n.toString(36) !== match[1] || n >= presetTexts.length) throw Error("catalogue");
  return [presetTexts[n], "", "", false];
}
export async function seal(design: string, snapshot: Uint8Array<ArrayBuffer>) {
  if (snapshot.length > singleCardBytes) throw Error("size");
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
    : hash.startsWith("#v3.") ? await openCompact(design, hash.slice(4), true)
    : hash.startsWith("#p") ? catalogueFields(hash)
    : null;
  if (!Array.isArray(fields) || (fields.length !== 4 && fields.length !== 5 &&
    !((fields.length >= 6 && fields.length <= 8) && /^#v[23]\./.test(hash)))) throw Error("fields");
  const [text, recipient, sender, custom, showCredit = true, textScale = 100] = fields;
  if (
    typeof text !== "string" ||
    typeof recipient !== "string" ||
    typeof sender !== "string" ||
    typeof custom !== "boolean" ||
    typeof showCredit !== "boolean" ||
    /[\r\n]/.test(recipient + sender)
  )
    throw Error("fields");
  const model: Model = { ...initial, ...settings, recipient, sender, showCredit, textScale, custom: true, draft: text };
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
  if (fields.length === 8) model.gift = giftSettings(fields[7]);
  if (fields.length === 7 || (fields.length === 8 && fields[6] !== null))
    model.roulette = readFrames(fields[6], model);
  return model;
}

// V2 keeps a 128-bit random AES key in the fragment, plus a fresh 96-bit IV.
const aad2 = (design: string) => encoder.encode("fmgu-2027/2/" + design);
async function sealCompact(design: string, payload: Uint8Array<ArrayBuffer>) {
  const raw = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt"]);
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: aad2(design) }, key, payload);
  const bytes = new Uint8Array(28 + data.byteLength);
  bytes.set(raw); bytes.set(iv, 16); bytes.set(new Uint8Array(data), 28);
  return encode(bytes);
}

async function openCompact(design: string, token: string, cyrillic = false) {
  if (token.length < 62 || token.length > maxTokenChars || !/^[A-Za-z0-9_-]+$/.test(token)) throw Error("link");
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
        if (size > rouletteBytes) { await reader.cancel(); throw Error("size"); }
        chunks.push(part.value);
      }
    } finally { reader.releaseLock(); }
    body = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.length; }
  } else if (payload[0] !== 0) throw Error("version");
  if (body.length > rouletteBytes) throw Error("size");
  const json = cyrillic ? readCyrillicJson(body) : new TextDecoder("utf-8", { fatal: true }).decode(body);
  const fields: unknown = JSON.parse(json);
  if (!Array.isArray(fields) || fields.length < 1 || fields.length > 7) throw Error("fields");
  const limit = fields.length >= 6 && Array.isArray(fields[5]) ? rouletteBytes : singleCardBytes;
  const jsonBytes = cyrillic ? encoder.encode(JSON.stringify(fields)).length : body.length;
  if (body.length > limit || jsonBytes > limit) throw Error("size");
  const [value, recipient = "", sender = "", hidden, scale] = fields;
  if (fields.length === 4 && hidden !== 0) throw Error("fields");
  if (fields.length >= 5 && (hidden !== 0 && hidden !== 1)) throw Error("fields");
  const preset = typeof value === "number" && Number.isInteger(value) && value >= 0;
  const text = preset ? presetTexts[value] : value;
  if (typeof text !== "string") throw Error("fields");
  return [text, recipient, sender, !preset, hidden !== 0, scale, ...fields.slice(5)];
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
