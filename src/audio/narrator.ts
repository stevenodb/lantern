import { abortable } from "../async";
import { PHONE_DEFAULT_VOICE, type Settings } from "../settings";
import { loadSound, playSound } from "./engine";

export const phoneSpeech: SpeechSynthesis | undefined = window.speechSynthesis;

export const englishPhoneVoices = () =>
  phoneSpeech?.getVoices().filter(({ lang }) => /^en/i.test(lang)) ?? [];

/** Also when the chosen phone voice is gone, for example after a system update. */
export const usesRecordedNarrator = ({ voice }: Settings) =>
  voice !== PHONE_DEFAULT_VOICE && !englishPhoneVoices().some(({ voiceURI }) => voiceURI === voice);

const longestExpectedSpeech = (text: string) => 4000 + text.length * 110;
const longestExpectedPlayback = (buffer: AudioBuffer) => buffer.duration * 1000 + 1500;

export class Narrator {
  private utteranceKeptFromGarbageCollection?: SpeechSynthesisUtterance;

  constructor(private readonly settings: Settings) {}

  async say(text: string, recordings: string[], signal: AbortSignal) {
    if (!usesRecordedNarrator(this.settings)) return this.sayWithPhone(text, signal);
    try {
      for (const url of recordings) await playToEnd(await loadSound(url), signal);
    } catch (error) {
      if (signal.aborted) throw error;
      console.warn("Using the phone voice, because a recording failed:", error);
      await this.sayWithPhone(text, signal);
    }
  }

  silencePhone() {
    phoneSpeech?.cancel();
  }

  /** iOS only lets a page speak later on if it has already spoken during a tap. */
  unlockPhoneVoiceDuringTap() {
    if (!usesRecordedNarrator(this.settings)) phoneSpeech?.speak(new SpeechSynthesisUtterance(""));
  }

  private sayWithPhone(text: string, signal: AbortSignal): Promise<void> {
    return abortable(signal, (finish) => {
      const finishAnyway = setTimeout(finish, longestExpectedSpeech(text));
      try {
        this.speakWithPhone(text, finish);
      } catch {
        // the line is on screen too, so the night goes on once there has been time to read it
      }
      return () => {
        clearTimeout(finishAnyway);
        if (signal.aborted) this.silencePhone();
      };
    });
  }

  private speakWithPhone(text: string, onEnd: () => void) {
    if (!phoneSpeech) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 0.92;
    const voice = englishPhoneVoices().find(({ voiceURI }) => voiceURI === this.settings.voice);
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    }
    utterance.onend = onEnd;
    this.utteranceKeptFromGarbageCollection = utterance;
    phoneSpeech.speak(this.utteranceKeptFromGarbageCollection);
  }
}

function playToEnd(buffer: AudioBuffer, signal: AbortSignal): Promise<void> {
  return abortable(signal, (finish) => {
    const source = playSound(buffer);
    source.onended = finish;
    const finishAnyway = setTimeout(finish, longestExpectedPlayback(buffer));
    return () => {
      clearTimeout(finishAnyway);
      source.onended = null;
      source.stop();
    };
  });
}
