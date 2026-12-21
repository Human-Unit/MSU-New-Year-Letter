import { type Doc, art, valid, blank, uid } from "./model";
import { loadFont } from "../cards/assets";

type Photo = { type: string; data: ArrayBuffer };
export type Draft = { doc: Doc; photos: Record<string, Photo> };
let memory: Draft | undefined;
let connection: Promise<IDBDatabase> | undefined;
function database() {
  return (connection ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("fmgu-custom-2027", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("studio");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(Error("blocked"));
  }));
}
export async function restore(): Promise<Draft> {
  if (memory) return memory;
  const db = await database();
  return new Promise<Draft>((resolve, reject) => {
    const tx = db.transaction("studio");
    const table = tx.objectStore("studio");
    const req = table.get("draft");
    const photos: Draft["photos"] = {};
    req.onsuccess = () => {
      const doc: Doc = req.result ?? blank;
      if (!valid(doc, true)) {
        tx.abort();
        return;
      }
      for (const key of new Set(doc.items.map((o) => o.photo).filter((k): k is string => !!k))) {
        const read = table.get("photo:" + key);
        read.onsuccess = () => {
          if (!read.result) tx.abort();
          else photos[key] = read.result;
        };
      }
      tx.oncomplete = () => resolve({ doc, photos });
    };
    tx.onabort = () => reject(tx.error);
  });
}
export async function save(d: Draft) {
  memory = d;
  const db = await database();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction("studio", "readwrite");
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    const table = tx.objectStore("studio");
    table.put(d.doc, "draft");
    // Keep images separate so a text edit never rewrites megabytes of pixels.
    const keys = table.getAllKeys();
    keys.onsuccess = () => {
      for (const key of keys.result)
        if (
          typeof key === "string" &&
          key.startsWith("photo:") &&
          !Object.hasOwn(d.photos, key.slice(6))
        )
          table.delete(key);
      for (const [key, value] of Object.entries(d.photos))
        if (!keys.result.includes("photo:" + key)) table.put(value, "photo:" + key);
    };
  });
}
export async function photo(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 20 * 1024 * 1024
  )
    throw Error();
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
  const el = document.createElement("canvas");
  el.width = Math.max(1, Math.round(bmp.width * scale));
  el.height = Math.max(1, Math.round(bmp.height * scale));
  el.getContext("2d")!.drawImage(bmp, 0, 0, el.width, el.height);
  bmp.close();
  const blob = await new Promise<Blob>((resolve, reject) =>
    el.toBlob((b) => (b ? resolve(b) : reject()), "image/webp", 0.94),
  );
  return { key: uid(), image: { type: blob.type, data: await blob.arrayBuffer() } };
}
const images = new Map<string, Promise<HTMLImageElement>>();
export async function resources({ doc, photos }: Draft) {
  // The freeform canvas uses the font, not the template-only brand emblems.
  const fonts = loadFont();
  const keys = new Set(doc.items.filter((o) => o.photo).map((o) => o.photo!));
  for (const key of images.keys())
    if (key.startsWith("user:") && !keys.has(key.slice(5))) images.delete(key);
  const needed = doc.items.map((o) => (o.photo ? "user:" + o.photo : o.k)).concat(doc.bg);

  const entries = [...new Set(needed)].filter(
    (k) => Object.hasOwn(art, k) || k.startsWith("user:"),
  );
  // Independent image decodes can overlap font loading on a cold studio open.
  const pictures = Promise.all(
    entries.map(async (k) => {
      if (!images.has(k))
        images.set(
          k,
          (async () => {
            const local = k.startsWith("user:");
            const img = new Image();
            const image = photos[k.slice(5)];
            img.src = local
              ? URL.createObjectURL(new Blob([image.data], { type: image.type }))
              : "/assets/" + k + ".webp";
            try {
              await img.decode();
              return img;
            } finally {
              if (local) URL.revokeObjectURL(img.src);
            }
          })().catch((e) => {
            images.delete(k);
            throw e;
          }),
        );
      return [k, await images.get(k)!] as const;
    }),
  );
  const [, decoded] = await Promise.all([fonts, pictures]);
  return Object.fromEntries(decoded);
}
