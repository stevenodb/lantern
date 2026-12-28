import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { defaultCards, defaultSettings, loadSettings, saveSettings } from "../src/settings";

let stored: Map<string, string>;

beforeEach(() => {
  stored = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const store = (value: object) => stored.set("lantern", JSON.stringify(value));

it.each([
  [3, 1],
  [4, 2],
  [5, 3],
  [6, 3],
  [10, 3],
])("suggests the One Night cards for %i players, with %i villagers", (players, villager) => {
  expect(defaultCards("one-night", players)).toEqual({ wolf: 2, seer: 1, robber: 1, trouble: 1, villager });
});

it("starts with the defaults on a first visit", () => {
  expect(loadSettings()).toEqual(defaultSettings());
});

it("loads what was saved", () => {
  const settings = {
    ...defaultSettings(),
    players: 5,
    cards: { wolf: 2, seer: 1 },
    loneWolfMayLook: false,
    backgroundSound: "",
    shortCalls: true,
    secondsToAct: 12,
    extraTimeForComplexRoles: false,
    secondsBetweenCalls: 0,
    discussionMinutes: 7,
  };
  saveSettings(settings);
  expect(loadSettings()).toEqual(settings);
});

it("remembers a hidden card set without touching the deck", () => {
  const settings = defaultSettings();
  settings.visibleSets.daybreak = false;
  saveSettings(settings);
  expect(loadSettings().visibleSets).toEqual({ "one-night": true, daybreak: false });
  expect(loadSettings().cards).toEqual(defaultSettings().cards);
});

it("loads settings from the first version, which had text for some numbers and no card sets", () => {
  store({
    players: 4,
    counts: { wolf: 2, doppel: 1 },
    lone: false,
    sound: "rec:wolves",
    quick: true,
    pace: "12",
    talk: "8",
    voice: "phone",
  });
  expect(loadSettings()).toEqual({
    players: 4,
    cards: { wolf: 2, doppel: 1 },
    visibleSets: { "one-night": true, daybreak: true },
    loneWolfMayLook: false,
    backgroundSound: "rec:wolves",
    shortCalls: true,
    secondsToAct: 12,
    extraTimeForComplexRoles: true,
    secondsBetweenCalls: 2,
    discussionMinutes: 8,
  });
});

it("ignores unknown cards and values of the wrong type", () => {
  store({ players: "many", counts: { wolf: 1, dragon: 3 }, lone: "yes", sets: { daybreak: 0 } });
  expect(loadSettings()).toEqual({ ...defaultSettings(), cards: { wolf: 1 } });
});

it.each(["{broken", "null", "[]", '"text"'])("falls back to the defaults for damaged data: %s", (damaged) => {
  stored.set("lantern", damaged);
  expect(loadSettings()).toEqual(defaultSettings());
});

it("works when the browser blocks storage", () => {
  const blocked = () => {
    throw new Error("blocked");
  };
  vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
  expect(loadSettings()).toEqual(defaultSettings());
  expect(() => saveSettings(defaultSettings())).not.toThrow();
});
