export function shortConfig() {
  const host = process.env.POSTCARD_SUPABASE_URL;
  const secret = process.env.POSTCARD_SUPABASE_SERVICE_ROLE_KEY;
  // An explicit activation flag prevents accidental exposure when credentials exist.
  if (process.env.POSTCARD_SHORT_LINKS_ENABLED !== "1" || !host || !secret) return;
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(host)) return;
  return { host: host.replace(/\/$/, ""), secret };
}
export async function shortRpc(config: NonNullable<ReturnType<typeof shortConfig>>,
  name: "postcard_create" | "postcard_read", params: Record<string, string>): Promise<unknown> {
  const response = await fetch(config.host + "/rest/v1/rpc/" + name, {
    method: "POST", headers: { apikey: config.secret, Authorization: "Bearer " + config.secret,
      "Content-Type": "application/json" }, body: JSON.stringify(params),
    redirect: "error", cache: "no-store", signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) throw Error("short links unavailable");
  return response.json();
}
