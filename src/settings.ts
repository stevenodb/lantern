import { ROLE_IDS, type RoleId } from "./roles";

/** An empty voice means the recorded narrator. */
export const RECORDED_NARRATOR = "";

/** The phone's own default voice. Any other value is the id of a specific phone voice. */
export const PHONE_DEFAULT_VOICE = "phone";

export type Cards = Partial<Record<RoleId, number>>;

export interface Settings {
  players: number;
  cards: Cards;
  loneWolfMayLook: boolean;
  /** "" is off, "rec:name" a recorded scene, anything else a generated noise. */
  backgroundSound: string;
  shortCalls: boolean;
  secondsToAct: number;
  secondsBetweenCalls: number;
  discussionMinutes: number;
  voice: string;
}

export const defaultSettings = (): Settings => ({
  players: 3,
  cards: { alpha: 1, mystic: 1, apprentice: 1, witch: 1, idiot: 1, revealer: 1 },
  loneWolfMayLook: true,
  backgroundSound: "fire",
  shortCalls: false,
  secondsToAct: 8,
  secondsBetweenCalls: 2,
  discussionMinutes: 5,
  voice: RECORDED_NARRATOR,
});

export const copiesOf = (settings: Settings, role: RoleId) => settings.cards[role] ?? 0;

export const hasAny = (settings: Settings, ...roles: RoleId[]) =>
  roles.some((role) => copiesOf(settings, role) > 0);

export const usesRecordedNarrator = (settings: Settings) => settings.voice === RECORDED_NARRATOR;

// The stored names are those of the earlier JavaScript version, so saved choices carry over.
const STORAGE_KEY = "lantern";

export function loadSettings(): Settings {
  const settings = defaultSettings();
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    return isRecord(stored) ? restore(stored, settings) : settings;
  } catch {
    return settings; // unreadable or blocked storage
  }
}

export function saveSettings(settings: Settings) {
  const stored = {
    players: settings.players,
    counts: settings.cards,
    lone: settings.loneWolfMayLook,
    sound: settings.backgroundSound,
    quick: settings.shortCalls,
    pace: settings.secondsToAct,
    gap: settings.secondsBetweenCalls,
    talk: settings.discussionMinutes,
    voice: settings.voice,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  } catch {
    // private browsing can refuse storage; the game works without it
  }
}

function restore(stored: Record<string, unknown>, fallback: Settings): Settings {
  return {
    players: numberOr(stored.players, fallback.players),
    cards: isRecord(stored.counts) ? restoreCards(stored.counts) : fallback.cards,
    loneWolfMayLook: booleanOr(stored.lone, fallback.loneWolfMayLook),
    backgroundSound: stringOr(stored.sound, fallback.backgroundSound),
    shortCalls: booleanOr(stored.quick, fallback.shortCalls),
    secondsToAct: numberOr(stored.pace, fallback.secondsToAct),
    secondsBetweenCalls: numberOr(stored.gap, fallback.secondsBetweenCalls),
    discussionMinutes: numberOr(stored.talk, fallback.discussionMinutes),
    voice: stringOr(stored.voice, fallback.voice),
  };
}

function restoreCards(counts: Record<string, unknown>): Cards {
  const cards: Cards = {};
  for (const role of ROLE_IDS) {
    if (role in counts) cards[role] = numberOr(counts[role], 0);
  }
  return cards;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

/** Earlier versions saved some numbers as text. */
function numberOr(value: unknown, fallback: number): number {
  const number = typeof value === "string" && value !== "" ? Number(value) : value;
  return typeof number === "number" && Number.isInteger(number) ? number : fallback;
}

const booleanOr = (value: unknown, fallback: boolean) => (typeof value === "boolean" ? value : fallback);

const stringOr = (value: unknown, fallback: string) => (typeof value === "string" ? value : fallback);
