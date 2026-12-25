import { ignoreFailure } from "../async";

declare global {
  interface Navigator {
    audioSession?: { type: string };
  }
}

const LOAD_TIMEOUT_MS = 8000;

let context: AudioContext | undefined;
const sounds = new Map<string, Promise<AudioBuffer>>();

export function audioContext(): AudioContext {
  if (!context) {
    playEvenWithRingSwitchOff();
    context = new AudioContext();
  }
  if (context.state !== "running") context.resume().catch(ignoreFailure);
  return context;
}

/** Browsers only allow sound after a tap, so this has to be called directly from a click handler. */
export function unlockAudioDuringTap() {
  audioContext();
}

export function resumeAudioIfStarted() {
  if (context) audioContext();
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
