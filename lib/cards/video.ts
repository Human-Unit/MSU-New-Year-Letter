import { prepareScene } from "./gif";
import { effectTrack, type Model } from "./model";

export async function makeVideo(model: Model, signal: AbortSignal, progress: (percent: number) => void, sound = true) {
  signal.throwIfAborted();
  const mimeType = ["avc1.42001f", "avc1"].map(codec =>
    "video/mp4;codecs=" + codec + (sound ? ",mp4a.40.2" : "")
  ).find(type => window.MediaRecorder?.isTypeSupported(type));
  if (!HTMLCanvasElement.prototype.captureStream || !window.MediaRecorder) throw Error("unsupported");
  if (!mimeType || (sound && !window.AudioContext)) {
    throw Error(sound && MediaRecorder.isTypeSupported("video/mp4;codecs=avc1") ? "audio" : "unsupported");
  }
  const audio = sound ? new AudioContext() : null;
  const stream = new MediaStream();
  try {
    const [scene, track] = await Promise.all([
      prepareScene(model, signal, progress, true),
      audio && loadTrack(audio, signal, effectTrack(model.gift?.effect)).catch(() => {
        signal.throwIfAborted();
        throw Error("audio");
      }),
    ]);
    signal.throwIfAborted();
    if (document.hidden) throw Error("hidden");
    scene.draw(0);
    stream.addTrack(scene.stage.captureStream(30).getVideoTracks()[0]);
    let source: AudioBufferSourceNode | undefined;
    if (audio && track) {
      const destination = audio.createMediaStreamDestination();
      stream.addTrack(destination.stream.getAudioTracks()[0]);
      source = audio.createBufferSource();
      source.buffer = track;
      source.connect(destination);
    }
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4500000 });
    return await new Promise<Blob>((resolve, reject) => {
      let frame = 0, last = 0;
      const chunks: Blob[] = [];
      const duration = scene.end * scene.stepMs;
      // MediaRecorder timestamps video in real time. The Web Audio clock can
      // stall while the first sound is scheduled after a silent roulette.
      const clock = () => performance.now();
      const start = clock();
      const timeout = window.setTimeout(() => fail(Error("timeout")), duration + 8000);
      function clean() {
        cancelAnimationFrame(frame);
        clearTimeout(timeout);
        document.removeEventListener("visibilitychange", hidden);
        signal.removeEventListener("abort", abort);
      }
      function fail(error: unknown) {
        clean();
        reject(error);
        if (recorder.state !== "inactive") recorder.stop();
      }
      function abort() { fail(signal.reason); }
      function hidden() { if (document.hidden) fail(Error("hidden")); }
      function draw() {
        try {
          const time = clock() - start;
          scene.draw(Math.min(scene.end, time / scene.stepMs));
          const next = 15 + Math.floor(84 * time / duration);
          if (next !== last) progress(Math.min(99, next));
          last = next;
          if (time >= duration) recorder.stop();
          else frame = requestAnimationFrame(draw);
        } catch (error) { fail(error); }
      }
      recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      recorder.onerror = () => fail(Error("record"));
      recorder.onstop = () => {
        clean();
        if (!chunks.length || clock() - start < duration) return reject(Error("incomplete"));
        resolve(new Blob(chunks, { type: "video/mp4" }));
      };
      try {
        signal.addEventListener("abort", abort);
        document.addEventListener("visibilitychange", hidden);
        recorder.start();
        if (source && audio) source.start(audio.currentTime + scene.travelMs / 1000);
        frame = requestAnimationFrame(draw);
      } catch (error) { fail(error); }
    });
  } finally {
    stream.getTracks().forEach(track => track.stop());
    await audio?.close();
  }
}

async function loadTrack(audio: AudioContext, signal: AbortSignal, path: string) {
  const deadline = AbortSignal.timeout(12000);
  await Promise.race([audio.resume(), new Promise<never>((_, reject) => {
    deadline.addEventListener("abort", () => reject(Error("audio")), { once: true });
  })]);
  const response = await fetch(path, { signal: AbortSignal.any([signal, deadline]) });
  if (!response.ok) throw Error("audio");
  return audio.decodeAudioData(await response.arrayBuffer());
}
