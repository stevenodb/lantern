import type { RoleId } from "./roles";
import { hasAny, type Settings } from "./settings";

export interface WinningRule {
  title: string;
  text: string;
}

/** Only explains what matters for the cards in this deck. */
export function winningRules(settings: Settings): WinningRule[] {
  const has = (...roles: RoleId[]) => hasAny(settings, ...roles);
  const mayHaveTanner = has("tanner", "curator");

  const rules = [
    { title: "Your role", text: yourRole() },
    { title: "Who dies", text: whoDies() },
    {
      title: "The village wins",
      text: "If at least one werewolf dies. If no player is a werewolf, the village only wins when nobody dies.",
    },
    { title: "The werewolves win", text: werewolvesWin() },
  ];
  if (has("minion")) {
    rules.push({
      title: "The Minion wins",
      text: "Together with the werewolves, even if the Minion dies. If no player is a werewolf, the Minion wins when another player dies.",
    });
  }
  if (mayHaveTanner) {
    rules.push({
      title: "The Tanner wins",
      text: "Only by dying. If a werewolf dies too, the village also wins.",
    });
  }
  return rules;

  function yourRole() {
    return sentences(
      "You are the card that is in front of you now, even if it was swapped.",
      has("doppel") && "The Doppelgänger card counts as the card the Doppelgänger looked at.",
      has("pi") && "A Paranormal Investigator who saw a werewolf or the Tanner became one too.",
      has("curator") && "An artifact that changes your role replaces your card.",
    );
  }

  function whoDies() {
    return sentences(
      "The player with the most votes. In a tie, all of them die. Nobody dies if no one gets more than one vote.",
      has("bodyguard") &&
        "The player the Bodyguard points at is safe. The next most votes count instead, if there are at least two.",
      has("hunter") && "If the Hunter dies, the player they point at dies too.",
    );
  }

  function werewolvesWin() {
    return sentences(
      "If at least one player is a werewolf and no werewolf dies.",
      mayHaveTanner && "They don't win if the Tanner dies.",
      has("alpha", "mystic", "dream") && "Every kind of wolf counts as a werewolf.",
    );
  }
}

const sentences = (...parts: (string | false)[]) => parts.filter(Boolean).join(" ");
