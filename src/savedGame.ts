import type { Step } from "./nightScript";
import { isRecord, readIfAllowed, removeIfAllowed, writeIfAllowed } from "./storage";

export type DiscussionClock = { endsAt: number } | { millisecondsLeft: number };

export interface SavedGame {
  steps: Step[];
  index: number;
  discussion?: DiscussionClock;
}

const STORAGE_KEY = "lantern-game";
const untilTabCloses = () => sessionStorage;

export function saveGame(game: SavedGame) {
  writeIfAllowed(untilTabCloses, STORAGE_KEY, game);
}

export function loadSavedGame(): SavedGame | undefined {
  const stored = readIfAllowed(untilTabCloses, STORAGE_KEY);
  return isSavedGame(stored) ? stored : undefined;
}

export function clearSavedGame() {
  removeIfAllowed(untilTabCloses, STORAGE_KEY);
}

function isSavedGame(value: unknown): value is SavedGame {
  if (!isRecord(value) || !Array.isArray(value.steps)) return false;
  return typeof value.index === "number" && isRecord(value.steps[value.index]);
}
