export function shortConfig() {
  const host = process.env.POSTCARD_SUPABASE_URL;
  const secret = process.env.POSTCARD_SUPABASE_SECRET_KEY ?? process.env.POSTCARD_SUPABASE_SERVICE_ROLE_KEY;
  const rateSecret = process.env.POSTCARD_SHORT_LINK_RATE_SECRET;
  const limit = Number(process.env.POSTCARD_SHORT_LINK_HOURLY_LIMIT ?? 10);
  // An explicit activation flag prevents accidental exposure when credentials exist.
  if (process.env.POSTCARD_SHORT_LINKS_ENABLED !== "1" || !host || !secret || !rateSecret
      || !/^[a-f0-9]{64}$/.test(rateSecret) || !Number.isInteger(limit) || limit < 1 || limit > 30) return;
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(host)) return;
  const modern = secret.startsWith("sb_secret_");
  if (!modern && !/^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(secret)) return;
  return { host: host.replace(/\/$/, ""), secret, rateSecret, limit, modern };
}
export async function shortRpc(config: NonNullable<ReturnType<typeof shortConfig>>,
  name: "postcard_create" | "postcard_read", params: Record<string, string | number>): Promise<unknown> {
  const response = await fetch(config.host + "/rest/v1/rpc/" + name, {
    method: "POST", headers: { apikey: config.secret, ...(config.modern ? {} : { Authorization: "Bearer " + config.secret }),
      "Content-Type": "application/json" }, body: JSON.stringify(params),
    redirect: "error", cache: "no-store", signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) throw Error("short links unavailable");
  return response.json();
}
