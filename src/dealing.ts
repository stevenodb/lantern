import { cardsNeeded, copiesOf, hasAny, type Settings } from "./settings";

export function dealingInstructions(settings: Settings): string[] {
  const instructions = [
    `Shuffle your ${cardsNeeded(settings)} cards and deal one to each of the ${settings.players} players.`,
    "Put the other three face down in the middle.",
  ];
  if (hasAny(settings, "alpha")) {
    instructions.push("Put one spare werewolf card face down beside those three, for the Alpha Wolf.");
  }
  return instructions;
}

export function deckTip(settings: Settings): string {
  const hasLonelyMason = copiesOf(settings, "mason") === 1;
  return hasLonelyMason ? "Tip: there is only one Mason in this deck. Masons work best as a pair." : "";
}
