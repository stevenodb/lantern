/** Waits this long. Rejects as soon as the signal is aborted. */
export function sleep(milliseconds: number, signal: AbortSignal): Promise<void> {
  return abortable(signal, (done) => {
    const timer = setTimeout(done, milliseconds);
    return () => clearTimeout(timer);
  });
}

/**
 * Turns something that reports back with a callback into a promise that can be aborted.
 * `start` receives that callback and returns how to clean up; `cleanUp` runs exactly once, whichever comes first.
 */
export function abortable(signal: AbortSignal, start: (done: () => void) => () => void): Promise<void> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const onAbort = () => {
      cleanUp();
      reject(signal.reason);
    };
    const cleanUp = start(() => {
      signal.removeEventListener("abort", onAbort);
      cleanUp();
      resolve();
    });
    signal.addEventListener("abort", onAbort, { once: true });
  });
}
