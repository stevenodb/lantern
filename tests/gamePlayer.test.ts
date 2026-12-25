import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Background } from "../src/audio/background";
import type { Narrator } from "../src/audio/narrator";
import { GamePlayer } from "../src/gamePlayer";
import { nightScript } from "../src/nightScript";
import { loadSavedGame } from "../src/savedGame";
import { defaultSettings } from "../src/settings";
import type { PlayScreen } from "../src/ui/playScreen";

const SECOND = 1000;

const night = nightScript({
  ...defaultSettings(),
  cards: { seer: 1 },
  secondsToAct: 8,
  secondsBetweenCalls: 2,
  discussionMinutes: 5,
});

beforeEach(() => {
  vi.useFakeTimers();
  const stored = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function openPage() {
  const page = { title: "", canGoBack: false, clock: "", paused: false, spoken: [] as string[] };
  const narrator = { say: async (text: string) => void page.spoken.push(text), silenceBackupVoice: () => {} };
  const background = { fadeIn: () => {}, fadeOut: () => {} };
  const screen = {
    show: (step: { title: string }, canGoBack: boolean) => {
      page.title = step.title;
      page.canGoBack = canGoBack;
    },
    showClock: (seconds: number) => (page.clock = `${seconds}s`),
    showPaused: (paused: boolean) => (page.paused = paused),
  };
  const player = new GamePlayer(
    narrator as unknown as Narrator,
    background as unknown as Background,
    screen as unknown as PlayScreen,
  );
  return { page, player };
}

function refresh(old: GamePlayer) {
  (old as unknown as { playback: AbortController }).playback.abort();
  const opened = openPage();
  const saved = loadSavedGame();
  if (saved) opened.player.restore(saved);
  return { ...opened, saved };
}

async function startAndPlayUntil(title: string) {
  const opened = openPage();
  opened.player.start(night);
  while (opened.page.title !== title) await vi.advanceTimersByTimeAsync(100);
  return opened;
}

it("comes back paused at the same step, and reads its line again on resume", async () => {
  const { player } = await startAndPlayUntil("Seer");
  await vi.advanceTimersByTimeAsync(3 * SECOND);

  const after = refresh(player);
  await vi.advanceTimersByTimeAsync(60 * SECOND);
  expect(after.page).toMatchObject({ title: "Seer", paused: true, spoken: [] });

  after.player.togglePause();
  await vi.advanceTimersByTimeAsync(0);
  expect(after.page.paused).toBe(false);
  expect(after.page.spoken).toEqual([expect.stringMatching(/^Seer, wake up/)]);
});

it("keeps the discussion clock running through a refresh", async () => {
  const { player } = await startAndPlayUntil("Discuss");
  await vi.advanceTimersByTimeAsync(100 * SECOND);

  const after = refresh(player);
  await vi.advanceTimersByTimeAsync(50 * SECOND);
  expect(after.page).toMatchObject({ title: "Discuss", paused: true });
  expect(parseInt(after.page.clock)).toBeCloseTo(150, -1);

  after.player.togglePause();
  await vi.advanceTimersByTimeAsync(151 * SECOND);
  expect(after.page.spoken).toEqual([
    "One minute remaining.",
    "Only 30 seconds left.",
    expect.stringMatching(/vote!$/),
  ]);
});

it("goes straight to the vote if the discussion ended in the meantime", async () => {
  const { player } = await startAndPlayUntil("Discuss");
  const after = refresh(player);
  await vi.advanceTimersByTimeAsync(20 * 60 * SECOND);
  expect(after.page).toMatchObject({ title: "Discuss", clock: "0s", spoken: [] });

  after.player.togglePause();
  await vi.advanceTimersByTimeAsync(0);
  expect(after.page.spoken).toEqual([expect.stringMatching(/vote!$/)]);
});

it("keeps a discussion paused that was paused before the refresh", async () => {
  const { player } = await startAndPlayUntil("Discuss");
  await vi.advanceTimersByTimeAsync(100 * SECOND);
  player.togglePause();

  const first = refresh(player);
  await vi.advanceTimersByTimeAsync(500 * SECOND);
  const second = refresh(first.player);
  expect(parseInt(second.page.clock)).toBeCloseTo(200, -1);
  expect(second.page).toMatchObject({ title: "Discuss", paused: true });
});

it("survives a second refresh without resuming", async () => {
  const { player } = await startAndPlayUntil("Seer");
  const second = refresh(refresh(player).player);
  expect(second.page).toMatchObject({ title: "Seer", paused: true });
});

it("forgets the game once it is ended or finished", async () => {
  const ended = await startAndPlayUntil("Seer");
  ended.player.stop();
  expect(refresh(ended.player).saved).toBeUndefined();

  const finished = await startAndPlayUntil("Reveal");
  expect(refresh(finished.player).saved).toBeUndefined();
});

it("goes back to a turn that was skipped, with its line and full time", async () => {
  const { page, player } = await startAndPlayUntil("Seer");
  await vi.advanceTimersByTimeAsync(5 * SECOND);
  page.spoken = [];
  player.skip();
  player.back();
  await vi.advanceTimersByTimeAsync(7 * SECOND);
  expect(page.spoken).toEqual([expect.stringMatching(/close/), expect.stringMatching(/^Seer, wake up/)]);
  await vi.advanceTimersByTimeAsync(2 * SECOND);
  expect(page.spoken.at(-1)).toBe("Seer, close your eyes.");
});

it("cannot go back from the first step", async () => {
  const { page, player } = await startAndPlayUntil("Get ready");
  expect(page.canGoBack).toBe(false);
  player.back();
  expect(page.title).toBe("Get ready");
  player.skip();
  expect(page.canGoBack).toBe(true);
});

it("plays on after going back while paused", async () => {
  const { page, player } = await startAndPlayUntil("Seer");
  player.togglePause();
  player.back();
  expect(page).toMatchObject({ title: "Lantern out", paused: false });
});

it.each(["running", "paused"])("gives back the time left when a %s discussion was skipped", async (state) => {
  const { page, player } = await startAndPlayUntil("Discuss");
  await vi.advanceTimersByTimeAsync(100 * SECOND);
  if (state === "paused") player.togglePause();
  player.skip();
  await vi.advanceTimersByTimeAsync(0);
  player.back();
  expect(parseInt(page.clock)).toBeCloseTo(200, -1);
});

it("remembers the skipped discussion time through a refresh", async () => {
  const { player } = await startAndPlayUntil("Discuss");
  await vi.advanceTimersByTimeAsync(100 * SECOND);
  player.skip();
  const after = refresh(player);
  expect(after.page.title).toBe("Vote");
  after.player.back();
  expect(after.page.title).toBe("Discuss");
  expect(parseInt(after.page.clock)).toBeCloseTo(200, -1);
});
