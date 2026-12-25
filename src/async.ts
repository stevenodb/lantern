export const ignoreFailure = () => {};

export function sleep(milliseconds: number, signal: AbortSignal): Promise<void> {
  return abortable(signal, (finish) => {
    const timer = setTimeout(finish, milliseconds);
    return () => clearTimeout(timer);
  });
}

/** Wraps a callback API in a promise. `start` returns the clean-up, which runs on finishing and on aborting. */
export function abortable(signal: AbortSignal, start: (finish: () => void) => () => void): Promise<void> {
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
