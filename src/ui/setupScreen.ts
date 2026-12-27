import { CARD_SETS, ROLE_IDS } from "../roles";
import {
  cardsNeeded,
  copiesOf,
  defaultSettings,
  hasAny,
  RECORDED_SCENE_PREFIX,
  saveSettings,
  type Settings,
} from "../settings";
import { showCardGuide } from "./cardGuide";
import { CardSetPanel } from "./cardSetPanel";
import { element } from "./dom";
import { Stepper } from "./stepper";
import { bindVoiceSelect } from "./voiceSelect";

interface SetupActions {
  onTap: () => void;
  onSoundChanged: () => void;
  onVoiceChanged: () => void;
  onDeal: () => void;
  onTestSound: () => void;
}

type NumberSetting = "players" | "secondsToAct" | "secondsBetweenCalls" | "discussionMinutes";

export class SetupScreen {
  private readonly root = element("setup", HTMLElement);
  private readonly startButton = element("start", HTMLButtonElement);
  private readonly explainButton = element("explain", HTMLButtonElement);
  private readonly steppers: Stepper[] = [];
  private readonly cardSets: CardSetPanel[];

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
    bindVoiceSelect(element("backup-voice", HTMLSelectElement), settings, () => {
      this.settingsChanged();
      actions.onVoiceChanged();
    });

    this.cardSets = CARD_SETS.map(
      (set) => new CardSetPanel(set, settings, () => this.settingsChangedByTap()),
    );
    element("test", HTMLButtonElement).onclick = actions.onTestSound;
    this.startButton.onclick = actions.onDeal;
    this.explainButton.onclick = () => showCardGuide(settings);

    this.refresh();
  }

  get isVisible() {
    return !this.root.hidden;
  }

  set isVisible(visible: boolean) {
    this.root.hidden = !visible;
  }

  withoutRecordedScenes() {
    element("recorded-scenes", HTMLOptGroupElement).remove();
    if (!this.settings.backgroundSound.startsWith(RECORDED_SCENE_PREFIX)) return;
    this.settings.backgroundSound = defaultSettings().backgroundSound;
    element("sound", HTMLSelectElement).value = this.settings.backgroundSound;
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
    for (const control of [...this.steppers, ...this.cardSets]) control.refresh();
    const change = deckChangeNeeded(this.settings);
    this.startButton.textContent = change ?? "Deal the cards";
    this.startButton.disabled = change !== undefined;
    this.explainButton.disabled = !hasAny(this.settings, ...ROLE_IDS);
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
  const need = cardsNeeded(settings);
  const missing = need - have;
  const cards = Math.abs(missing) === 1 ? "card" : "cards";

  if (missing > 0) return `Add ${missing} ${cards} (${have} of ${need})`;
  if (missing < 0) return `Remove ${-missing} ${cards} (${have} of ${need})`;
  return undefined;
}
