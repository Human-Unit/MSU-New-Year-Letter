import * as Konva from "./konva";
import { type Item, type Doc, colors, height, nativeSize } from "./model";
import { outline } from "./paths";

type Pictures = Record<string, HTMLImageElement>;
function picture(image: HTMLImageElement, w: number, h: number, o?: Item) {
  const z = o?.crop ?? 1,
    scale = Math.max(w / image.width, h / image.height) * z;
  const width = w / scale,
    height = h / scale;
  return new Konva.Image({
    image,
    width: w,
    height: h,
    crop: {
      width,
      height,
      x: (image.width - width) * (o?.cx ?? 0.5),
      y: (image.height - height) * (o?.cy ?? 0.5),
    },
  });
}
function shape(o: Item, images: Pictures): Konva.Shape | Konva.Group {
  const fill = o.c;
  const pic = images[o.photo ? "user:" + o.photo : o.k];
  if (pic) {
    const scale = nativeSize(o.k) ? 1 : (o.photo ? 820 : 620) / Math.max(pic.width, pic.height);
    return picture(pic, pic.width * scale, pic.height * scale, o);
  }
  const path = outline(o.k);
  if (path) return new Konva.Path({ data: path.data, fill });
  switch (o.k) {
    case "text":
      return new Konva.Text({
        text: o.t || " ",
        width: 940,
        fontFamily: "NT Somic",
        fontSize: o.size ?? 86,
        fontStyle: String(o.weight ?? 700),
        align: o.align ?? "center",
        lineHeight: o.line ?? 1.12,
        letterSpacing: o.spacing ?? 0,
        fill,
      });
    case "circle":
      return new Konva.Circle({ radius: 165, fill });
    case "line":
      return new Konva.Rect({ width: 520, height: 14, fill });
    case "rect":
      return new Konva.Rect({ width: 500, height: 290, fill });
    case "star":
      return new Konva.Star({ numPoints: 4, innerRadius: 23, outerRadius: 125, fill });
    case "crescent":
      return new Konva.Path({ data: "M163 4 A148 148 0 1 0 292 191 A153 153 0 0 1 163 4Z", fill });
    case "slope":
      return new Konva.Line({ points: [0, 225, 1080, 0, 1080, 370, 0, 370], fill, closed: true });
    case "snow": {
      const g = new Konva.Group();
      for (let i = 0; i < 6; i++)
        g.add(
          new Konva.Path({
            data: "M0 0V-138 M-32 -112L0 -80L32 -112M-46 -76L0 -35L46 -76",
            stroke: fill,
            strokeWidth: 13,
            rotation: i * 60,
            lineCap: "round",
          }),
        );
      return g;
    }
    case "confetti": {
      const g = new Konva.Group();
      for (let i = 0; i < 32; i++)
        g.add(
          new Konva.Rect({
            width: 11,
            height: 28,
            x: (i * 133) % 748,
            y: (i * i * 19) % 350,
            rotation: i * 37,
            fill: i % 3 ? fill : colors[2],
          }),
        );
      return g;
    }
    default:
      throw Error("asset");
  }
}
export function paint(root: Konva.Layer, d: Doc, images: Pictures) {
  root.destroyChildren();
  const h = height(d);
  const bg = images[d.bg]
    ? picture(images[d.bg], 1080, h)
    : new Konva.Rect({
        width: 1080,
        height: h,
        ...(d.bg.startsWith("#")
          ? { fill: d.bg }
          : {
              fillLinearGradientStartPoint: { x: 0, y: 0 },
              fillLinearGradientEndPoint: { x: 540, y: h },
              fillLinearGradientColorStops:
                d.bg === "ice" ? [0, "#ffffff", 1, "#aecbff"] : [0, "#3a53d1", 1, "#081454"],
            }),
      });
  bg.listening(false);
  root.add(bg);
  for (const o of d.items) {
    const part = shape(o, images);
    const bounds = part.getClientRect();
    part.position({ x: -bounds.x - bounds.width / 2, y: -bounds.y - bounds.height / 2 });
    part.listening(false);
    const box = new Konva.Group({
      id: o.id,
      x: o.x,
      y: o.y,
      rotation: o.r,
      scaleX: o.s,
      scaleY: o.s,
      opacity: o.a,
      draggable: !o.lock,
      listening: !o.lock,
    });
    box.add(
      new Konva.Rect({
        x: -bounds.width / 2,
        y: -bounds.height / 2,
        width: bounds.width,
        height: bounds.height,
        fill: "transparent",
      }),
      part,
    );
    root.add(box);
  }
  root.draw();
}
export function board(
  host: HTMLDivElement,
  select: (id: string) => void,
  change: (items: Item[]) => void,
  busy: () => void,
) {
  Konva.settings.pixelRatio = Math.min(window.devicePixelRatio, 2);
  const stage = new Konva.Stage({ container: host, width: 1, height: 1 });
  const base = new Konva.Layer(),
    overlay = new Konva.Layer();
  stage.add(base, overlay);
  const tr = new Konva.Transformer({
    enabledAnchors: ["top-left", "top-right", "bottom-left", "bottom-right"],
    keepRatio: true,
    flipEnabled: false,
    borderStroke: colors[0],
    anchorStroke: colors[0],
    anchorCornerRadius: 30,
    rotateAnchorOffset: 30,
    ignoreStroke: true,
    boundBoxFunc: (old, n) => (n.width < 12 || n.height < 5 ? old : n),
  });
  const guides = [0, 1].map(
    () => new Konva.Line({ stroke: "#e32257", listening: false, dash: [7, 5], visible: false }),
  );
  overlay.add(...guides, tr);
  let doc: Doc,
    scale = 1;
  const nodes = () => base.getChildren().slice(1);
  function focus(ids: string[]) {
    tr.nodes(nodes().filter((n) => ids.includes(n.id()) && n.listening()));
    overlay.batchDraw();
  }
  function fit(width: number) {
    // Bound preview backing buffers even on a high-DPI tablet at 400% zoom.
    width = Math.min(width, (4096 * 1080) / (height(doc) * Konva.settings.pixelRatio));
    scale = width / 1080;
    stage.size({ width, height: height(doc) * scale });
    base.scale({ x: scale, y: scale });
    tr.anchorSize(width < 380 ? 16 : 12);
    tr.forceUpdate();
    stage.batchDraw();
  }
  base.on("dragstart", busy);
  tr.on("transformstart", busy);
  stage.on("mousedown touchstart", (e) => {
    if ("touches" in e.evt && e.evt.touches.length > 1) return;
    if (e.target === stage) select("");
    else if (!tr.isAncestorOf(e.target)) {
      const id = e.target.getParent()?.id();
      if (id) select(id);
    }
  });
  base.on("dragmove", (e) => {
    const n = e.target;
    const dx = 540 - n.x(),
      dy = height(doc) / 2 - n.y();
    const snapX = Math.abs(dx) * scale < 7,
      snapY = Math.abs(dy) * scale < 7;
    if (snapX) n.x(540);
    if (snapY) n.y(height(doc) / 2);
    guides[0].points([540 * scale, 0, 540 * scale, stage.height()]).visible(snapX);
    guides[1].points([0, stage.height() / 2, stage.width(), stage.height() / 2]).visible(snapY);
  });
  let pending = 0;
  function finish() {
    guides.forEach((g) => g.hide());
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(() => {
      const items = nodes().map((n, i) => ({
        ...doc.items[i],
        x: Math.max(0, Math.min(1080, n.x())),
        y: Math.max(0, Math.min(height(doc), n.y())),
        s: Math.max(0.05, Math.min(6, n.scaleX())),
        r: n.rotation() % 360,
      }));
      change(items);
    });
  }
  base.on("dragend", finish);
  tr.on("transformend", finish);
  return {
    fit,
    focus,
    draw(next: Doc, images: Pictures, width: number, ids: string[]) {
      cancelAnimationFrame(pending);
      tr.nodes([]);
      doc = next;
      paint(base, doc, images);
      fit(width);
      focus(ids);
    },
    stop() {
      tr.stopTransform();
      nodes().forEach((n) => n.stopDrag());
    },
    exportCanvas() {
      base.scale({ x: 1, y: 1 });
      try {
        return base.toCanvas({ width: 1080, height: height(doc), pixelRatio: 1 });
      } finally {
        base.scale({ x: scale, y: scale });
      }
    },
    destroy() {
      cancelAnimationFrame(pending);
      stage.destroy();
    },
  };
}
