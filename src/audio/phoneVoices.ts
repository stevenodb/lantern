const PREFERRED_NAME = "Daniel";
const BRITISH = /^en[-_]gb(?![a-z])/i;

export const phoneSpeech = (): SpeechSynthesis | undefined => globalThis.speechSynthesis;

/** The voice for the backup narrator, or none to let the device pick its own British one. */
export function findBackupVoice(): SpeechSynthesisVoice | undefined {
  const voices = britishVoices();
  const enhanced = voices.find((voice) => isPreferred(voice) && isEnhanced(voice));
  if (enhanced || hidesEnhancedVoices()) return enhanced;
  return voices.find(isPreferred) ?? voices[0];
}

/** The British voices that also work offline, which is when recordings are most likely to fail. */
const britishVoices = () =>
  (phoneSpeech()?.getVoices() ?? []).filter((voice) => voice.localService && BRITISH.test(voice.lang));

// Safari and other browsers on an iPhone don't list enhanced voices. They do use Daniel (Enhanced) for
// British English once it is downloaded, but only when no voice is chosen here. It doesn't have to be
// selected in the Accessibility settings (tried with US voices selected, 2026-12-28).
const hidesEnhancedVoices = () => /^Apple/.test(navigator.vendor);

// some browsers add the quality or the language, as in "Daniel (Enhanced)"
const isPreferred = ({ name }: SpeechSynthesisVoice) =>
  name === PREFERRED_NAME || name.startsWith(`${PREFERRED_NAME} (`);

// Apple mentions the quality in the name, the URI or both, depending on the browser
const isEnhanced = ({ name, voiceURI }: SpeechSynthesisVoice) => /enhanced/i.test(`${name} ${voiceURI}`);

/** Some browsers only start loading their voices when asked, and return none the first time. */
export function startLoadingVoices() {
  phoneSpeech()?.getVoices();
}
