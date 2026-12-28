import { ignoreFailure } from "./async";
import { Background } from "./audio/background";
import {
  loadSound,
  playSound,
  releaseAudioWhileAway,
  repairAudioDuringTap,
  resumeAudioIfStarted,
  unlockAudioDuringTap,
} from "./audio/engine";
import { Narrator } from "./audio/narrator";
import { GamePlayer, WARNINGS_BY_SECONDS_LEFT } from "./gamePlayer";
import { recordingUrl } from "./narration";
import { nightScript, type Step } from "./nightScript";
import { loadSavedGame, type SavedGame } from "./savedGame";
import { keepScreenOn, letScreenSleep } from "./screenLock";
import { loadSettings, NO_BACKGROUND_SOUND } from "./settings";
import { DealScreen } from "./ui/dealScreen";
import { PlayScreen } from "./ui/playScreen";
import { SetupScreen } from "./ui/setupScreen";
import { showWinningGuide } from "./ui/winningGuide";

const SOUND_PREVIEW_MS = 4000;
const TEST_LINE = "I know who the werewolves are.";

const settings = loadSettings();
const narrator = new Narrator();
const background = new Background(settings);

const playScreen = new PlayScreen({
  onBack: () => player.back(),
  onPause: () => player.togglePause(),
  onSkip: () => player.skip(),
  onStop: endGame,
  onExplainWinning: () => showWinningGuide(settings),
});
const player = new GamePlayer(narrator, background, playScreen);
const setupScreen = new SetupScreen(settings, {
  onTap: playTapSound,
  onSoundChanged: previewBackgroundSound,
  onDeal: showDealScreen,
  onTestSound: testSound,
});

const dealScreen = new DealScreen({ onBegin: beginNight, onBackToCards: showSetupScreen });

function showDealScreen() {
  setupScreen.isVisible = false;
  dealScreen.show(settings);
  scrollTo(0, 0);
}

function showSetupScreen() {
  dealScreen.hide();
  playScreen.isVisible = false;
  setupScreen.isVisible = true;
  scrollTo(0, 0);
}

function beginNight() {
  stopSoundTest();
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
  dealScreen.hide();
  setupScreen.isVisible = false;
  playScreen.isVisible = true;
  scrollTo(0, 0);
  keepScreenOn();
}

function prepareSoundDuringTap(night: Step[]) {
  unlockAudioDuringTap();
  preloadRecordings(night);
}

function endGame() {
  player.stop();
  letScreenSleep();
  showSetupScreen();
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

let soundTest = new AbortController();

function testSound() {
  stopSoundTest();
  unlockAudioDuringTap();
  soundTest = new AbortController();
  narrator.say(TEST_LINE, [recordingUrl("random_7")], soundTest.signal).catch(ignoreFailure);
}

function stopSoundTest() {
  soundTest.abort();
  narrator.silenceBackupVoice();
}

function adaptToLeavingOrReturning() {
  if (document.hidden) return releaseAudioWhileAway();
  if (!playScreen.isVisible) return;
  keepScreenOn();
  resumeAudioIfStarted();
}

async function adaptToMissingAssets() {
  const list = await fetch("assets/list.json");
  if (list.status === 404) setupScreen.withoutRecordedScenes();
}

function enableOfflineUse() {
  navigator.serviceWorker?.register("sw.js").catch(ignoreFailure);
}

const savedGame = loadSavedGame();
if (savedGame) restoreGame(savedGame);

adaptToMissingAssets().catch(ignoreFailure);
document.addEventListener("visibilitychange", adaptToLeavingOrReturning);
document.addEventListener("click", repairAudioDuringTap, { capture: true });
if (import.meta.env.PROD) enableOfflineUse();
