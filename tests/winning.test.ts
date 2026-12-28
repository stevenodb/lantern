import { expect, it } from "vitest";
import type { RoleId } from "../src/roles";
import { type Cards, defaultSettings } from "../src/settings";
import { winningRules } from "../src/winning";

const rulesFor = (cards: Cards) => winningRules({ ...defaultSettings(), cards });
const titlesFor = (cards: Cards) => rulesFor(cards).map(({ title }) => title);
const textFor = (cards: Cards) =>
  rulesFor(cards)
    .map(({ text }) => text)
    .join(" ");

const basicDeck: Cards = { wolf: 2, seer: 1, robber: 1, trouble: 1, villager: 1 };

it("explains the vote and both teams for a basic deck", () => {
  expect(titlesFor(basicDeck)).toEqual(["Your role", "Who dies", "The village wins", "The werewolves win"]);
  expect(textFor(basicDeck)).not.toMatch(/Tanner|Minion|Hunter|Bodyguard|Doppelgänger|artifact|kind of wolf/);
});

it("only explains the Minion and the Tanner when they can be in the game", () => {
  expect(titlesFor({ ...basicDeck, minion: 1 })).toContain("The Minion wins");
  expect(titlesFor({ ...basicDeck, tanner: 1 })).toContain("The Tanner wins");
  expect(textFor({ ...basicDeck, tanner: 1 })).toContain("They don't win if the Tanner dies.");
});

it("explains the Tanner with the Curator, as an artifact can turn a player into one", () => {
  expect(titlesFor({ ...basicDeck, curator: 1 })).toContain("The Tanner wins");
});

it.each<[RoleId, string]>([
  ["hunter", "If the Hunter dies"],
  ["bodyguard", "Bodyguard points at is safe"],
  ["doppel", "The Doppelgänger card counts as"],
  ["pi", "Paranormal Investigator who saw"],
  ["curator", "An artifact that changes your role"],
  ["dream", "Every kind of wolf"],
])("adds the exception for the %s", (role, exception) => {
  expect(textFor({ ...basicDeck, [role]: 1 })).toContain(exception);
});
