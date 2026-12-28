import { ignoreFailure } from "../async";
import { NO_BACKGROUND_SOUND, RECORDED_SCENE_PREFIX, type Settings } from "../settings";
import { audioContext, loadSound } from "./engine";
import { generateNoise } from "./noise";

const VOLUME = 0.3;
const BLEND_SECONDS = 0.25;
const FADE_OUT_SECONDS = 2;

interface Loop {
  samples: Float32Array<ArrayBuffer>;
  sampleRate: number;
}

export class Background {
  private volume?: GainNode;
  private source?: AudioBufferSourceNode;
  private playing?: string;
  private isWanted = false;

  constructor(private readonly settings: Settings) {}

  fadeIn() {
    if (this.settings.backgroundSound === NO_BACKGROUND_SOUND) return;
    this.isWanted = true;
    this.fadeInChosenSound().catch(ignoreFailure);
  }

  fadeOut() {
    this.isWanted = false;
    this.playing = undefined;
    if (!this.volume) return;
    fadeTo(this.volume, 0, 0.3);
    this.source?.stop(this.volume.context.currentTime + FADE_OUT_SECONDS);
  }

  private async fadeInChosenSound() {
    const chosen = this.settings.backgroundSound;
    this.startOverInNewContext();
    this.volume ??= createSilentGain(audioContext());
    fadeTo(this.volume, VOLUME, 0.6);
    if (this.playing === chosen) return;

    const loop = await loadLoop(chosen);
    const isOutdated = this.settings.backgroundSound !== chosen || this.playing === chosen;
    if (isOutdated || !this.isWanted) return;

    this.source?.stop();
    this.source = playLoop(loop, this.volume);
    this.playing = chosen;
  }

  private startOverInNewContext() {
    if (!this.volume || this.volume.context === audioContext()) return;
    this.volume = this.source = this.playing = undefined;
  }
}

async function loadLoop(name: string): Promise<Loop> {
  if (name.startsWith(RECORDED_SCENE_PREFIX)) {
    const scene = await loadSound(`assets/bg/${name.slice(RECORDED_SCENE_PREFIX.length)}.mp3`);
    return { samples: scene.getChannelData(0).slice(), sampleRate: scene.sampleRate };
  }
  const { sampleRate } = audioContext();
  return { samples: generateNoise(name, sampleRate), sampleRate };
}

function playLoop({ samples, sampleRate }: Loop, output: GainNode): AudioBufferSourceNode {
  blendEndIntoStart(samples, Math.floor(sampleRate * BLEND_SECONDS));
  const buffer = output.context.createBuffer(1, samples.length, sampleRate);
  buffer.copyToChannel(samples, 0);

  const source = output.context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.loopStart = BLEND_SECONDS;
  source.loopEnd = buffer.duration;
  source.connect(output);
  source.start(0, BLEND_SECONDS);
  return source;
}

function blendEndIntoStart(samples: Float32Array, length: number) {
  const tail = samples.length - length;
  for (let i = 0; i < length; i++) {
    const startShare = i / length;
    samples[tail + i] = samples[tail + i]! * (1 - startShare) + samples[i]! * startShare;
  }
}

function createSilentGain(context: AudioContext): GainNode {
  const gain = context.createGain();
  gain.gain.value = 0;
  gain.connect(context.destination);
  return gain;
}

function fadeTo({ gain, context }: GainNode, level: number, timeConstant: number) {
  gain.setTargetAtTime(level, context.currentTime, timeConstant);
}
