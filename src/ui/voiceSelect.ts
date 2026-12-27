import {
  accentOf,
  availableVoices,
  findVoice,
  onVoicesLoaded,
  PHONE_DEFAULT_VOICE,
} from "../audio/phoneVoices";
import type { Settings } from "../settings";

export function bindVoiceSelect(select: HTMLSelectElement, settings: Settings, onChange: () => void) {
  const showVoices = () => {
    select.replaceChildren(new Option("Phone's default", PHONE_DEFAULT_VOICE), ...voicesByAccent());
    select.value = findVoice(settings.backupVoice)?.voiceURI ?? PHONE_DEFAULT_VOICE;
  };
  select.onchange = () => {
    settings.backupVoice = select.value;
    onChange();
  };
  onVoicesLoaded(showVoices);
  showVoices();
}

function voicesByAccent(): HTMLOptGroupElement[] {
  const groups = new Map<string, HTMLOptGroupElement>();
  for (const voice of availableVoices()) {
    const accent = accentOf(voice);
    const group = groups.get(accent) ?? document.createElement("optgroup");
    group.label = accent;
    group.append(new Option(voice.name, voice.voiceURI));
    groups.set(accent, group);
  }
  return [...groups.values()].sort((a, b) => a.label.localeCompare(b.label));
}
