import { test as base, expect, type Locator, type Page } from "@playwright/test";
import { defaultSettings, type Settings } from "../src/settings";

export { expect };

declare global {
  interface Window {
    heard: string[];
    phoneVoices?: SpeechSynthesisVoice[];
  }
}

export class Game {
  readonly title: Locator;
  readonly line: Locator;
  readonly clock: Locator;
  readonly pause: Locator;
  readonly deal: Locator;

  constructor(private readonly page: Page) {
    this.title = page.locator("#who");
    this.line = page.locator("#line");
    this.clock = page.locator("#clock");
    this.pause = page.locator("#pause");
    this.deal = page.locator("#start");
  }

  /** Opens the page with these settings, as if they had been saved on an earlier visit. */
  async open(changes: Partial<Settings> = {}) {
    const settings: Settings = { ...defaultSettings(), backgroundSound: "", ...changes };
    await this.page.addInitScript((stored) => {
      if (!localStorage.getItem("lantern")) localStorage.setItem("lantern", stored);
    }, asStored(settings));
    await this.page.goto("/");
    return settings;
  }

  async begin() {
    await this.deal.click();
    await this.page.getByRole("button", { name: "Begin the night" }).click();
  }

  /** Skips within a single task, so the night cannot move on by itself in between. */
  async skipTo(title: string) {
    await this.page.evaluate((wanted) => {
      const who = document.getElementById("who")!;
      const skip = document.getElementById("skip")!;
      for (let step = 0; who.textContent !== wanted; step++) {
        if (step > 100) throw new Error(`The night has no step "${wanted}"`);
        skip.click();
      }
    }, title);
  }

  async secondsLeft() {
    const [minutes, seconds] = (await this.clock.innerText()).split(":").map(Number);
    return minutes! * 60 + seconds!;
  }

  /** The recordings played so far, such as "seer_wake", and lines read by the backup voice. */
  heard() {
    return this.page.evaluate(() => window.heard);
  }

  card(name: string) {
    return this.page.locator(".card", { hasText: new RegExp(`^${name}$`) });
  }
}

function asStored(settings: Settings) {
  return JSON.stringify({
    players: settings.players,
    counts: settings.cards,
    sets: settings.visibleSets,
    lone: settings.loneWolfMayLook,
    sound: settings.backgroundSound,
    backupVoice: settings.backupVoice,
    quick: settings.shortCalls,
    pace: settings.secondsToAct,
    gap: settings.secondsBetweenCalls,
    talk: settings.discussionMinutes,
  });
}

export const test = base.extend<{ speed: number; game: Game }>({
  speed: [1, { option: true }],
  game: async ({ page, speed }, use) => {
    await page.addInitScript(listenToSound);
    if (speed !== 1) await page.addInitScript(speedUp, speed);
    const errors: Error[] = [];
    page.on("pageerror", (error) => errors.push(error));
    await use(new Game(page));
    expect(errors).toEqual([]);
  },
});

/** Runs in the page: notes the file name of every recording when it starts playing. */
function listenToSound() {
  window.heard = [];
  const fileNames = new WeakMap<object, string>();

  const originalFetch = window.fetch;
  window.fetch = async (input, init) => {
    const response = await originalFetch(input, init);
    const originalArrayBuffer = response.arrayBuffer.bind(response);
    response.arrayBuffer = async () => {
      const bytes = await originalArrayBuffer();
      fileNames.set(bytes, String(input).replace(/^.*\/|\.mp3$/g, ""));
      return bytes;
    };
    return response;
  };

  const decode = BaseAudioContext.prototype.decodeAudioData;
  BaseAudioContext.prototype.decodeAudioData = async function (bytes: ArrayBuffer) {
    const name = fileNames.get(bytes);
    const buffer = await decode.call(this, bytes);
    if (name) fileNames.set(buffer, name);
    return buffer;
  };

  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...when) {
    const name = this.buffer && fileNames.get(this.buffer);
    if (name && name !== "tap") window.heard.push(name);
    start.apply(this, when);
  };

  Object.defineProperty(window, "speechSynthesis", {
    value: Object.assign(new EventTarget(), {
      cancel: () => {},
      getVoices: () => window.phoneVoices ?? [],
      speak: (utterance: SpeechSynthesisUtterance) => {
        window.heard.push(`backup voice: ${utterance.text}`);
        setTimeout(() => utterance.onend?.(new Event("end") as SpeechSynthesisEvent), 100);
      },
    }),
  });
}

/** Runs in the page: makes the clock, the timers and the recordings go faster. */
function speedUp(factor: number) {
  const realNow = Date.now.bind(Date);
  const opened = realNow();
  Date.now = () => opened + (realNow() - opened) * factor;

  const realSetTimeout = window.setTimeout;
  window.setTimeout = ((callback: () => void, delay = 0) =>
    realSetTimeout(callback, delay / factor)) as typeof window.setTimeout;

  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...when) {
    this.playbackRate.value = factor;
    start.apply(this, when);
  };
}
