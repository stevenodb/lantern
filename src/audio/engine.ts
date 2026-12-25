declare global {
  interface Navigator {
    /** Safari only. */
    audioSession?: { type: string };
  }
}

const LOAD_TIMEOUT_MS = 8000;

let created: AudioContext | undefined;
const files = new Map<string, Promise<AudioBuffer>>();

export const isAudioStarted = () => created !== undefined;

/**
 * The one audio context, created on first use and resumed if the browser suspended it.
 * Browsers only allow sound after a tap, so call this directly from click handlers.
 */
export function audioContext(): AudioContext {
  if (!created) {
    // plays even with the ring switch off
    if (navigator.audioSession) navigator.audioSession.type = "playback";
    created = new AudioContext();
  }
  if (created.state !== "running") created.resume().catch(() => {});
  return created;
}

/** Fetches and decodes a sound file, once. A failed load is tried again next time. */
export function loadSound(url: string): Promise<AudioBuffer> {
  let file = files.get(url);
  if (!file) {
    file = fetchAndDecode(url);
    files.set(url, file);
    file.catch(() => files.delete(url));
  }
  return file;
}

/** Plays a sound once, straight away. */
export function playSound(buffer: AudioBuffer): AudioBufferSourceNode {
  const context = audioContext();
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.destination);
  source.start();
  return source;
}

async function fetchAndDecode(url: string): Promise<AudioBuffer> {
  const response = await fetch(url, { signal: AbortSignal.timeout(LOAD_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return audioContext().decodeAudioData(await response.arrayBuffer());
}
