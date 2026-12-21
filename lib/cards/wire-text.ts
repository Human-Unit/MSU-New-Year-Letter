// Character encoding only: no network, persistence, or changes to the protection layer.
import { rouletteBytes as limit } from "./link-limits.ts";
const marker = 0xff; // Not a valid UTF-8 start byte, so V2 and V3 cannot be confused.
let table: Map<string, number> | undefined;
function characterTable() {
  if (table) return table;
  const decoder = new TextDecoder("windows-1251");
  const result = new Map<string, number>();
  for (let n = 0; n <= 255; n++) {
    const ch = decoder.decode(Uint8Array.of(n));
    if (ch.length === 1 && ch !== "\uFFFD") result.set(ch, n);
  }
  return table = result;
}

// JSON is ASCII outside strings, so characters not in this code page can be
// escaped inside strings without changing the JSON value (including emoji).
export function compactCyrillicJson(json: string): Uint8Array<ArrayBuffer> | undefined {
  if (!/[\u0400-\u052f]/u.test(json)) return;
  let characters: Map<string, number>;
  try { characters = characterTable(); } catch { return; }
  const out = [marker];
  for (const ch of json) {
    const n = characters.get(ch);
    if (n !== undefined) out.push(n);
    else {
      for (let i = 0; i < ch.length; i++) {
        const escape = "\\u" + ch.charCodeAt(i).toString(16).padStart(4, "0");
        for (const c of escape) out.push(c.charCodeAt(0));
      }
    }
    if (out.length > limit) return;
  }
  return Uint8Array.from(out);
}

export function readCyrillicJson(body: Uint8Array): string {
  if (body[0] !== marker) throw Error("format");
  return new TextDecoder("windows-1251").decode(body.subarray(1));
}

// Exactly the compression/framing used by V2, before encryption.
export async function packSnapshot(snapshot: Uint8Array<ArrayBuffer>) {
  if (snapshot.length > limit) throw Error("size");
  let body = snapshot;
  let flag = 0;
  if (snapshot.length >= 80 && typeof CompressionStream !== "undefined") {
    try {
      const compressed = new Uint8Array(await new Response(
        new Blob([snapshot]).stream().pipeThrough(new CompressionStream("deflate"))
      ).arrayBuffer());
      if (compressed.length < snapshot.length) { body = compressed; flag = 1; }
    } catch { /* Older browsers can still produce uncompressed links. */ }
  }
  const payload = new Uint8Array(body.length + 1);
  payload[0] = flag;
  payload.set(body, 1);
  return payload;
}
