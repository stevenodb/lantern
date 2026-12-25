import { ignoreFailure } from "./async";
import { Background } from "./audio/background";
import { loadSound, playSound, resumeAudioIfStarted, unlockAudioDuringTap } from "./audio/engine";
import { Narrator } from "./audio/narrator";
import { GamePlayer, WARNINGS_BY_SECONDS_LEFT } from "./gamePlayer";
import { recordingUrl } from "./narration";
import { nightScript, type Step } from "./nightScript";
import { loadSavedGame, type SavedGame } from "./savedGame";
import { keepScreenOn, letScreenSleep } from "./screenLock";
import { loadSettings, NO_BACKGROUND_SOUND, usesRecordedNarrator } from "./settings";
import { PlayScreen } from "./ui/playScreen";
import { SetupScreen } from "./ui/setupScreen";

const SOUND_PREVIEW_MS = 4000;

const settings = loadSettings();
const narrator = new Narrator(settings);
const background = new Background(settings);

const playScreen = new PlayScreen({
  onBack: () => player.back(),
  onPause: () => player.togglePause(),
  onSkip: () => player.skip(),
  onStop: endGame,
});
const player = new GamePlayer(narrator, background, playScreen);
const setupScreen = new SetupScreen(settings, {
  onTap: playTapSound,
  onSoundChanged: previewBackgroundSound,
  onStart: beginNight,
  onTestVoice: testVoice,
});

function beginNight() {
  stopVoiceTest();
  clearTimeout(soundPreview);
  const night = nightScript(settings);
  prepareSoundDuringTap(night);
  showPlayScreen();
  player.start(night);
}

function restoreGame(game: SavedGame) {
  const beforeAnyButtonReacts = { capture: true, once: true };
  document.addEventListener("click", () => prepareSoundDuringTap(game.steps), beforeAnyButtonReacts);
  showPlayScreen();
  player.restore(game);
}

function showPlayScreen() {
  setupScreen.isVisible = false;
  playScreen.isVisible = true;
  scrollTo(0, 0);
  keepScreenOn();
}

function prepareSoundDuringTap(night: Step[]) {
  unlockAudioDuringTap();
  narrator.unlockPhoneVoiceDuringTap();
  if (usesRecordedNarrator(settings)) preloadRecordings(night);
}

function endGame() {
  player.stop();
  letScreenSleep();
  playScreen.isVisible = false;
  setupScreen.isVisible = true;
  scrollTo(0, 0);
}

function preloadRecordings(night: Step[]) {
  const clips = night.flatMap((step) => (step.kind === "spoken" ? step.clips : []));
  for (const clip of [...clips, ...Object.values(WARNINGS_BY_SECONDS_LEFT)]) {
    loadSound(recordingUrl(clip)).catch(ignoreFailure);
  }
}

function playTapSound() {
  unlockAudioDuringTap();
  loadSound("assets/tap.mp3").then(playSound).catch(ignoreFailure);
}

let soundPreview: number | undefined;

function previewBackgroundSound() {
  clearTimeout(soundPreview);
  if (settings.backgroundSound === NO_BACKGROUND_SOUND) return background.fadeOut();
  unlockAudioDuringTap();
  background.fadeIn();
  soundPreview = window.setTimeout(() => background.fadeOut(), SOUND_PREVIEW_MS);
}

let voiceTest = new AbortController();

function testVoice() {
  stopVoiceTest();
  unlockAudioDuringTap();
  voiceTest = new AbortController();
  narrator
    .say("The lantern is lit. Can everyone hear me?", [recordingUrl("random_7")], voiceTest.signal)
    .catch(ignoreFailure);
}

function stopVoiceTest() {
  voiceTest.abort();
  narrator.silencePhone();
}

function resumeAfterReturningToGame() {
  if (document.hidden || !playScreen.isVisible) return;
  keepScreenOn();
  resumeAudioIfStarted();
}

function enableOfflineUse() {
  navigator.serviceWorker?.register("sw.js").catch(ignoreFailure);
}

const savedGame = loadSavedGame();
if (savedGame) restoreGame(savedGame);

document.addEventListener("visibilitychange", resumeAfterReturningToGame);
if (import.meta.env.PROD) enableOfflineUse();
