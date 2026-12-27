import {
  accentOf,
  availableVoices,
  findVoice,
  labelOf,
  onVoicesLoaded,
  PHONE_DEFAULT_VOICE,
} from "../audio/phoneVoices";
import type { Settings } from "../settings";

export function bindVoiceSelect(select: HTMLSelectElement, settings: Settings, onChange: () => void) {
  let shownVoices: string | undefined;

  // Safari can report changes while nothing changed, or while its list is briefly empty
  const showVoices = () => {
    const voices = availableVoices();
    const voicesToShow = voices.map((voice) => voice.voiceURI).join("\n");
    if (voicesToShow === shownVoices || (shownVoices && voices.length === 0)) return;
    shownVoices = voicesToShow;
    select.replaceChildren(new Option("Phone's default", PHONE_DEFAULT_VOICE), ...groupByAccent(voices));
    select.value = findVoice(settings.backupVoice)?.voiceURI ?? PHONE_DEFAULT_VOICE;
  };
  select.onchange = () => {
    settings.backupVoice = select.value;
    onChange();
  };
  onVoicesLoaded(showVoices);
  showVoices();
}

function groupByAccent(voices: SpeechSynthesisVoice[]): HTMLOptGroupElement[] {
  const groups = new Map<string, HTMLOptGroupElement>();
  for (const voice of voices) {
    const accent = accentOf(voice);
    const group = groups.get(accent) ?? document.createElement("optgroup");
    group.label = accent;
    group.append(new Option(labelOf(voice), voice.voiceURI));
    groups.set(accent, group);
  }
  return [...groups.values()].sort((a, b) => a.label.localeCompare(b.label));
}
