import type { Step } from "../nightScript";
import { type Picture, pictureUrl } from "../roles";
import { element } from "./dom";

interface PlayActions {
  onPause: () => void;
  onSkip: () => void;
  onStop: () => void;
}

export class PlayScreen {
  private readonly root = element("play", HTMLElement);
  private readonly picture = element("art", HTMLImageElement);
  private readonly lamp = element("lamp", SVGElement);
  private readonly title = element("who", HTMLElement);
  private readonly line = element("line", HTMLElement);
  private readonly clock = element("clock", HTMLElement);
  private readonly pauseButton = element("pause", HTMLButtonElement);
  private readonly skipButton = element("skip", HTMLButtonElement);
  private readonly stopButton = element("stop", HTMLButtonElement);

  constructor({ onPause, onSkip, onStop }: PlayActions) {
    this.pauseButton.onclick = onPause;
    this.skipButton.onclick = onSkip;
    this.stopButton.onclick = onStop;
  }

  get isVisible() {
    return !this.root.hidden;
  }

  set isVisible(visible: boolean) {
    this.root.hidden = !visible;
  }

  show({ kind, title, text, picture }: Step) {
    this.showPictureOrLamp(picture);
    this.title.textContent = title;
    this.line.textContent = text;
    this.clock.textContent = "";

    const isEnd = kind === "reveal";
    this.pauseButton.hidden = isEnd;
    this.skipButton.hidden = isEnd;
    this.stopButton.textContent = isEnd ? "New game" : "End game";
  }

  private showPictureOrLamp(picture?: Picture) {
    if (picture) this.picture.src = pictureUrl(picture);
    this.picture.hidden = !picture;
    this.lamp.toggleAttribute("hidden", !!picture);
  }

  showClock(secondsLeft: number) {
    const minutes = Math.floor(secondsLeft / 60);
    const seconds = String(secondsLeft % 60).padStart(2, "0");
    this.clock.textContent = `${minutes}:${seconds}`;
  }

  showPaused(paused: boolean) {
    this.pauseButton.textContent = paused ? "Resume" : "Pause";
  }
}
