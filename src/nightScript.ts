import { type Clip, transcriptOf } from "./narration";
import { type Picture, ROLES, type RoleId } from "./roles";
import { hasAny, type Settings } from "./settings";

interface StepBase {
  title: string;
  text: string;
  pauseAfterSeconds: number;
  picture?: Picture;
}

interface SpokenStep extends StepBase {
  kind: "spoken";
  clips: Clip[];
}

interface SilentStep extends StepBase {
  kind: "silent" | "discussion" | "reveal";
}

export type Step = SpokenStep | SilentStep;

const ROLES_COPIED_AT_ONCE = [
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
] as const satisfies RoleId[];

const ROLES_WITH_SEVERAL_STEPS: readonly RoleId[] = ["pi", "robber", "witch", "idiot"];

type RoleCopiedAtOnce = (typeof ROLES_COPIED_AT_ONCE)[number];
type RoleCopiedLater = "insomniac" | "revealer" | "curator";

export function nightScript(settings: Settings): Step[] {
  const { secondsToAct, secondsBetweenCalls } = settings;
  const steps: Step[] = [];
  const has = (...roles: RoleId[]) => hasAny(settings, ...roles);

  opening();
  callRolesInNightOrder();
  daybreak();
  return steps;

  function opening() {
    steps.push({
      kind: "silent",
      title: "Get ready",
      text: "Look at your own card, then set it face down in front of you.",
      pauseAfterSeconds: secondsToAct,
    });
    narrate("Lantern out", ["everyone_close"], { pauseAfter: 3 });
  }

  function callRolesInNightOrder() {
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
    roleTurnRepeatedByDoppelganger("insomniac");
    roleTurnRepeatedByDoppelganger("revealer");
    roleTurnRepeatedByDoppelganger("curator");
  }

  function roleTurn(role: RoleCopiedAtOnce | RoleCopiedLater) {
    if (!has(role)) return;
    const { title, asset } = ROLES[role];
    narrate(title, [fullOrShort(`${asset}_wake`, `expert_${asset}_wake`)], {
      pauseAfter: secondsToActAs(role),
      picture: asset,
    });
    narrate(title, [`${asset}_close`], { picture: asset });
  }

  function roleTurnRepeatedByDoppelganger(role: RoleCopiedLater) {
    roleTurn(role);
    if (!has("doppel") || !has(role)) return;
    const { asset } = ROLES[role];
    doppelganger(fullOrShort(`doppelganger_${asset}`, `expert_doppelganger_${asset}`), secondsToAct);
    doppelganger("doppelganger_close");
  }

  function doppelgangerTurn() {
    if (!has("doppel")) return;
    const mayActAtOnce = has(...ROLES_COPIED_AT_ONCE);
    doppelganger(
      fullOrShort(mayActAtOnce ? "doppelganger_wake" : "doppelganger_verb_wake", "expert_doppelganger_wake"),
      secondsToAct,
    );
    if (mayActAtOnce) giveTimeForCopiedAction();
    if (has("minion")) {
      doppelganger("doppelganger_minion", secondsToAct);
      narrate("Werewolves", ["doppelganger_ww_thumb"], { pauseAfter: 1, picture: "doppelganger" });
    }
    doppelganger("doppelganger_close");
  }

  function giveTimeForCopiedAction() {
    steps.push({
      kind: "silent",
      title: ROLES.doppel.title,
      text: "If your new role has a night action, do it now.",
      pauseAfterSeconds: Math.max(...ROLES_COPIED_AT_ONCE.filter((role) => has(role)).map(secondsToActAs)),
      picture: "doppelganger",
    });
  }

  function werewolfTurn() {
    if (!has("wolf", "alpha", "mystic")) return;
    const hasDreamWolf = has("dream");
    const picture = "werewolf";

    const wake: Clip = hasDreamWolf
      ? "werewolf_dreamwolf_wake"
      : fullOrShort("werewolf_wake", "expert_werewolf_wake");
    narrate("Werewolves", [wake], { pauseAfter: secondsToAct, picture });
    if (settings.loneWolfMayLook) {
      narrate("Werewolves", ["werewolf_lonewolf_option"], { pauseAfter: secondsToAct, picture });
    }
    const close: Clip[] = hasDreamWolf ? ["werewolf_dreamwolf_thumb", "werewolf_close"] : ["werewolf_close"];
    narrate("Werewolves", close, { picture });
  }

  function minionTurn() {
    if (!has("minion")) return;
    narrate("Minion", ["minion_wake"], { pauseAfter: secondsToAct, picture: "minion" });
    narrate("Minion", ["minion_thumb", "minion_close"], { picture: "minion" });
  }

  function masonTurn() {
    if (!has("mason")) return;
    narrate("Masons", [fullOrShort("mason_wake", "expert_mason_wake")], {
      pauseAfter: secondsToAct,
      picture: "mason",
    });
    narrate("Masons", ["mason_close"], { picture: "mason" });
  }

  function daybreak() {
    narrate("Eyes shut", ["everyone_wiggle"], { pauseAfter: 4, picture: "wiggle" });
    narrate("Lantern lit", ["everyone_wake"], { pauseAfter: 0 });
    steps.push({
      kind: "discussion",
      title: "Discuss",
      text: "Who do you trust?",
      pauseAfterSeconds: settings.discussionMinutes * 60,
    });
    narrate("Vote", ["everyone_timeisup_321vote"], { pauseAfter: 0 });
    steps.push({
      kind: "reveal",
      title: "Reveal",
      text: "Turn over the cards and see who won.",
      pauseAfterSeconds: 0,
    });
  }

  function narrate(title: string, clips: Clip[], options: { pauseAfter?: number; picture?: Picture } = {}) {
    const { pauseAfter = secondsBetweenCalls, picture } = options;
    steps.push({
      kind: "spoken",
      title,
      text: transcriptOf(...clips),
      clips,
      pauseAfterSeconds: pauseAfter,
      picture,
    });
  }

  function doppelganger(clip: Clip, pauseAfter = secondsBetweenCalls) {
    narrate(ROLES.doppel.title, [clip], { pauseAfter, picture: "doppelganger" });
  }

  function secondsToActAs(role: RoleId): number {
    const needsExtraTime = settings.extraTimeForComplexRoles && ROLES_WITH_SEVERAL_STEPS.includes(role);
    return needsExtraTime ? secondsToAct * 2 : secondsToAct;
  }

  function fullOrShort(full: Clip, shortened: Clip): Clip {
    return settings.shortCalls ? shortened : full;
  }
}
