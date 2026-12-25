import { phoneSpeech } from "../audio/narrator";
import { isDaybreak, pictureUrl, ROLE_IDS, ROLES, type RoleId } from "../roles";
import { canKeepScreenOn } from "../screenLock";
import {
  copiesOf,
  hasAny,
  PHONE_DEFAULT_VOICE,
  RECORDED_NARRATOR,
  saveSettings,
  type Settings,
} from "../settings";
import { create, element } from "./dom";
import { Stepper } from "./stepper";

interface SetupActions {
  onTap: () => void;
  onSoundChanged: () => void;
  onStart: () => void;
  onTestVoice: () => void;
}

/** The settings that are a number with buttons. */
type NumberSetting = "players" | "secondsToAct" | "secondsBetweenCalls" | "discussionMinutes";

/** The first screen: choosing the deck and the night settings. */
export class SetupScreen {
  private readonly root = element("setup", HTMLElement);
  private readonly startButton = element("start", HTMLButtonElement);
  private readonly status = element("status", HTMLElement);
  private readonly voiceSelect = element("voice", HTMLSelectElement);
  private readonly steppers: Stepper[] = [];

  constructor(
    private readonly settings: Settings,
    private readonly actions: SetupActions,
  ) {
    this.addNumberSetting("players", "players", "players", 3, 10);
    for (const role of ROLE_IDS) this.addRoleRow(role);
    this.addNumberSetting("pace", "time to act", "secondsToAct", 3, 30);
    this.addNumberSetting("gap", "pause between calls", "secondsBetweenCalls", 0, 10);
    this.addNumberSetting("talk", "discussion minutes", "discussionMinutes", 1, 15);
    this.bindCheckbox("lone", "loneWolfMayLook");
    this.bindCheckbox("quick", "shortCalls");
    this.bindSoundSelect();
    this.bindVoiceSelect();

    element("clear", HTMLButtonElement).onclick = () => {
      settings.cards = {};
      this.settingsChanged();
    };
    element("test", HTMLButtonElement).onclick = actions.onTestVoice;
    this.startButton.onclick = actions.onStart;
    element("awake", HTMLElement).hidden = canKeepScreenOn;

    this.refresh();
  }

  get isVisible() {
    return !this.root.hidden;
  }

  set isVisible(visible: boolean) {
    this.root.hidden = !visible;
  }

  private settingsChanged() {
    saveSettings(this.settings);
    this.refresh();
  }

  private refresh() {
    for (const stepper of this.steppers) stepper.refresh();
    const { text, isReady } = deckStatus(this.settings);
    this.status.textContent = text;
    this.startButton.disabled = !isReady;
  }

  private addStepper(
    container: HTMLElement,
    label: string,
    [min, max]: [number, number],
    get: () => number,
    set: (value: number) => void,
  ) {
    const onChange = () => {
      this.actions.onTap();
      this.settingsChanged();
    };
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

  private addRoleRow(id: RoleId) {
    const { title, hint, asset, maxCopies } = ROLES[id];

    const face = create("img", "face");
    face.alt = "";
    face.src = pictureUrl(asset);

    const name = create("div", "name");
    const small = create("small");
    small.textContent = hint;
    name.append(title, small);

    const controls = create("div", "step");
    const row = create("div", "row");
    row.append(face, name, controls);
    element(isDaybreak(id) ? "daybreak" : "roles", HTMLElement).append(row);

    this.addStepper(
      controls,
      title,
      [0, maxCopies],
      () => copiesOf(this.settings, id),
      (count) => (this.settings.cards[id] = count),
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

  private bindVoiceSelect() {
    this.listVoices();
    // browsers may deliver the voices late
    if (phoneSpeech) phoneSpeech.onvoiceschanged = () => this.listVoices();
    this.voiceSelect.onchange = () => {
      this.settings.voice = this.voiceSelect.value;
      this.settingsChanged();
    };
  }

  /** The narrator, then the phone's English voices. */
  private listVoices() {
    const { voice } = this.settings;
    const english = phoneSpeech?.getVoices().filter(({ lang }) => /^en/i.test(lang)) ?? [];
    this.voiceSelect.replaceChildren(
      new Option("Recorded narrator", RECORDED_NARRATOR),
      new Option(phoneSpeech ? "Phone default" : "Phone voice not available", PHONE_DEFAULT_VOICE),
      ...english.map(({ name, lang, voiceURI }) => new Option(`${name} (${lang})`, voiceURI)),
    );
    const isKnown = voice === PHONE_DEFAULT_VOICE || english.some(({ voiceURI }) => voiceURI === voice);
    this.voiceSelect.value = isKnown ? voice : RECORDED_NARRATOR;
  }
}

/** Whether the deck fits the number of players, and what to tell them. */
function deckStatus(settings: Settings): { text: string; isReady: boolean } {
  const have = ROLE_IDS.reduce((total, role) => total + copiesOf(settings, role), 0);
  const need = settings.players + 3;
  const missing = need - have;
  const cards = Math.abs(missing) === 1 ? "card" : "cards";

  if (missing > 0) return { isReady: false, text: `Add ${missing} more ${cards} (${have} of ${need})` };
  if (missing < 0) return { isReady: false, text: `Remove ${-missing} ${cards} (${have} of ${need})` };
  if (hasAny(settings, "alpha")) {
    return {
      isReady: true,
      text: `Ready: ${need} cards, plus one spare werewolf card face down beside the middle`,
    };
  }
  if (copiesOf(settings, "mason") === 1) {
    return { isReady: true, text: "Ready, though Masons work best as a pair" };
  }
  return { isReady: true, text: `Ready: ${need} cards` };
}
