import { type CardSet, ROLE_IDS, type RoleId, ROLES } from "./roles";
import { isRecord, readIfAllowed, writeIfAllowed } from "./storage";

export const NO_BACKGROUND_SOUND = "";
export const RECORDED_SCENE_PREFIX = "rec:";

export type Cards = Partial<Record<RoleId, number>>;

export interface Settings {
  players: number;
  cards: Cards;
  visibleSets: Record<CardSet, boolean>;
  loneWolfMayLook: boolean;
  backgroundSound: string;
  shortCalls: boolean;
  secondsToAct: number;
  extraTimeForComplexRoles: boolean;
  secondsBetweenCalls: number;
  discussionMinutes: number;
}

const FEWEST_PLAYERS = 3;

/** The rulebook suggests these One Night cards for 3 to 5 players, and nothing for more. */
export function defaultCards(set: CardSet, players: number): Cards {
  if (set === "daybreak") return { alpha: 1, mystic: 1, apprentice: 1, witch: 1, idiot: 1, revealer: 1 };
  const villager = Math.min(players - FEWEST_PLAYERS + 1, ROLES.villager.maxCopies);
  return { wolf: 2, seer: 1, robber: 1, trouble: 1, villager };
}

export const defaultSettings = (): Settings => ({
  players: FEWEST_PLAYERS,
  cards: defaultCards("one-night", FEWEST_PLAYERS),
  visibleSets: { "one-night": true, daybreak: true },
  loneWolfMayLook: true,
  backgroundSound: "fire",
  shortCalls: false,
  secondsToAct: 8,
  extraTimeForComplexRoles: true,
  secondsBetweenCalls: 2,
  discussionMinutes: 5,
});

export const copiesOf = (settings: Settings, role: RoleId) => settings.cards[role] ?? 0;

export const cardsNeeded = ({ players }: Settings) => players + 3;

export const hasAny = (settings: Settings, ...roles: RoleId[]) =>
  roles.some((role) => copiesOf(settings, role) > 0);

const STORAGE_KEY = "lantern";
const onThisDevice = () => localStorage;

export function loadSettings(): Settings {
  const stored = readIfAllowed(onThisDevice, STORAGE_KEY);
  return isRecord(stored) ? restore(stored, defaultSettings()) : defaultSettings();
}

// The first version chose these stored names, and saved some numbers as text.
// Renaming them would lose people's saved settings.
export function saveSettings(settings: Settings) {
  writeIfAllowed(onThisDevice, STORAGE_KEY, {
    players: settings.players,
    counts: settings.cards,
    sets: settings.visibleSets,
    lone: settings.loneWolfMayLook,
    sound: settings.backgroundSound,
    quick: settings.shortCalls,
    pace: settings.secondsToAct,
    complex: settings.extraTimeForComplexRoles,
    gap: settings.secondsBetweenCalls,
    talk: settings.discussionMinutes,
  });
}

function restore(stored: Record<string, unknown>, fallback: Settings): Settings {
  return {
    players: numberOr(stored.players, fallback.players),
    cards: isRecord(stored.counts) ? restoreCards(stored.counts) : fallback.cards,
    visibleSets: isRecord(stored.sets)
      ? restoreVisibleSets(stored.sets, fallback.visibleSets)
      : fallback.visibleSets,
    loneWolfMayLook: booleanOr(stored.lone, fallback.loneWolfMayLook),
    backgroundSound: stringOr(stored.sound, fallback.backgroundSound),
    shortCalls: booleanOr(stored.quick, fallback.shortCalls),
    secondsToAct: numberOr(stored.pace, fallback.secondsToAct),
    extraTimeForComplexRoles: booleanOr(stored.complex, fallback.extraTimeForComplexRoles),
    secondsBetweenCalls: numberOr(stored.gap, fallback.secondsBetweenCalls),
    discussionMinutes: numberOr(stored.talk, fallback.discussionMinutes),
  };
}

function restoreCards(counts: Record<string, unknown>): Cards {
  const cards: Cards = {};
  for (const role of ROLE_IDS) {
    if (role in counts) cards[role] = numberOr(counts[role], 0);
  }
  return cards;
}

function restoreVisibleSets(sets: Record<string, unknown>, fallback: Settings["visibleSets"]) {
  return {
    "one-night": booleanOr(sets["one-night"], fallback["one-night"]),
    daybreak: booleanOr(sets.daybreak, fallback.daybreak),
  };
}

function numberOr(value: unknown, fallback: number): number {
  const isText = typeof value === "string" && value !== "";
  const number = isText ? Number(value) : value;
  return typeof number === "number" && Number.isInteger(number) ? number : fallback;
}

const booleanOr = (value: unknown, fallback: boolean) => (typeof value === "boolean" ? value : fallback);

const stringOr = (value: unknown, fallback: string) => (typeof value === "string" ? value : fallback);
