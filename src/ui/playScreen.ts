import type { Step } from "../nightScript";
import { pictureUrl } from "../roles";
import { element } from "./dom";

interface PlayActions {
  onPause: () => void;
  onSkip: () => void;
  onStop: () => void;
}

/** The screen shown during the night. */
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
    // the step's picture takes the place of the lamp
    if (picture) this.picture.src = pictureUrl(picture);
    this.picture.hidden = !picture;
    // an SVG element has no "hidden" property, only the attribute
    this.lamp.toggleAttribute("hidden", !!picture);

    this.title.textContent = title;
    this.line.textContent = text;
    this.clock.textContent = "";

    const isEnd = kind === "end";
    this.pauseButton.hidden = isEnd;
    this.skipButton.hidden = isEnd;
    this.stopButton.textContent = isEnd ? "New game" : "End game";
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
