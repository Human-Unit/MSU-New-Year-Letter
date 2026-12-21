import { GIFEncoder, applyPalette, quantize } from "gifenc";

// Match RGB565 bins to the global palette once. A stable mapping keeps static
// colours from flickering as different cards enter the frame.
function colorTable(palette: number[][]) {
  const rgb = new Uint8ClampedArray(65536 * 4);
  for (let i = 0; i < 65536; i++) {
    rgb[i * 4] = (i >> 11) * 255 / 31;
    rgb[i * 4 + 1] = ((i >> 5) & 63) * 255 / 63;
    rgb[i * 4 + 2] = (i & 31) * 255 / 31;
    rgb[i * 4 + 3] = 255;
  }
  return applyPalette(rgb, palette);
}

type GifSetup = { sample: Uint8ClampedArray; width: number; height: number };
type GifFrame = { data: Uint8ClampedArray; delay: number; final: boolean };
export type GifInput = GifSetup | GifFrame;

export function createEncoder({ sample, width, height }: GifSetup) {
  const palette = quantize(sample, 247);
  palette.push([255,255,255], [16,16,16], [19,47,193], [193,19,22],
    [255,204,117], [197,237,255], [255,247,220], [255,112,129]);
  const lookup = colorTable(palette);
  const transparentIndex = palette.length;
  palette.push([0, 0, 0]);
  const previous = new Uint8Array(width * height);
  const pixels = new Uint8Array(width * height);
  const gif = GIFEncoder();
  let first = true;
  return ({ data, delay, final }: GifFrame) => {
    // Keep the previous frame under transparent pixels. Always write the
    // first frame in full so restarting the loop clears the final card.
    for (let i = 0, j = 0; i < pixels.length; i++, j += 4) {
      const rgb = ((data[j] & 248) << 8) | ((data[j + 1] & 252) << 3) | (data[j + 2] >> 3);
      const color = lookup[rgb];
      pixels[i] = !first && previous[i] === color ? transparentIndex : color;
      previous[i] = color;
    }
    gif.writeFrame(pixels, width, height, {
      dispose: 1, transparent: !first, transparentIndex,
      palette: first ? palette : undefined, repeat: 0,
      delay,
    });
    first = false;
    if (final) {
      gif.finish();
      return new Blob([gif.bytes()], { type: "image/gif" });
    }
  };
}
