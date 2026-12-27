export const PHONE_DEFAULT_VOICE = "";
export const AUTOMATIC_VOICE = "auto";

const PREFERRED_NAME = "Daniel";

export const phoneSpeech = (): SpeechSynthesis | undefined => globalThis.speechSynthesis;

const ENGLISH = /^en(?:[-_]([a-z]{2}))?(?![a-z])/i;

/** The English voices that also work offline, which is when recordings are most likely to fail. */
export const availableVoices = (): SpeechSynthesisVoice[] =>
  (phoneSpeech()?.getVoices() ?? [])
    .filter((voice) => voice.localService && ENGLISH.test(voice.lang))
    .sort((a, b) => a.name.localeCompare(b.name) || a.voiceURI.localeCompare(b.voiceURI))
    .filter(isFirstOfItsKind);

// Safari can list the same voice several times
const isFirstOfItsKind = (voice: SpeechSynthesisVoice, index: number, voices: SpeechSynthesisVoice[]) =>
  index === voices.findIndex((other) => other.lang === voice.lang && labelOf(other) === labelOf(voice));

export function labelOf({ name, voiceURI }: SpeechSynthesisVoice): string {
  const quality = /\.(enhanced|premium)\./i.exec(voiceURI)?.[1]?.toLowerCase();
  if (!quality || name.toLowerCase().includes(quality)) return name;
  return `${name} (${quality[0]!.toUpperCase()}${quality.slice(1)})`;
}

export function findVoice(chosen: string): SpeechSynthesisVoice | undefined {
  if (chosen === PHONE_DEFAULT_VOICE) return undefined;
  const voices = availableVoices();
  if (chosen === AUTOMATIC_VOICE) return automaticVoice(voices);
  return voices.find((voice) => voice.voiceURI === chosen) ?? automaticVoice(voices);
}

const automaticVoice = (voices: SpeechSynthesisVoice[]) =>
  voices.find((voice) => isPreferred(voice) && isEnhanced(voice)) ??
  voices.find(isPreferred) ??
  voices.find((voice) => regionOf(voice) === "GB");

// some browsers add the quality or the language, as in "Daniel (Enhanced)"
const isPreferred = ({ name }: SpeechSynthesisVoice) =>
  name === PREFERRED_NAME || name.startsWith(`${PREFERRED_NAME} (`);

// Apple mentions the quality in the name, the URI or both, depending on the browser
const isEnhanced = ({ name, voiceURI }: SpeechSynthesisVoice) => /enhanced/i.test(`${name} ${voiceURI}`);

const regionOf = ({ lang }: SpeechSynthesisVoice) => ENGLISH.exec(lang)?.[1]?.toUpperCase();

export function accentOf(voice: SpeechSynthesisVoice): string {
  const region = regionOf(voice);
  const languageNames = new Intl.DisplayNames("en", { type: "language" });
  return languageNames.of(region ? `en-${region}` : "en") ?? voice.lang;
}

/** Browsers may load their voices only after the page has opened. */
export function onVoicesLoaded(callback: () => void) {
  phoneSpeech()?.addEventListener?.("voiceschanged", callback);
}
