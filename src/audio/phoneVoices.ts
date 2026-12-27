export const PHONE_DEFAULT_VOICE = "";
export const PREFERRED_VOICE = "Daniel (Enhanced)";

export const phoneSpeech = (): SpeechSynthesis | undefined => globalThis.speechSynthesis;

const ENGLISH = /^en(?:[-_]([a-z]{2}))?(?![a-z])/i;

/** The English voices that also work offline, which is when recordings are most likely to fail. */
export const availableVoices = (): SpeechSynthesisVoice[] =>
  (phoneSpeech()?.getVoices() ?? [])
    .filter((voice) => voice.localService && ENGLISH.test(voice.lang))
    .sort((a, b) => a.name.localeCompare(b.name));

export function findVoice(chosen: string): SpeechSynthesisVoice | undefined {
  if (chosen === PHONE_DEFAULT_VOICE) return undefined;
  const voices = availableVoices();
  return (
    voices.find((voice) => voice.voiceURI === chosen) ??
    voices.find((voice) => isDaniel(voice) && isEnhanced(voice)) ??
    voices.find(isDaniel)
  );
}

const isDaniel = ({ name }: SpeechSynthesisVoice) => name.split(" ")[0] === "Daniel";

// Apple mentions the quality in the name, the URI or both, depending on the browser
const isEnhanced = ({ name, voiceURI }: SpeechSynthesisVoice) => /enhanced/i.test(`${name} ${voiceURI}`);

export function accentOf({ lang }: SpeechSynthesisVoice): string {
  const region = ENGLISH.exec(lang)?.[1];
  const languageNames = new Intl.DisplayNames("en", { type: "language" });
  return languageNames.of(region ? `en-${region.toUpperCase()}` : "en") ?? lang;
}

/** Browsers may load their voices only after the page has opened. */
export function onVoicesLoaded(callback: () => void) {
  phoneSpeech()?.addEventListener?.("voiceschanged", callback);
}
