import type { Settings } from "../settings";
import { audioContext, loadSound } from "./engine";
import { generateNoise } from "./noise";

const VOLUME = 0.3;
const SCENE_PREFIX = "rec:";

/** The looping sound that covers the noise of cards moving. */
export class Background {
  private volume?: GainNode;
  private source?: AudioBufferSourceNode;
  private playing?: string;

  constructor(private readonly settings: Settings) {}

  /** Fades in the chosen sound, switching to it if another one is running. */
  async start() {
    const wanted = this.settings.backgroundSound;
    if (!wanted) return;
    try {
      const context = audioContext();
      this.volume ??= silentGain(context);
      fadeTo(this.volume, VOLUME, 0.6);
      if (this.playing === wanted) return;

      const scene = wanted.startsWith(SCENE_PREFIX)
        ? await loadSound(`assets/bg/${wanted.slice(SCENE_PREFIX.length)}.mp3`)
        : undefined;
      // the choice may have changed while loading
      if (wanted !== this.settings.backgroundSound || this.playing === wanted) return;

      this.source?.stop();
      this.source = scene
        ? loop(scene.getChannelData(0).slice(), scene.sampleRate, this.volume)
        : loop(generateNoise(wanted, context.sampleRate), context.sampleRate, this.volume);
      this.playing = wanted;
    } catch {
      // the game works without background sound
    }
  }

  stop() {
    if (this.volume) fadeTo(this.volume, 0, 0.3);
  }
}

function silentGain(context: AudioContext): GainNode {
  const gain = context.createGain();
  gain.gain.value = 0;
  gain.connect(context.destination);
  return gain;
}

function fadeTo(gain: GainNode, level: number, seconds: number) {
  gain.gain.setTargetAtTime(level, gain.context.currentTime, seconds);
}

/** Plays the samples round and round, blending the end into the start so there is no click. */
function loop(samples: Float32Array<ArrayBuffer>, sampleRate: number, gain: GainNode): AudioBufferSourceNode {
  const blend = Math.floor(sampleRate / 4);
  const tail = samples.length - blend;
  for (let k = 0; k < blend; k++) {
    const share = k / blend;
    samples[tail + k] = samples[tail + k]! * (1 - share) + samples[k]! * share;
  }

  const buffer = gain.context.createBuffer(1, samples.length, sampleRate);
  buffer.copyToChannel(samples, 0);

  const source = gain.context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.loopStart = 0.25;
  source.loopEnd = buffer.duration;
  source.connect(gain);
  source.start(0, 0.25);
  return source;
}
