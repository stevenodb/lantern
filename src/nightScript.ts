import { type Clip, textOf } from "./narration";
import { type Picture, ROLES, type RoleId } from "./roles";
import { hasAny, type Settings } from "./settings";

interface StepBase {
  title: string;
  text: string;
  /** How long to wait once the text has been read. */
  waitSeconds: number;
  /** Shown instead of the lamp. */
  picture?: Picture;
}

/** Read aloud, followed by a pause. */
export interface SpokenStep extends StepBase {
  kind: "spoken";
  clips: Clip[];
}

export type Step =
  | SpokenStep
  /** Shown on screen only, followed by a pause. */
  | (StepBase & { kind: "silent" })
  /** The discussion, with a clock. */
  | (StepBase & { kind: "countdown" })
  /** The last screen. */
  | (StepBase & { kind: "end" });

/** Roles that are simply woken, act, and go back to sleep. */
type SoloRole =
  | "sentinel"
  | "alpha"
  | "mystic"
  | "seer"
  | "apprentice"
  | "pi"
  | "robber"
  | "witch"
  | "trouble"
  | "idiot"
  | "drunk"
  | LateRole;

/** Roles the Doppelgänger acts out after they have had their own turn. */
type LateRole = "insomniac" | "revealer" | "curator";

/** The roles whose action the Doppelgänger performs straight after copying them. */
const COPIED_AT_ONCE: RoleId[] = [
  "sentinel",
  "alpha",
  "mystic",
  "seer",
  "apprentice",
  "pi",
  "robber",
  "witch",
  "trouble",
  "idiot",
  "drunk",
];

/** The steps of one night, in order, for this deck and these settings. */
export function nightScript(settings: Settings): Step[] {
  const { secondsToAct, secondsBetweenCalls } = settings;
  const steps: Step[] = [];
  const has = (...roles: RoleId[]) => hasAny(settings, ...roles);

  opening();

  // the order of these calls is the order of the night
  roleTurn("sentinel");
  doppelgangerTurn();
  werewolfTurn();
  roleTurn("alpha");
  roleTurn("mystic");
  minionTurn();
  masonTurn();
  roleTurn("seer");
  roleTurn("apprentice");
  roleTurn("pi");
  roleTurn("robber");
  roleTurn("witch");
  roleTurn("trouble");
  roleTurn("idiot");
  roleTurn("drunk");
  lateTurn("insomniac");
  lateTurn("revealer");
  lateTurn("curator");

  daybreak();
  return steps;

  function opening() {
    steps.push({
      kind: "silent",
      title: "Get ready",
      text: "Look at your own card, then set it face down in front of you.",
      waitSeconds: secondsToAct,
    });
    narrate("Lantern out", ["everyone_close"], { wait: 3 });
  }

  function roleTurn(role: SoloRole) {
    if (!has(role)) return;
    const { title, asset } = ROLES[role];
    narrate(title, [short(`${asset}_wake`, `expert_${asset}_wake`)], { wait: secondsToAct, picture: asset });
    narrate(title, [`${asset}_close`], { picture: asset });
  }

  /** A turn that the Doppelgänger repeats at the very end of it, having copied that role. */
  function lateTurn(role: LateRole) {
    roleTurn(role);
    if (!has("doppel") || !has(role)) return;
    const { asset } = ROLES[role];
    doppelganger(short(`doppelganger_${asset}`, `expert_doppelganger_${asset}`), secondsToAct);
    doppelganger("doppelganger_close");
  }

  function doppelgangerTurn() {
    if (!has("doppel")) return;
    const actsNow = has(...COPIED_AT_ONCE);
    doppelganger(
      short(actsNow ? "doppelganger_wake" : "doppelganger_verb_wake", "expert_doppelganger_wake"),
      secondsToAct,
    );
    // time to do the copied action: nothing more is said
    if (actsNow) {
      steps.push({
        kind: "silent",
        title: ROLES.doppel.title,
        text: "If your new role has a night action, do it now.",
        waitSeconds: secondsToAct,
        picture: "doppelganger",
      });
    }
    if (has("minion")) {
      doppelganger("doppelganger_minion", secondsToAct);
      narrate("Werewolves", ["doppelganger_ww_thumb"], { wait: 1, picture: "doppelganger" });
    }
    doppelganger("doppelganger_close");
  }

  function werewolfTurn() {
    if (!has("wolf", "alpha", "mystic")) return;
    const dreamWolf = has("dream");
    const picture = "werewolf";

    const wake: Clip = dreamWolf ? "werewolf_dreamwolf_wake" : short("werewolf_wake", "expert_werewolf_wake");
    narrate("Werewolves", [wake], { wait: secondsToAct, picture });
    if (settings.loneWolfMayLook) {
      narrate("Werewolves", ["werewolf_lonewolf_option"], { wait: secondsToAct, picture });
    }
    const close: Clip[] = dreamWolf ? ["werewolf_dreamwolf_thumb", "werewolf_close"] : ["werewolf_close"];
    narrate("Werewolves", close, { picture });
  }

  function minionTurn() {
    if (!has("minion")) return;
    narrate("Minion", ["minion_wake"], { wait: secondsToAct, picture: "minion" });
    narrate("Minion", ["minion_thumb", "minion_close"], { picture: "minion" });
  }

  function masonTurn() {
    if (!has("mason")) return;
    narrate("Masons", [short("mason_wake", "expert_mason_wake")], { wait: secondsToAct, picture: "mason" });
    narrate("Masons", ["mason_close"], { picture: "mason" });
  }

  function daybreak() {
    narrate("Eyes shut", ["everyone_wiggle"], { wait: 4, picture: "wiggle" });
    narrate("Lantern lit", ["everyone_wake"], { wait: 0 });
    steps.push({
      kind: "countdown",
      title: "Discuss",
      text: "Who do you trust?",
      waitSeconds: settings.discussionMinutes * 60,
    });
    narrate("Vote", ["everyone_timeisup_321vote"], { wait: 0 });
    steps.push({
      kind: "end",
      title: "Reveal",
      text: "Turn over the cards and see who won.",
      waitSeconds: 0,
    });
  }

  /** One step told by the narrator. */
  function narrate(title: string, clips: Clip[], options: { wait?: number; picture?: Picture } = {}) {
    const { wait = secondsBetweenCalls, picture } = options;
    steps.push({ kind: "spoken", title, text: textOf(...clips), clips, waitSeconds: wait, picture });
  }

  function doppelganger(clip: Clip, wait = secondsBetweenCalls) {
    narrate(ROLES.doppel.title, [clip], { wait, picture: "doppelganger" });
  }

  /** Picks the recording for the chosen length of calls. */
  function short(full: Clip, shortened: Clip): Clip {
    return settings.shortCalls ? shortened : full;
  }
}
