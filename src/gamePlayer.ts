import { sleep } from "./abortable";
import type { Background } from "./audio/background";
import type { Narrator } from "./audio/narrator";
import { type Clip, recordingUrl, textOf } from "./narration";
import type { Step } from "./nightScript";
import type { PlayScreen } from "./ui/playScreen";

/** Spoken during the discussion, by seconds left. */
export const COUNTDOWN_WARNINGS: Readonly<Record<number, Clip>> = { 60: "timer_1min", 30: "timer_30sec" };

const TICK_MS = 200;

const hasBackgroundSound = (step: Step) => step.kind !== "countdown" && step.kind !== "end";

/** Plays the steps of a night one after another, and handles pause and skip. */
export class GamePlayer {
  private steps: Step[] = [];
  private index = 0;
  private current = new AbortController();
  private isPaused = false;
  private lastWarning?: Clip;

  /** While waiting after a step: when that ends. */
  private waitEndsAt?: number;
  /** After pausing during such a wait: how many milliseconds are left. */
  private waitRemaining?: number;

  constructor(
    private readonly narrator: Narrator,
    private readonly background: Background,
    private readonly screen: PlayScreen,
  ) {}

  start(night: Step[]) {
    this.stop();
    this.steps = night;
    this.index = 0;
    this.lastWarning = undefined;
    this.setPaused(false);
    this.background.start();
    this.play();
  }

  stop() {
    this.current.abort();
    this.narrator.silencePhone();
    this.background.stop();
  }

  togglePause() {
    this.setPaused(!this.isPaused);
    if (this.isPaused) {
      this.waitRemaining = this.waitEndsAt && this.waitEndsAt - Date.now();
      this.current.abort();
      this.background.stop();
    } else {
      if (hasBackgroundSound(this.steps[this.index]!)) this.background.start();
      // resume the rest of a wait, or else read the line again from the start
      this.play(this.waitRemaining);
    }
  }

  skip() {
    const next = this.steps[this.index + 1];
    if (!next) return;
    this.setPaused(false);
    if (hasBackgroundSound(next)) this.background.start();
    this.index++;
    this.play();
  }

  private setPaused(paused: boolean) {
    this.isPaused = paused;
    this.screen.showPaused(paused);
  }

  /** Runs from the current step to the end. With `resumeWait`, that step is not read again. */
  private play(resumeWait?: number) {
    this.current.abort();
    const { signal } = (this.current = new AbortController());
    this.run(signal, resumeWait).catch((error) => {
      if (!signal.aborted) throw error;
    });
  }

  private async run(signal: AbortSignal, resumeWait?: number) {
    for (; this.index < this.steps.length; this.index++) {
      const step = this.steps[this.index]!;
      this.waitEndsAt = undefined;
      if (resumeWait === undefined) {
        this.screen.show(step);
        if (!hasBackgroundSound(step)) this.background.stop();
        if (step.kind === "end") return;
        if (step.kind === "spoken") await this.narrator.say(step.text, step.clips.map(recordingUrl), signal);
      }
      await this.waitAfter(step, resumeWait ?? step.waitSeconds * 1000, signal);
      resumeWait = undefined;
    }
  }

  private async waitAfter(step: Step, milliseconds: number, signal: AbortSignal) {
    const end = Date.now() + milliseconds;
    this.waitEndsAt = end;
    for (let left = milliseconds; left > 0; left = end - Date.now()) {
      if (step.kind === "countdown") this.showCountdown(Math.ceil(left / 1000), signal);
      await sleep(Math.min(TICK_MS, left), signal);
    }
  }

  private showCountdown(seconds: number, signal: AbortSignal) {
    this.screen.showClock(seconds);
    const warning = COUNTDOWN_WARNINGS[seconds];
    if (!warning || warning === this.lastWarning) return;
    this.lastWarning = warning;
    // the clock keeps running meanwhile; this only fails when the game moves on
    this.narrator.say(textOf(warning), [recordingUrl(warning)], signal).catch(() => {});
  }
}
