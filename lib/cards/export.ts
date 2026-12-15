export function createFile(canvas: HTMLCanvasElement) {
  return new Promise<File>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob || blob.type !== "image/png") return reject(new Error("PNG"));
      try {
        resolve(new File([blob], "fmgu-newyear-2027.png", { type: blob.type }));
      } catch (error) {
        reject(error);
      }
    }, "image/png");
  });
}

export function canShare(file: File) {
  try {
    return typeof navigator.share === "function" &&
      typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}
