// The first isolated export starts on the next task. During typing or dragging,
// keep only the newest settled frame and never run two encoders for one editor.
export function createPngQueue(now = () => performance.now()) {
  let lastRequest = -Infinity;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let busy = false;
  let pending: { run: () => Promise<void>; due: number } | undefined;

  function arm() {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    if (busy || !pending) return;
    timer = setTimeout(() => {
      timer = undefined;
      const job = pending;
      if (!job) return;
      pending = undefined;
      busy = true;
      // The caller handles encoding errors and ignores stale results.
      void job.run().finally(() => {
        busy = false;
        arm();
      });
    }, Math.max(0, pending.due - now()));
  }

  return (run: () => Promise<void>, editing = false) => {
    const time = now();
    const job = { run, due: time + (editing ? 280 : time - lastRequest < 250 ? 90 : 0) };
    lastRequest = time;
    pending = job;
    arm();
    return () => {
      if (pending === job) {
        pending = undefined;
        arm();
      }
    };
  };
}
