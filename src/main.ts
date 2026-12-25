import { Background } from "./audio/background";
import { audioContext, isAudioStarted, loadSound, playSound } from "./audio/engine";
import { Narrator } from "./audio/narrator";
import { COUNTDOWN_WARNINGS, GamePlayer } from "./gamePlayer";
import { recordingUrl } from "./narration";
import { nightScript, type Step } from "./nightScript";
import { keepScreenOn, letScreenSleep } from "./screenLock";
import { loadSettings, usesRecordedNarrator } from "./settings";
import { PlayScreen } from "./ui/playScreen";
import { SetupScreen } from "./ui/setupScreen";

const SOUND_PREVIEW_MS = 4000;

const settings = loadSettings();
const narrator = new Narrator(settings);
const background = new Background(settings);

const playScreen = new PlayScreen({
  onPause: () => player.togglePause(),
  onSkip: () => player.skip(),
  onStop: endGame,
});
const player = new GamePlayer(narrator, background, playScreen);
const setupScreen = new SetupScreen(settings, {
  onTap: playTap,
  onSoundChanged: previewSound,
  onStart: beginNight,
  onTestVoice: testVoice,
});

function beginNight() {
  stopVoiceTest();
  clearTimeout(soundPreview);
  // sound has to be unlocked here, during the tap
  audioContext();
  narrator.unlockPhoneVoice();

  const night = nightScript(settings);
  if (usesRecordedNarrator(settings)) preload(night);

  setupScreen.isVisible = false;
  playScreen.isVisible = true;
  scrollTo(0, 0);
  keepScreenOn();
  player.start(night);
}

function endGame() {
  player.stop();
  letScreenSleep();
  playScreen.isVisible = false;
  setupScreen.isVisible = true;
  scrollTo(0, 0);
}

/** Fetches this night's recordings up front. */
function preload(night: Step[]) {
  const clips = night.flatMap((step) => (step.kind === "spoken" ? step.clips : []));
  for (const clip of [...clips, ...Object.values(COUNTDOWN_WARNINGS)]) {
    loadSound(recordingUrl(clip)).catch(() => {}); // tried again when its turn comes
  }
}

function playTap() {
  audioContext();
  loadSound("assets/tap.mp3").then(playSound, () => {});
}

let soundPreview: number | undefined;

/** Lets the chosen background sound play for a moment. */
function previewSound() {
  clearTimeout(soundPreview);
  if (!settings.backgroundSound) return background.stop();
  audioContext();
  background.start();
  soundPreview = window.setTimeout(() => {
    if (setupScreen.isVisible) background.stop();
  }, SOUND_PREVIEW_MS);
}

let voiceTest = new AbortController();

function testVoice() {
  stopVoiceTest();
  audioContext();
  voiceTest = new AbortController();
  narrator
    .say("The lantern is lit. Can everyone hear me?", [recordingUrl("random_7")], voiceTest.signal)
    .catch(() => {}); // stopped halfway
}

function stopVoiceTest() {
  voiceTest.abort();
  narrator.silencePhone();
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden || !playScreen.isVisible) return;
  // both are lost while the page is in the background
  keepScreenOn();
  if (isAudioStarted()) audioContext();
});

// not while developing, where it would cache files that are about to change
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
