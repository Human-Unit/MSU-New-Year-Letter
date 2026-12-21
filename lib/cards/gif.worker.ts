import { createEncoder, type GifInput } from "./gif-encoder";

let encode: ReturnType<typeof createEncoder>;
self.onmessage = ({ data }: MessageEvent<GifInput>) => {
  if ("sample" in data) {
    encode = createEncoder(data);
    self.postMessage(null);
  } else {
    self.postMessage(encode(data) ?? null);
  }
};
