import type { Background } from "./audio/background";
import type { Narrator } from "./audio/narrator";
import { ignoreFailure, sleep } from "./async";
import { type Clip, recordingUrl, transcriptOf } from "./narration";
import type { Step } from "./nightScript";
import type { PlayScreen } from "./ui/playScreen";

export const WARNINGS_BY_SECONDS_LEFT: Readonly<Record<number, Clip>> = {
  60: "timer_1min",
  30: "timer_30sec",
};

const TICK_MS = 200;

const hasBackgroundSound = ({ kind }: Step) => kind !== "discussion" && kind !== "reveal";

export class GamePlayer {
  private steps: Step[] = [];
  private index = 0;
  private playback = new AbortController();
  private isPaused = false;
  private lastWarning?: Clip;
  private waitEndsAt?: number;
  private unfinishedWait?: number;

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
    this.background.fadeIn();
    this.play((signal) => this.playFromCurrentStep(signal));
  }

  stop() {
    this.playback.abort();
    this.narrator.silencePhone();
    this.background.fadeOut();
  }

  togglePause() {
    if (this.isPaused) this.resume();
    else this.pause();
  }

  skip() {
    const next = this.steps[this.index + 1];
    if (!next) return;
    this.setPaused(false);
    if (hasBackgroundSound(next)) this.background.fadeIn();
    this.index++;
    this.play((signal) => this.playFromCurrentStep(signal));
  }

  private pause() {
    this.setPaused(true);
    this.unfinishedWait = this.waitEndsAt && this.waitEndsAt - Date.now();
    this.playback.abort();
    this.background.fadeOut();
  }

  private resume() {
    this.setPaused(false);
    if (hasBackgroundSound(this.currentStep)) this.background.fadeIn();
    const { unfinishedWait } = this;
    this.play(async (signal) => {
      if (unfinishedWait !== undefined) {
        await this.waitAfterStep(this.currentStep, unfinishedWait, signal);
        this.index++;
      }
      await this.playFromCurrentStep(signal);
    });
  }

  private get currentStep(): Step {
    return this.steps[this.index]!;
  }

  private setPaused(paused: boolean) {
    this.isPaused = paused;
    this.screen.showPaused(paused);
  }

  private play(playSteps: (signal: AbortSignal) => Promise<void>) {
    this.playback.abort();
    const { signal } = (this.playback = new AbortController());
    playSteps(signal).catch((error) => {
      if (!signal.aborted) throw error;
    });
  }

  private async playFromCurrentStep(signal: AbortSignal) {
    while (this.currentStep.kind !== "reveal") {
      await this.playStep(this.currentStep, signal);
      this.index++;
    }
    this.show(this.currentStep);
  }

  private async playStep(step: Step, signal: AbortSignal) {
    this.waitEndsAt = undefined;
    this.show(step);
    if (step.kind === "spoken") await this.narrator.say(step.text, step.clips.map(recordingUrl), signal);
    await this.waitAfterStep(step, step.pauseAfterSeconds * 1000, signal);
  }

  private show(step: Step) {
    this.screen.show(step);
    if (!hasBackgroundSound(step)) this.background.fadeOut();
  }

  private async waitAfterStep(step: Step, milliseconds: number, signal: AbortSignal) {
    const end = Date.now() + milliseconds;
    this.waitEndsAt = end;
    for (let left = milliseconds; left > 0; left = end - Date.now()) {
      if (step.kind === "discussion") {
        const secondsLeft = Math.ceil(left / 1000);
        this.screen.showClock(secondsLeft);
        this.warnOnce(secondsLeft, signal);
      }
      await sleep(Math.min(TICK_MS, left), signal);
    }
  }

  private warnOnce(secondsLeft: number, signal: AbortSignal) {
    const warning = WARNINGS_BY_SECONDS_LEFT[secondsLeft];
    if (!warning || warning === this.lastWarning) return;
    this.lastWarning = warning;
    this.narrator.say(transcriptOf(warning), [recordingUrl(warning)], signal).catch(ignoreFailure);
  }
}
