import { afterEach, beforeEach, expect, it, vi } from "vitest";

class FakeContext {
  state = "suspended";
  currentTime = 0;
  resume = vi.fn(async () => void (this.state = "running"));
  suspend = vi.fn(async () => void (this.state = "suspended"));
  close = vi.fn(async () => void (this.state = "closed"));
  constructor() {
    contexts.push(this);
  }
}

let contexts: FakeContext[];
let engine: typeof import("../src/audio/engine");

beforeEach(async () => {
  contexts = [];
  vi.useFakeTimers({ toFake: ["performance"] });
  vi.stubGlobal("AudioContext", FakeContext);
  vi.stubGlobal("navigator", { audioSession: { type: "auto" } });
  vi.resetModules();
  engine = await import("../src/audio/engine");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function tapAfter(milliseconds: number, clockRuns: boolean) {
  vi.advanceTimersByTime(milliseconds);
  if (clockRuns) contexts.at(-1)!.currentTime += milliseconds / 1000;
  engine.repairAudioDuringTap();
}

it("starts over on a tap when the sound is stuck", () => {
  engine.unlockAudioDuringTap();
  tapAfter(1000, false);
  expect(contexts).toHaveLength(2);
  expect(contexts[0]!.close).toHaveBeenCalled();
  expect(contexts[1]!.state).toBe("running");
});

it("notices stuck sound during quick taps too", () => {
  engine.unlockAudioDuringTap();
  tapAfter(300, false);
  tapAfter(300, false);
  expect(contexts).toHaveLength(2);
});

it("keeps sound that works, and sound that only just started", () => {
  engine.unlockAudioDuringTap();
  tapAfter(100, false);
  tapAfter(1000, true);
  tapAfter(1000, true);
  expect(contexts).toHaveLength(1);
});

it("releases the sound while away, until the next tap or return", () => {
  engine.unlockAudioDuringTap();
  engine.releaseAudioWhileAway();
  expect(contexts[0]!.state).toBe("suspended");
  engine.audioContext();
  expect(contexts[0]!.state).toBe("suspended");
  engine.resumeAudioIfStarted();
  expect(contexts[0]!.state).toBe("running");
});

it("keeps playing in another tab where the browser has no audio session", () => {
  vi.stubGlobal("navigator", {});
  engine.unlockAudioDuringTap();
  engine.releaseAudioWhileAway();
  expect(contexts[0]!.state).toBe("running");
});

it("does not start sound because of a tap before the game needed any", () => {
  engine.repairAudioDuringTap();
  expect(contexts).toHaveLength(0);
});
