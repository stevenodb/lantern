import type { Step } from "../nightScript";
import type { Picture } from "../roles";
import { element } from "./dom";
import { isMissing, loadPicture } from "./picture";

interface PlayActions {
  onBack: () => void;
  onPause: () => void;
  onSkip: () => void;
  onStop: () => void;
  onExplainWinning: () => void;
}

export class PlayScreen {
  private readonly root = element("play", HTMLElement);
  private readonly picture = element("art", HTMLImageElement);
  private readonly lamp = element("lamp", HTMLImageElement);
  private readonly title = element("who", HTMLElement);
  private readonly line = element("line", HTMLElement);
  private readonly clock = element("clock", HTMLElement);
  private readonly backButton = element("back", HTMLButtonElement);
  private readonly pauseButton = element("pause", HTMLButtonElement);
  private readonly pauseLabel = element("pause-label", HTMLElement);
  private readonly skipButton = element("skip", HTMLButtonElement);
  private readonly stopButton = element("stop", HTMLButtonElement);
  private readonly explainWinningButton = element("explain-winning", HTMLButtonElement);
  private readonly endDialog = element("end-dialog", HTMLDialogElement);
  private isGameOver = false;

  constructor({ onBack, onPause, onSkip, onStop, onExplainWinning }: PlayActions) {
    this.backButton.onclick = onBack;
    this.pauseButton.onclick = onPause;
    this.skipButton.onclick = onSkip;
    this.explainWinningButton.onclick = onExplainWinning;
    this.stopButton.onclick = () => {
      if (this.isGameOver) onStop();
      else this.endDialog.showModal();
    };
    element("confirm-end", HTMLButtonElement).onclick = onStop;
  }

  get isVisible() {
    return !this.root.hidden;
  }

  set isVisible(visible: boolean) {
    this.root.hidden = !visible;
  }

  show({ kind, title, text, picture }: Step, canGoBack: boolean) {
    this.showPictureOrLamp(picture);
    this.title.textContent = title;
    this.line.textContent = text;
    this.clock.textContent = "";

    this.isGameOver = kind === "reveal";
    this.backButton.disabled = !canGoBack;
    this.backButton.hidden = this.isGameOver;
    this.pauseButton.hidden = this.isGameOver;
    this.skipButton.hidden = this.isGameOver;
    this.explainWinningButton.hidden = !this.isGameOver;
    this.stopButton.textContent = this.isGameOver ? "New game" : "End game";
    this.stopButton.classList.toggle("new-game", this.isGameOver);
  }

  private showPictureOrLamp(picture?: Picture) {
    const hasPicture = picture !== undefined && !isMissing(picture);
    if (hasPicture) loadPicture(this.picture, picture, () => this.showPictureOrLamp());
    this.picture.hidden = !hasPicture;
    this.lamp.hidden = hasPicture;
  }

  showClock(secondsLeft: number) {
    const minutes = Math.floor(secondsLeft / 60);
    const seconds = String(secondsLeft % 60).padStart(2, "0");
    this.clock.textContent = `${minutes}:${seconds}`;
  }

  showPaused(paused: boolean) {
    this.pauseButton.classList.toggle("paused", paused);
    this.pauseLabel.textContent = paused ? "Resume" : "Pause";
  }
}
