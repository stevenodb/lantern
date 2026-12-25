import type { Background } from "./audio/background";
import type { Narrator } from "./audio/narrator";
import { ignoreFailure, sleep } from "./async";
import { type Clip, recordingUrl, transcriptOf } from "./narration";
import type { Step } from "./nightScript";
import { clearSavedGame, type DiscussionClock, saveGame, type SavedGame } from "./savedGame";
import type { PlayScreen } from "./ui/playScreen";

export const WARNINGS_BY_SECONDS_LEFT: Readonly<Record<number, Clip>> = {
  60: "timer_1min",
  30: "timer_30sec",
};

const TICK_MS = 200;

const toSeconds = (milliseconds: number) => Math.ceil(milliseconds / 1000);

const hasBackgroundSound = ({ kind }: Step) => kind !== "discussion" && kind !== "reveal";

export class GamePlayer {
  private steps: Step[] = [];
  private index = 0;
  private playback = new AbortController();
  private isPaused = false;
  private lastWarning?: Clip;
  private waitEndsAt?: number;
  private unfinishedWait?: () => number;
  private interruptedDiscussion?: number;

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
    this.interruptedDiscussion = undefined;
    this.setPaused(false);
    this.background.fadeIn();
    this.play((signal) => this.playFromCurrentStep(signal));
  }

  /** Comes back paused, because the browser only allows sound again after a tap. */
  restore({ steps, index, discussion }: SavedGame) {
    this.steps = steps;
    this.index = index;
    this.setPaused(true);
    this.show(this.currentStep);
    if (!discussion) return;
    if (this.currentStep.kind === "discussion") this.restoreDiscussion(discussion);
    else if ("millisecondsLeft" in discussion) this.interruptedDiscussion = discussion.millisecondsLeft;
  }

  stop() {
    clearSavedGame();
    this.playback.abort();
    this.narrator.silenceBackupVoice();
    this.background.fadeOut();
  }

  togglePause() {
    if (this.isPaused) this.resume();
    else this.pause();
  }

  skip() {
    this.moveTo(this.index + 1);
  }

  back() {
    this.moveTo(this.index - 1);
  }

  private moveTo(index: number) {
    const step = this.steps[index];
    if (!step) return;
    if (this.currentStep.kind === "discussion") this.rememberDiscussionTime();
    this.setPaused(false);
    if (hasBackgroundSound(step)) this.background.fadeIn();
    this.index = index;
    this.play((signal) => this.playFromCurrentStep(signal));
  }

  private rememberDiscussionTime() {
    const left = this.isPaused ? this.unfinishedWait?.() : this.waitEndsAt && this.waitEndsAt - Date.now();
    this.interruptedDiscussion = left && left > 0 ? left : undefined;
  }

  private pause() {
    this.setPaused(true);
    this.unfinishedWait = this.millisecondsLeftFrozen();
    this.playback.abort();
    this.background.fadeOut();
    this.save();
  }

  private resume() {
    this.setPaused(false);
    if (hasBackgroundSound(this.currentStep)) this.background.fadeIn();
    const { unfinishedWait } = this;
    this.play(async (signal) => {
      if (unfinishedWait !== undefined) {
        await this.waitAfterStep(this.currentStep, unfinishedWait(), signal);
        this.index++;
      }
      await this.playFromCurrentStep(signal);
    });
  }

  private millisecondsLeftFrozen(): (() => number) | undefined {
    if (this.waitEndsAt === undefined) return undefined;
    const millisecondsLeft = this.waitEndsAt - Date.now();
    return () => millisecondsLeft;
  }

  private restoreDiscussion(clock: DiscussionClock) {
    if ("millisecondsLeft" in clock) {
      this.unfinishedWait = () => clock.millisecondsLeft;
      this.showTimeLeft(clock.millisecondsLeft);
    } else {
      this.unfinishedWait = () => clock.endsAt - Date.now();
      this.play((signal) => this.keepClockRunning(clock.endsAt, signal));
    }
  }

  private async keepClockRunning(endsAt: number, signal: AbortSignal) {
    while (true) {
      this.showTimeLeft(endsAt - Date.now());
      await sleep(TICK_MS, signal);
    }
  }

  private save() {
    saveGame({ steps: this.steps, index: this.index, discussion: this.discussionClock() });
  }

  private discussionClock(): DiscussionClock | undefined {
    if (this.currentStep.kind === "discussion") {
      if (this.isPaused && this.unfinishedWait) return { millisecondsLeft: this.unfinishedWait() };
      if (this.waitEndsAt !== undefined) return { endsAt: this.waitEndsAt };
    }
    return this.interruptedDiscussion === undefined
      ? undefined
      : { millisecondsLeft: this.interruptedDiscussion };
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
    clearSavedGame();
  }

  private async playStep(step: Step, signal: AbortSignal) {
    this.waitEndsAt = undefined;
    this.save();
    this.show(step);
    if (step.kind === "spoken") await this.narrator.say(step.text, step.clips.map(recordingUrl), signal);
    await this.waitAfterStep(step, this.takeWaitFor(step), signal);
  }

  private takeWaitFor(step: Step): number {
    const fullWait = step.pauseAfterSeconds * 1000;
    if (step.kind !== "discussion") return fullWait;
    const wait = this.interruptedDiscussion ?? fullWait;
    this.interruptedDiscussion = undefined;
    return wait;
  }

  private show(step: Step) {
    this.screen.show(step, this.index > 0);
    if (!hasBackgroundSound(step)) this.background.fadeOut();
  }

  private async waitAfterStep(step: Step, milliseconds: number, signal: AbortSignal) {
    const end = Date.now() + milliseconds;
    this.waitEndsAt = end;
    this.save();
    for (let left = milliseconds; left > 0; left = end - Date.now()) {
      if (step.kind === "discussion") {
        this.showTimeLeft(left);
        this.warnOnce(toSeconds(left), signal);
      }
      await sleep(Math.min(TICK_MS, left), signal);
    }
  }

  private showTimeLeft(milliseconds: number) {
    this.screen.showClock(Math.max(0, toSeconds(milliseconds)));
  }

  private warnOnce(secondsLeft: number, signal: AbortSignal) {
    const warning = WARNINGS_BY_SECONDS_LEFT[secondsLeft];
    if (!warning || warning === this.lastWarning) return;
    this.lastWarning = warning;
    this.narrator.say(transcriptOf(warning), [recordingUrl(warning)], signal).catch(ignoreFailure);
  }
}
