import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { loadSound, playSound } from "../src/audio/engine";
import { Narrator } from "../src/audio/narrator";

vi.mock("../src/audio/engine", () => ({ loadSound: vi.fn(), playSound: vi.fn() }));

const LINE = "Seer, close your eyes.";

let heard: string[];

beforeEach(() => {
  heard = [];
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.stubGlobal(
    "SpeechSynthesisUtterance",
    class {
      onend?: () => void;
      constructor(readonly text: string) {}
    },
  );
  vi.stubGlobal("speechSynthesis", {
    speak: (utterance: { text: string; onend?: () => void }) => {
      heard.push(`backup voice: ${utterance.text}`);
      queueMicrotask(() => utterance.onend?.());
    },
    cancel: () => {},
  });
  vi.mocked(loadSound).mockImplementation(async (url) => ({ url, duration: 1 }) as unknown as AudioBuffer);
  vi.mocked(playSound).mockImplementation((buffer) => {
    heard.push((buffer as unknown as { url: string }).url);
    const source = { stop: () => {}, onended: undefined as (() => void) | undefined };
    queueMicrotask(() => source.onended?.());
    return source as unknown as AudioBufferSourceNode;
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const neverAborted = () => new AbortController().signal;

it("plays the recordings one after another, without the backup voice", async () => {
  await new Narrator().say(LINE, ["first.mp3", "second.mp3"], neverAborted());
  expect(heard).toEqual(["first.mp3", "second.mp3"]);
});

it("reads the line with the backup voice when a recording cannot be loaded", async () => {
  vi.mocked(loadSound).mockRejectedValue(new Error("offline"));
  await new Narrator().say(LINE, ["first.mp3"], neverAborted());
  expect(heard).toEqual([`backup voice: ${LINE}`]);
});

it("stays silent when stopped halfway", async () => {
  const playback = new AbortController();
  const saying = new Narrator().say(LINE, ["first.mp3", "second.mp3"], playback.signal);
  playback.abort();
  await expect(saying).rejects.toThrow();
  expect(heard).toEqual([]);
});
