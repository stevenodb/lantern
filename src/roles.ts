interface RoleInfo {
  title: string;
  maxCopies: number;
  hint: string;
  asset: string;
  isDaybreak?: true;
}

// The keys are used in saved settings, so renaming one would lose people's decks.
export const ROLES = {
  doppel: {
    title: "Doppelgänger",
    maxCopies: 1,
    hint: "Copies another player's card",
    asset: "doppelganger",
  },
  wolf: { title: "Werewolf", maxCopies: 2, hint: "Werewolves find each other", asset: "werewolf" },
  minion: { title: "Minion", maxCopies: 1, hint: "Learns who the werewolves are", asset: "minion" },
  mason: { title: "Mason", maxCopies: 2, hint: "Masons find each other", asset: "mason" },
  seer: {
    title: "Seer",
    maxCopies: 1,
    hint: "Looks at one player's card or two in the middle",
    asset: "seer",
  },
  robber: {
    title: "Robber",
    maxCopies: 1,
    hint: "Swaps with a player and looks at the new card",
    asset: "robber",
  },
  trouble: {
    title: "Troublemaker",
    maxCopies: 1,
    hint: "Swaps two other players' cards",
    asset: "troublemaker",
  },
  drunk: { title: "Drunk", maxCopies: 1, hint: "Swaps with a middle card, unseen", asset: "drunk" },
  insomniac: {
    title: "Insomniac",
    maxCopies: 1,
    hint: "Checks their own card at the end",
    asset: "insomniac",
  },
  hunter: { title: "Hunter", maxCopies: 1, hint: "If eliminated, their target goes too", asset: "hunter" },
  tanner: { title: "Tanner", maxCopies: 1, hint: "Wins by being eliminated", asset: "tanner" },
  villager: { title: "Villager", maxCopies: 3, hint: "No night action", asset: "villager" },
  sentinel: {
    title: "Sentinel",
    maxCopies: 1,
    hint: "Protects a player's card with a shield",
    asset: "sentinel",
    isDaybreak: true,
  },
  alpha: {
    title: "Alpha Wolf",
    maxCopies: 1,
    hint: "Gives the extra werewolf card to a player who isn't a werewolf",
    asset: "alphawolf",
    isDaybreak: true,
  },
  mystic: {
    title: "Mystic Wolf",
    maxCopies: 1,
    hint: "Looks at one player's card",
    asset: "mysticwolf",
    isDaybreak: true,
  },
  dream: {
    title: "Dream Wolf",
    maxCopies: 1,
    hint: "Raises a thumb but stays asleep",
    asset: "dreamwolf",
    isDaybreak: true,
  },
  apprentice: {
    title: "Apprentice Seer",
    maxCopies: 1,
    hint: "Looks at one middle card",
    asset: "appseer",
    isDaybreak: true,
  },
  pi: {
    title: "Paranormal Investigator",
    maxCopies: 1,
    hint: "Looks at up to two cards, at some risk",
    asset: "pi",
    isDaybreak: true,
  },
  witch: {
    title: "Witch",
    maxCopies: 1,
    hint: "Looks at a middle card, then gives it to someone",
    asset: "witch",
    isDaybreak: true,
  },
  idiot: {
    title: "Village Idiot",
    maxCopies: 1,
    hint: "Shifts everyone else's card one place",
    asset: "vidiot",
    isDaybreak: true,
  },
  revealer: {
    title: "Revealer",
    maxCopies: 1,
    hint: "Turns a player's card face up",
    asset: "revealer",
    isDaybreak: true,
  },
  curator: {
    title: "Curator",
    maxCopies: 1,
    hint: "Gives a player a mystery artifact",
    asset: "curator",
    isDaybreak: true,
  },
  bodyguard: {
    title: "Bodyguard",
    maxCopies: 1,
    hint: "Protects the player they vote for",
    asset: "bodyguard",
    isDaybreak: true,
  },
} as const satisfies Record<string, RoleInfo>;

export type RoleId = keyof typeof ROLES;
export type RoleAsset = (typeof ROLES)[RoleId]["asset"];

export const ROLE_IDS = Object.keys(ROLES) as RoleId[];

export const CARD_SETS = ["one-night", "daybreak"] as const;
export type CardSet = (typeof CARD_SETS)[number];

export const setOf = (id: RoleId): CardSet => ("isDaybreak" in ROLES[id] ? "daybreak" : "one-night");

export type Picture = RoleAsset | "wiggle";

export const pictureUrl = (picture: Picture) => `assets/roles/${picture}.webp`;
