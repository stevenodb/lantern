const SECONDS = 6;
const { PI, sin, exp, random, floor } = Math;

const whiteNoise = () => random() * 2 - 1;

/** A few seconds of generated wind, fireplace, crickets or heartbeat. */
export function generateNoise(kind: string, sampleRate: number): Float32Array<ArrayBuffer> {
  const samples = new Float32Array(sampleRate * SECONDS);
  let rumble = 0;

  for (let k = 0; k < samples.length; k++) {
    rumble = (rumble + 0.02 * whiteNoise()) / 1.02;
    samples[k] = sampleAt(kind, k / sampleRate, rumble);
  }

  if (kind === "fire") addCrackles(samples);
  return samples;
}

function sampleAt(kind: string, time: number, rumble: number): number {
  switch (kind) {
    case "wind":
      return rumble * (2.6 + 1.2 * sin((time * PI * 2) / 3));
    case "fire":
      return rumble * 1.6;
    case "crickets":
      return rumble * 0.8 + 0.1 * chirp(time, 4300, 1.5, 0) + 0.06 * chirp(time, 3900, 2, 0.8);
    default: {
      const beat = time % 1.2;
      return rumble * 1.2 + thump(beat, 1) + thump(beat - 0.28, 0.7);
    }
  }
}

function chirp(time: number, frequency: number, every: number, offset: number): number {
  const sinceStart = (time + offset) % every;
  if (sinceStart >= 0.36) return 0;
  return sin(2 * PI * frequency * time) * sin((PI * (sinceStart % 0.06)) / 0.06) ** 2;
}

function thump(time: number, strength: number): number {
  return time > 0 && time < 0.3 ? strength * sin(2 * PI * 62 * time) * exp(-time * 16) : 0;
}

function addCrackles(samples: Float32Array) {
  for (let count = 0; count < 70; count++) {
    const start = floor(random() * (samples.length - 2000));
    const strength = 0.15 + random() * 0.5;
    const length = 200 + random() * 1200;
    for (let k = 0; k < length; k++) {
      samples[start + k]! += whiteNoise() * strength * exp((-6 * k) / length);
    }
  }
}
