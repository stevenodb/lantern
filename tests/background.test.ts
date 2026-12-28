import { beforeEach, expect, it, vi } from "vitest";
import { Background } from "../src/audio/background";
import { audioContext } from "../src/audio/engine";
import { defaultSettings } from "../src/settings";

vi.mock("../src/audio/engine", () => ({ audioContext: vi.fn(), loadSound: vi.fn() }));

let sources: { start: () => void; stop: ReturnType<typeof vi.fn> }[];

function fakeContext() {
  const context = {
    sampleRate: 8000,
    currentTime: 10,
    createGain: () => ({ context, connect: () => {}, gain: { value: 1, setTargetAtTime: () => {} } }),
    createBuffer: () => ({ duration: 1, copyToChannel: () => {} }),
    createBufferSource: () => {
      const source = { connect: () => {}, start: vi.fn(), stop: vi.fn() };
      sources.push(source);
      return source;
    },
  };
  return context as unknown as AudioContext;
}

const settle = () => new Promise((resolve) => setTimeout(resolve));

beforeEach(() => {
  sources = [];
  vi.mocked(audioContext).mockReturnValue(fakeContext());
});

it("stops after fading out, instead of playing on silently", async () => {
  const background = new Background(defaultSettings());
  background.fadeIn();
  await settle();
  background.fadeOut();
  expect(sources[0]!.stop).toHaveBeenCalledWith(12);
});

it("does not start when it was turned off while loading", async () => {
  const background = new Background(defaultSettings());
  background.fadeIn();
  background.fadeOut();
  await settle();
  expect(sources).toHaveLength(0);
});

it("starts again after the stuck sound was replaced", async () => {
  const background = new Background(defaultSettings());
  background.fadeIn();
  await settle();
  vi.mocked(audioContext).mockReturnValue(fakeContext());
  background.fadeIn();
  await settle();
  expect(sources).toHaveLength(2);
});
