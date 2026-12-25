let lock: WakeLockSentinel | undefined;

export const canKeepScreenOn = "wakeLock" in navigator;

/** Keeps the screen on during a game, where the browser supports it. */
export async function keepScreenOn() {
  try {
    lock = await navigator.wakeLock.request("screen");
  } catch {
    // not supported or not allowed: the setup screen explains what to do
  }
}

export function letScreenSleep() {
  lock?.release().catch(() => {});
  lock = undefined;
}
