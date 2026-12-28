import { ROLE_IDS, type RoleId } from "./roles";
import { cardsNeeded, copiesOf, hasAny, type Settings } from "./settings";

const ROLES_THAT_CAN_MOVE_THE_INSOMNIAC: RoleId[] = ["robber", "trouble", "alpha", "witch", "idiot"];

/** One entry for each physical card, so a role with two copies is in there twice. */
export function cardsToTake(settings: Settings): RoleId[] {
  return ROLE_IDS.flatMap((role) => Array<RoleId>(copiesOf(settings, role)).fill(role));
}

export function dealingInstructions(settings: Settings): string[] {
  const instructions = [
    `Shuffle your ${cardsNeeded(settings)} cards and deal one to each of the ${settings.players} players.`,
    "Put the other three face down in the middle.",
  ];
  if (hasAny(settings, "alpha")) {
    instructions.push(
      "For the Alpha Wolf, put a werewolf card that isn't in your deck face down beside those three. A Mystic Wolf or Dream Wolf also counts.",
    );
  }
  return instructions;
}

export function deckTip(settings: Settings): string {
  const tips: string[] = [];
  if (copiesOf(settings, "mason") === 1) {
    tips.push("Always use both Masons.");
  }
  if (hasAny(settings, "insomniac") && !hasAny(settings, ...ROLES_THAT_CAN_MOVE_THE_INSOMNIAC)) {
    tips.push("The Insomniac needs a role that moves cards, such as the Robber or Troublemaker.");
  }
  if (hasAny(settings, "bodyguard") && settings.players < 5) {
    tips.push("The Bodyguard works best with five or more players.");
  }
  return tips.length > 0 ? `Tip: ${tips.join(" ")}` : "";
}
