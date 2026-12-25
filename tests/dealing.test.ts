import { expect, it } from "vitest";
import { dealingInstructions, deckTip } from "../src/dealing";
import { type Cards, defaultSettings } from "../src/settings";

const instructionsFor = (cards: Cards, players = 3) =>
  dealingInstructions({ ...defaultSettings(), cards, players }).join(" ");

it("says how many cards to deal to how many players", () => {
  expect(instructionsFor({ wolf: 2 }, 5)).toContain("8 cards and deal one to each of the 5 players");
});

it("only asks for a spare werewolf card with the Alpha Wolf", () => {
  expect(instructionsFor({ alpha: 1 })).toContain("spare werewolf card");
  expect(instructionsFor({ wolf: 2 })).not.toContain("spare werewolf card");
});

it("only gives the Mason tip when there is a single one", () => {
  const tipFor = (cards: Cards) => deckTip({ ...defaultSettings(), cards });
  expect(tipFor({ mason: 1 })).toContain("only one Mason");
  expect(tipFor({ mason: 2 })).toBe("");
  expect(tipFor({})).toBe("");
});
