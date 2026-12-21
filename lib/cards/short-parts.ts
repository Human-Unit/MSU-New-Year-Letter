import { maxTailChars, maxTokenChars } from "./link-limits.ts";

export const shortId = /^[A-Za-z0-9_-]{16}$/;
const code = /^[0-9a-f][0-2]$/;
const tail = /^[A-Za-z0-9_-]+$/;
export function shortParts(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const p = value as Record<string, unknown>;
  if (typeof p.design !== "string" || !code.test(p.design) || (p.version !== "v2" && p.version !== "v3")
      || typeof p.tail !== "string" || p.tail.length < 38 || p.tail.length > maxTailChars || !tail.test(p.tail)) return;
  const rem = p.tail.length % 4;
  if (rem === 1 || (rem === 2 && !/[AQgw]$/.test(p.tail))
    || (rem === 3 && !/[AEIMQUYcgkosw048]$/.test(p.tail))) return;
  return { design: p.design, version: p.version, tail: p.tail };
}
export function splitShortCard(href: string, origin: string) {
  let full: URL;
  try { full = new URL(href); } catch { return; }
  const design = /^\/c\/([0-9a-f][0-2])$/.exec(full.pathname)?.[1];
  if (full.hash.length > maxTokenChars + 4) return;
  const match = /^#(v[23])\.([A-Za-z0-9_-]{24})(.+)$/.exec(full.hash);
  if (full.origin !== origin || full.search || !design || !match) return;
  const remote = shortParts({ design, version: match[1], tail: match[3] });
  if (remote) return { remote, prefix: match[2] };
}
