import { CARD_SETS, ROLE_IDS } from "../roles";
import { canKeepScreenOn } from "../screenLock";
import { copiesOf, hasAny, saveSettings, type Settings } from "../settings";
import { showCardGuide } from "./cardGuide";
import { CardPicker } from "./cardPicker";
import { CardSetToggle } from "./cardSetToggle";
import { element } from "./dom";
import { Stepper } from "./stepper";

interface SetupActions {
  onTap: () => void;
  onSoundChanged: () => void;
  onStart: () => void;
  onTestSound: () => void;
}

type NumberSetting = "players" | "secondsToAct" | "secondsBetweenCalls" | "discussionMinutes";

export class SetupScreen {
  private readonly root = element("setup", HTMLElement);
  private readonly startButton = element("start", HTMLButtonElement);
  private readonly explainButton = element("explain", HTMLButtonElement);
  private readonly deckNote = element("deck-note", HTMLElement);
  private readonly steppers: Stepper[] = [];
  private readonly setToggles: CardSetToggle[];

  constructor(
    private readonly settings: Settings,
    private readonly actions: SetupActions,
  ) {
    this.addNumberSetting("players", "players", "players", 3, 10);
    this.addNumberSetting("pace", "time to act", "secondsToAct", 3, 30);
    this.addNumberSetting("gap", "pause between calls", "secondsBetweenCalls", 0, 10);
    this.addNumberSetting("talk", "discussion minutes", "discussionMinutes", 1, 15);
    this.bindCheckbox("lone", "loneWolfMayLook");
    this.bindCheckbox("quick", "shortCalls");
    this.bindSoundSelect();

    this.setToggles = CARD_SETS.map(
      (set) => new CardSetToggle(set, settings, () => this.settingsChangedByTap()),
    );
    const cardPicker = new CardPicker(settings, () => this.settingsChangedByTap());
    element("clear", HTMLButtonElement).onclick = () => cardPicker.clear();
    element("test", HTMLButtonElement).onclick = actions.onTestSound;
    this.startButton.onclick = actions.onStart;
    this.explainButton.onclick = () => showCardGuide(settings);
    element("awake", HTMLElement).hidden = canKeepScreenOn;

    this.refresh();
  }

  get isVisible() {
    return !this.root.hidden;
  }

  set isVisible(visible: boolean) {
    this.root.hidden = !visible;
  }

  private settingsChangedByTap() {
    this.actions.onTap();
    this.settingsChanged();
  }

  private settingsChanged() {
    saveSettings(this.settings);
    this.refresh();
  }

  private refresh() {
    for (const control of [...this.steppers, ...this.setToggles]) control.refresh();
    const change = deckChangeNeeded(this.settings);
    this.startButton.textContent = change ?? "Begin the night";
    this.startButton.disabled = change !== undefined;
    this.explainButton.disabled = !hasAny(this.settings, ...ROLE_IDS);
    this.deckNote.textContent = deckNote(this.settings);
  }

  private addStepper(
    container: HTMLElement,
    label: string,
    [min, max]: [number, number],
    get: () => number,
    set: (value: number) => void,
  ) {
    const onChange = () => this.settingsChangedByTap();
    this.steppers.push(new Stepper(container, { label, min, max, get, set, onChange }));
  }

  private addNumberSetting(id: string, label: string, setting: NumberSetting, min: number, max: number) {
    this.addStepper(
      element(id, HTMLElement),
      label,
      [min, max],
      () => this.settings[setting],
      (value) => (this.settings[setting] = value),
    );
  }

  private bindCheckbox(id: string, setting: "loneWolfMayLook" | "shortCalls") {
    const box = element(id, HTMLInputElement);
    box.checked = this.settings[setting];
    box.onchange = () => {
      this.settings[setting] = box.checked;
      this.settingsChanged();
    };
  }

  private bindSoundSelect() {
    const select = element("sound", HTMLSelectElement);
    select.value = this.settings.backgroundSound;
    select.onchange = () => {
      this.settings.backgroundSound = select.value;
      this.settingsChanged();
      this.actions.onSoundChanged();
    };
  }
}

function deckChangeNeeded(settings: Settings): string | undefined {
  const have = ROLE_IDS.reduce((total, role) => total + copiesOf(settings, role), 0);
  const need = settings.players + 3;
  const missing = need - have;
  const cards = Math.abs(missing) === 1 ? "card" : "cards";

  if (missing > 0) return `Add ${missing} ${cards} (${have} of ${need})`;
  if (missing < 0) return `Remove ${-missing} ${cards} (${have} of ${need})`;
  return undefined;
}

function deckNote(settings: Settings): string {
  if (hasAny(settings, "alpha")) {
    return "Alpha Wolf: also put one spare werewolf card face down beside the middle.";
  }
  if (copiesOf(settings, "mason") === 1) return "Masons work best as a pair.";
  return "";
}
