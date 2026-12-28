import { expect, it } from "vitest";
import { cardsToTake, dealingInstructions, deckTip } from "../src/dealing";
import { type Cards, defaultSettings } from "../src/settings";

const instructionsFor = (cards: Cards, players = 3) =>
  dealingInstructions({ ...defaultSettings(), cards, players }).join(" ");

it("takes every copy of the selected cards out of the box", () => {
  const cards = { seer: 1, wolf: 2, witch: 1, robber: 0 };
  expect(cardsToTake({ ...defaultSettings(), cards })).toEqual(["wolf", "wolf", "seer", "witch"]);
});

it("says how many cards to deal to how many players", () => {
  expect(instructionsFor({ wolf: 2 }, 5)).toContain("8 cards and deal one to each of the 5 players");
});

it("only asks for an extra werewolf card with the Alpha Wolf", () => {
  expect(instructionsFor({ alpha: 1 })).toContain("werewolf card that isn't in your deck");
  expect(instructionsFor({ wolf: 2 })).not.toContain("werewolf card that isn't in your deck");
});

const tipFor = (cards: Cards, players = 3) => deckTip({ ...defaultSettings(), cards, players });

it("only gives the Mason tip when there is a single one", () => {
  expect(tipFor({ mason: 1 })).toContain("both Masons");
  expect(tipFor({ mason: 2 })).toBe("");
  expect(tipFor({})).toBe("");
});

it("only gives the Insomniac tip when no other role can move their card", () => {
  expect(tipFor({ insomniac: 1, drunk: 1 })).toContain("Insomniac needs");
  for (const role of ["robber", "trouble", "alpha", "witch", "idiot"] as const) {
    expect(tipFor({ insomniac: 1, [role]: 1 })).toBe("");
  }
});

it("only gives the Bodyguard tip with fewer than five players", () => {
  expect(tipFor({ bodyguard: 1 }, 4)).toContain("five or more players");
  expect(tipFor({ bodyguard: 1 }, 5)).toBe("");
});

it("combines the tips that apply", () => {
  expect(tipFor({ mason: 1, insomniac: 1, bodyguard: 1 })).toMatch(/^Tip: .*Masons.*Insomniac.*Bodyguard/);
});
