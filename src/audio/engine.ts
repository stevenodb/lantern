import { ignoreFailure } from "../async";

declare global {
  interface Navigator {
    audioSession?: { type: string };
  }
}

const LOAD_TIMEOUT_MS = 8000;

const STUCK_AFTER_MS = 500;

let context: AudioContext | undefined;
let isReleased = false;
let lastTap: { audioTime: number; at: number } | undefined;
const sounds = new Map<string, Promise<AudioBuffer>>();

export function audioContext(): AudioContext {
  if (!context) {
    playEvenWithRingSwitchOff();
    context = new AudioContext();
  }
  if (context.state !== "running" && !isReleased) context.resume().catch(ignoreFailure);
  return context;
}

/** Browsers only allow sound after a tap, so this has to be called directly from a click handler. */
export function unlockAudioDuringTap() {
  isReleased = false;
  if (isStuck()) discardContext();
  const { currentTime } = audioContext();
  if (lastTap?.audioTime !== currentTime) lastTap = { audioTime: currentTime, at: performance.now() };
}

export function repairAudioDuringTap() {
  if (context) unlockAudioDuringTap();
}

export function resumeAudioIfStarted() {
  isReleased = false;
  if (context) audioContext();
}

/** An iPhone can keep showing the game as playing after it is closed, and then stay silent the next time. */
export function releaseAudioWhileAway() {
  if (!navigator.audioSession) return;
  isReleased = true;
  lastTap = undefined;
  context?.suspend().catch(ignoreFailure);
}

// Safari can claim that sound is running while its clock stands still. Only a new context helps then.
const isStuck = () =>
  context !== undefined &&
  lastTap?.audioTime === context.currentTime &&
  performance.now() - lastTap.at > STUCK_AFTER_MS;

function discardContext() {
  context?.close().catch(ignoreFailure);
  context = undefined;
  lastTap = undefined;
}

export function loadSound(url: string): Promise<AudioBuffer> {
  let sound = sounds.get(url);
  if (!sound) {
    sound = fetchAndDecode(url);
    sounds.set(url, sound);
    const allowRetry = () => sounds.delete(url);
    sound.catch(allowRetry);
  }
  return sound;
}

export function playSound(buffer: AudioBuffer): AudioBufferSourceNode {
  const source = audioContext().createBufferSource();
  source.buffer = buffer;
  source.connect(audioContext().destination);
  source.start();
  return source;
}

async function fetchAndDecode(url: string): Promise<AudioBuffer> {
  const response = await fetch(url, { signal: AbortSignal.timeout(LOAD_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return audioContext().decodeAudioData(await response.arrayBuffer());
}

function playEvenWithRingSwitchOff() {
  if (navigator.audioSession) navigator.audioSession.type = "playback";
}
