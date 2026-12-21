import { useRef, useLayoutEffect, useState, useEffect } from "react";
import { board } from "../../lib/studio/render";
import { resources, type Draft } from "../../lib/studio/store";
import { height, type Item, type Doc } from "../../lib/studio/model";
import { createFile } from "../../lib/cards/export";
import { createPngQueue } from "../../lib/cards/png-queue";

type Props = {
  draft: Draft;
  ids: string[];
  select: (id: string) => void;
  change: (items: Item[]) => void;
  result: (value?: { doc: Doc; file: File }) => void;
  view: boolean;
};
export default function Canvas(props: Props) {
  const host = useRef<HTMLDivElement>(null),
    area = useRef<HTMLDivElement>(null);
  const latest = useRef(props),
    api = useRef<ReturnType<typeof board> | null>(null);
  const [zoom, setZoom] = useState(1),
    [error, setError] = useState(false),
    [attempt, retry] = useState(0);
  const size = useRef(() => {}),
    factor = useRef(1),
    working = useRef(false);
  const { draft, ids, view } = props;
  const [preparePng] = useState(createPngQueue);
  useLayoutEffect(() => {
    latest.current = props;
  });
  useLayoutEffect(() => {
    const box = area.current!,
      canvas = host.current!;
    const b = board(
      canvas,
      (id) => latest.current.select(id),
      (items) => latest.current.change(items),
      () => {
        working.current = true;
        latest.current.result();
      },
    );
    api.current = b;
    let distance = 0,
      x = 0,
      y = 0;
    function pinch(e: TouchEvent) {
      if (e.touches.length !== 2) {
        distance = 0;
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      const [a, c] = e.touches,
        span = Math.max(1, Math.hypot(a.clientX - c.clientX, a.clientY - c.clientY));
      const mx = (a.clientX + c.clientX) / 2,
        my = (a.clientY + c.clientY) / 2;
      if (!distance) b.stop();
      else {
        const prev = factor.current;
        factor.current = Math.min(4, Math.max(0.5, (prev * span) / distance));
        const rect = canvas.getBoundingClientRect();
        size.current();
        const now = canvas.getBoundingClientRect();
        box.scrollBy(
          now.left + ((x - rect.left) * factor.current) / prev - mx,
          now.top + ((y - rect.top) * factor.current) / prev - my,
        );
      }
      distance = span;
      x = mx;
      y = my;
    }
    function end() {
      distance = 0;
      setZoom(factor.current);
    }
    const observer = new ResizeObserver(() => size.current());
    observer.observe(box);
    box.addEventListener("touchstart", pinch, { passive: false, capture: true });
    box.addEventListener("touchmove", pinch, { passive: false, capture: true });
    box.addEventListener("touchend", end);
    box.addEventListener("touchcancel", end);
    return () => {
      observer.disconnect();
      box.removeEventListener("touchstart", pinch, true);
      box.removeEventListener("touchmove", pinch, true);
      box.removeEventListener("touchend", end);
      box.removeEventListener("touchcancel", end);
      b.destroy();
      api.current = null;
    };
  }, []);
  useLayoutEffect(() => {
    api.current?.focus(ids);
  }, [ids]);
  useEffect(() => {
    const b = api.current!,
      box = area.current!,
      doc = draft.doc;
    let alive = true;
    let cancelExport: (() => void) | undefined;
    const width = () =>
      Math.max(
        32,
        Math.min(box.clientWidth - 48, ((box.clientHeight - 54) * 1080) / height(doc)) *
          factor.current,
      );
    box.dataset.loading = "true";
    resources(draft)
      .then((images) => {
        if (!alive) return;
        working.current = false;
        b.draw(doc, images, width(), latest.current.ids);
        box.dataset.loading = "false";
        size.current = () => b.fit(width());
        setError(false);
        cancelExport = preparePng(async () => {
          if (working.current) return;
          try {
            const file = await createFile(b.exportCanvas());
            if (alive && !working.current) latest.current.result({ doc, file });
          } catch {
            if (alive) setError(true);
          }
        });
      })
      .catch(() => {
        if (alive) setError(true);
      });
    return () => {
      alive = false;
      cancelExport?.();
    };
  }, [draft, attempt, preparePng]);
  function magnify(z: number) {
    factor.current = Math.min(4, Math.max(0.5, z));
    size.current();
    setZoom(factor.current);
  }
  return (
    <>
      <div className="artArea" ref={area}>
        <div className="artSpace">
          <div
            className="paperBoard"
            data-empty={!view && draft.doc.items.length === 0 && draft.doc.bg === "#ffffff"}
            role="img"
            aria-label={
              draft.doc.items
                .map((o) => o.t)
                .filter(Boolean)
                .join(" ") || "Холст открытки"
            }
            ref={host}
          />
        </div>
      </div>
      {error && (
        <button className="problem" onClick={() => retry(attempt + 1)}>
          Не удалось подготовить открытку. Повторить
        </button>
      )}
      {!view && (
        <div className="magnify">
          <button aria-label="Уменьшить" onClick={() => magnify(zoom - 0.25)}>
            −
          </button>
          <button aria-label="Вписать в окно" onClick={() => magnify(1)}>
            {Math.round(zoom * 100)}%
          </button>
          <button aria-label="Увеличить" onClick={() => magnify(zoom + 0.25)}>
            +
          </button>
        </div>
      )}
    </>
  );
}
