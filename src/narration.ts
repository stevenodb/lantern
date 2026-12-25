import { ROLE_IDS, ROLES, type RoleAsset, type RoleId } from "./roles";

/**
 * What each recording in public/assets/voice says.
 * The screen shows this text, and a phone voice reads it.
 */
const WRITTEN = {
  everyone_close: "Everyone, close your eyes.",
  everyone_wiggle: "Everyone, keep your eyes closed and reach out and move your card around slightly.",
  everyone_wake: "Everyone, wake up!",
  everyone_timeisup_321vote: "Time is up, everyone. Three, two, one, vote!",
  timer_1min: "One minute remaining.",
  timer_30sec: "Only 30 seconds left.",
  sentinel_wake: "Sentinel, wake up. You may place a shield token on any player's card except your own.",
  doppelganger_wake:
    "Doppelgänger, wake up and look at another player's card. You are now that role. If your new role has a night action, do it now.",
  doppelganger_verb_wake: "Doppelgänger, wake up and look at another player's card. You are now that role.",
  expert_doppelganger_wake: "Doppelgänger, wake up!",
  doppelganger_minion:
    "If you are now a Minion, keep your eyes open, otherwise close them. Werewolves, stick out your thumb so the Doppelgänger Minion can see who you are.",
  doppelganger_ww_thumb: "Werewolves, put your thumb away.",
  doppelganger_insomniac: "Doppelgänger, if you viewed the Insomniac card, wake up and look at your card.",
  doppelganger_revealer:
    "Doppelgänger, if you viewed the Revealer card, wake up. You may turn any other player's card face up. If the card you reveal is a werewolf or a tanner, turn it back over, face down.",
  doppelganger_curator:
    "Doppelgänger, if you viewed the Curator card, wake up. You may place an artifact token face down on any player's card that does not already have one.",
  werewolf_wake: "Werewolves, wake up and look for other werewolves.",
  expert_werewolf_wake: "Werewolves, wake up!",
  werewolf_dreamwolf_wake:
    "Werewolves, except for the Dream Wolf, wake up and look for other werewolves. Dream Wolf, stick out your thumb.",
  werewolf_lonewolf_option: "If there is only one werewolf, you may look at a card from the center.",
  werewolf_dreamwolf_thumb: "Dream Wolf, put your thumb away!",
  alphawolf_wake: "Alpha Wolf, wake up and exchange the center werewolf card with any other player's card.",
  mysticwolf_wake: "Mystic Wolf, wake up. You may look at another player's card.",
  minion_wake: "Minion, wake up. Werewolves, stick out your thumb so the Minion can see who you are.",
  minion_thumb: "Werewolves, put your thumb away.",
  mason_wake: "Masons, wake up and look for the other Mason.",
  seer_wake: "Seer, wake up. You may look at another player's card or two of the center cards.",
  appseer_wake: "Apprentice Seer, wake up. You may look at one of the center cards.",
  pi_wake:
    "Paranormal Investigator, wake up. You may look at up to two cards of other players. If you see a werewolf or a tanner, you can no longer look at any cards, and you become a werewolf or a tanner.",
  robber_wake:
    "Robber, wake up. You may exchange your card with another player's card and then view your new card.",
  witch_wake:
    "Witch, wake up. You may look at one of the center cards. If you do, you must exchange that card with any player's card.",
  troublemaker_wake: "Troublemaker, wake up. You may exchange cards between two other players.",
  vidiot_wake:
    "Village Idiot, wake up. You may move everyone's card except your own to the left or to the right.",
  drunk_wake: "Drunk, wake up and exchange your card with a card from the center.",
  insomniac_wake: "Insomniac, wake up and look at your card.",
  revealer_wake:
    "Revealer, wake up. You may turn any other player's card face up. If the card you reveal is a werewolf or a tanner, turn it back over, face down.",
  curator_wake: "Curator, wake up. You may place an artifact token face down on any player's card.",
};

type WrittenClip = keyof typeof WRITTEN;

/** The calls that follow one pattern for every role. */
type PatternedClip = `${RoleAsset}_close` | `expert_${RoleAsset}_wake` | `expert_doppelganger_${RoleAsset}`;

/** The name of a recording. A misspelled name is a compile error. */
export type Clip = WrittenClip | PatternedClip;

function patternedLines(): Record<PatternedClip, string> {
  const lines: Partial<Record<PatternedClip, string>> = {};
  for (const id of ROLE_IDS) {
    const { title, asset } = ROLES[id];
    const who = GROUP_NAMES[id] ?? title;
    lines[`${asset}_close`] = `${who}, close your eyes.`;
    lines[`expert_${asset}_wake`] = `${who}, wake up.`;
    lines[`expert_doppelganger_${asset}`] = `Doppelgänger, if you viewed the ${title} card, wake up.`;
  }
  return lines as Record<PatternedClip, string>;
}

const GROUP_NAMES: Partial<Record<RoleId, string>> = { wolf: "Werewolves", mason: "Masons" };

// a line written out above wins over the pattern
const LINES: Record<Clip, string> = { ...patternedLines(), ...WRITTEN };

export const textOf = (...clips: Clip[]) => clips.map((clip) => LINES[clip]).join(" ");

export const recordingUrl = (clip: Clip | "random_7") => `assets/voice/${clip}.mp3`;
