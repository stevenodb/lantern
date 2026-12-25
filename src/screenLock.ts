import { ignoreFailure } from "./async";

let lock: WakeLockSentinel | void;

export const canKeepScreenOn = "wakeLock" in navigator;

export async function keepScreenOn() {
  if (!canKeepScreenOn) return;
  lock = await navigator.wakeLock.request("screen").catch(ignoreFailure);
}

export function letScreenSleep() {
  lock?.release().catch(ignoreFailure);
  lock = undefined;
}
