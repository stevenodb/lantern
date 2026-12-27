import { abortable } from "../async";
import type { Settings } from "../settings";
import { loadSound, playSound } from "./engine";
import { findVoice, phoneSpeech } from "./phoneVoices";

const longestExpectedSpeech = (text: string) => 4000 + text.length * 110;
const longestExpectedPlayback = (buffer: AudioBuffer) => buffer.duration * 1000 + 1500;

export class Narrator {
  private utteranceKeptFromGarbageCollection?: SpeechSynthesisUtterance;

  constructor(private readonly settings: Pick<Settings, "backupVoice">) {}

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

  sayWithBackupVoice(text: string, signal: AbortSignal): Promise<void> {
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
    const voice = findVoice(this.settings.backupVoice);
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang ?? "en-US";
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
