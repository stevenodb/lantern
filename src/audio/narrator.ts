import { abortable } from "../abortable";
import { type Settings, usesRecordedNarrator } from "../settings";
import { loadSound, playSound } from "./engine";

/** The browser's speech synthesis, where it has one. */
export const phoneSpeech: SpeechSynthesis | undefined = window.speechSynthesis;

/**
 * Reads the night aloud. `say` finishes when the line does,
 * and aborting its signal silences the narrator.
 */
export class Narrator {
  // kept so the browser doesn't discard an utterance before its end event
  private speaking?: SpeechSynthesisUtterance;

  constructor(private readonly settings: Settings) {}

  /** Plays the recordings if the narrator is chosen, else the phone voice reads the text. */
  async say(text: string, recordings: string[], signal: AbortSignal) {
    if (!usesRecordedNarrator(this.settings)) return this.sayWithPhone(text, signal);
    try {
      for (const url of recordings) await playToEnd(await loadSound(url), signal);
    } catch (error) {
      if (signal.aborted) throw error;
      await this.sayWithPhone(text, signal); // a recording could not be loaded
    }
  }

  silencePhone() {
    phoneSpeech?.cancel();
  }

  /** iOS only lets a page speak later on if it has spoken during a tap. */
  unlockPhoneVoice() {
    if (!usesRecordedNarrator(this.settings)) phoneSpeech?.speak(new SpeechSynthesisUtterance(""));
  }

  private sayWithPhone(text: string, signal: AbortSignal): Promise<void> {
    return abortable(signal, (done) => {
      // moves on if a browser never reports the end of speech
      const timeout = setTimeout(done, 4000 + text.length * 110);
      try {
        this.speakWithPhone(text, done);
      } catch {
        // a failing voice must not stop the night: the timeout leaves time to read the line
      }
      return () => {
        clearTimeout(timeout);
        if (signal.aborted) this.silencePhone();
      };
    });
  }

  private speakWithPhone(text: string, onEnd: () => void) {
    if (!phoneSpeech) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 0.92;
    const voice = phoneSpeech.getVoices().find(({ voiceURI }) => voiceURI === this.settings.voice);
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    }
    utterance.onend = onEnd;
    this.speaking = utterance;
    phoneSpeech.speak(this.speaking);
  }
}

function playToEnd(buffer: AudioBuffer, signal: AbortSignal): Promise<void> {
  return abortable(signal, (done) => {
    const source = playSound(buffer);
    source.onended = done;
    // covers a browser that never reports the end
    const timeout = setTimeout(done, buffer.duration * 1000 + 1500);
    return () => {
      clearTimeout(timeout);
      source.onended = null;
      source.stop();
    };
  });
}
