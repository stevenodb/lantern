import { abortable } from "../async";
import { loadSound, playSound } from "./engine";

const phoneSpeech = (): SpeechSynthesis | undefined => globalThis.speechSynthesis;

const longestExpectedSpeech = (text: string) => 4000 + text.length * 110;
const longestExpectedPlayback = (buffer: AudioBuffer) => buffer.duration * 1000 + 1500;

export class Narrator {
  private utteranceKeptFromGarbageCollection?: SpeechSynthesisUtterance;

  async say(text: string, recordings: string[], signal: AbortSignal) {
    try {
      for (const url of recordings) await playToEnd(await loadSound(url), signal);
    } catch (error) {
      if (signal.aborted) throw error;
      console.warn("Using the backup voice, because a recording failed:", error);
      await this.sayWithBackupVoice(text, signal);
    }
  }

  silenceBackupVoice() {
    phoneSpeech()?.cancel();
  }

  /** iOS only lets a page speak later on if it has already spoken during a tap. */
  unlockBackupVoiceDuringTap() {
    phoneSpeech()?.speak(new SpeechSynthesisUtterance(""));
  }

  private sayWithBackupVoice(text: string, signal: AbortSignal): Promise<void> {
    return abortable(signal, (finish) => {
      const finishAnyway = setTimeout(finish, longestExpectedSpeech(text));
      try {
        this.speak(text, finish);
      } catch {
        // the line is on screen too, so the night goes on once there has been time to read it
      }
      return () => {
        clearTimeout(finishAnyway);
        if (signal.aborted) this.silenceBackupVoice();
      };
    });
  }

  private speak(text: string, onEnd: () => void) {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 0.92;
    utterance.onend = onEnd;
    this.utteranceKeptFromGarbageCollection = utterance;
    phoneSpeech()?.speak(this.utteranceKeptFromGarbageCollection);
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
