import { shortId, shortParts } from "../../../lib/cards/short-parts.ts";
import { shortConfig, shortRpc } from "../../../lib/cards/short-db.ts";

export const dynamic = "force-dynamic";

const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  "Content-Type": "text/html; charset=utf-8",
  "Content-Security-Policy": "default-src 'none'; script-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
};

function page(title: string, content: string, status: number) {
  return new Response(`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><main><h1>${title}</h1>${content}</main></html>`, { status, headers });
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const config = shortConfig();
  const missing = () => page("Открытка недоступна", "<p>Срок короткой ссылки мог истечь. Попросите отправителя прислать открытку заново.</p>", 404);
  if (!config || !shortId.test(id)) return missing();
  try {
    const result = await shortRpc(config, "postcard_read", { p_id: id });
    if (!Array.isArray(result)) throw Error();
    if (!result.length) return missing();
    const row = result[0];
    const card = shortParts(row);
    if (!card || typeof row.expires_at !== "string") throw Error();
    const time = Date.parse(row.expires_at);
    if (!Number.isFinite(time)) throw Error();
    if (time <= Date.now()) return missing();
    const date = new Intl.DateTimeFormat("ru-RU", { dateStyle: "long", timeStyle: "short", timeZone: "UTC" }).format(time);
    return page("Вам открытка", `<p>Эта короткая ссылка действует до <time datetime="${new Date(time).toISOString()}">${date} UTC</time> (не более 30 дней).</p><p>После открытия сохранённая полная ссылка не истекает.</p><p id="short-status" role="status"></p><a id="short-open" hidden data-path="/c/${card.design}" data-version="${card.version}" data-tail="${card.tail}">Открыть открытку</a><noscript>Для открытия открытки включите JavaScript.</noscript><script defer src="/short-card.js"></script>`, 200);
  } catch { return page("Открытка временно недоступна", "<p>Повторите попытку позже.</p>", 503); }
}
