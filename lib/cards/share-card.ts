import { createShareLink } from "./link.ts";
import type { Model } from "./model";
import { shortId, splitShortCard } from "./short-parts.ts";

// Actions memoizes this promise for the current export. Never send the key prefix.
export async function shareCard(model: Model, origin: string, original?: string) {
  if (original?.startsWith(origin + "/s/")) return original;
  const full = await createShareLink(model, origin, original);
  const parts = splitShortCard(full, origin);
  if (!parts || original) return full;
  try {
    const response = await fetch("/api/short-card", {
      method: "POST", redirect: "error", referrerPolicy: "no-referrer",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parts.remote), signal: AbortSignal.timeout(5500),
    });
    if (response.status === 201) {
      const { id } = await response.json();
      if (typeof id === "string" && shortId.test(id)) return origin + "/s/" + id + "#" + parts.prefix;
    }
  } catch { /* The self-contained URL works offline too. */ }
  return full;
}
