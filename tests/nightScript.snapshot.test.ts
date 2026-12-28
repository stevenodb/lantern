import { expect, it } from "vitest";
import { nightScript, type Step } from "../src/nightScript";
import { ROLE_IDS, type RoleId } from "../src/roles";
import { defaultSettings, type Settings } from "../src/settings";

const everyRole = ROLE_IDS;
const everyRoleExcept = (...left: RoleId[]) => ROLE_IDS.filter((role) => !left.includes(role));

const nights: [name: string, roles: RoleId[], changes: Partial<Settings>][] = [
  ["every role", everyRole, {}],
  ["every role, short calls", everyRole, { shortCalls: true }],
  ["no Doppelgänger or Dream Wolf, short calls", everyRoleExcept("doppel", "dream"), { shortCalls: true }],
  ["no Dream Wolf, lone wolf may not look", everyRoleExcept("dream"), { loneWolfMayLook: false }],
  ["Doppelgänger with nothing to do at once", ["doppel", "minion", "wolf", "insomniac"], {}],
  ["every role, no extra time", everyRole, { extraTimeForComplexRoles: false }],
  ["no night roles", ["villager", "hunter", "tanner"], {}],
];

const describeStep = (step: Step) => {
  const clips = step.kind === "spoken" ? step.clips.join(" + ") : step.kind;
  return `${step.title}: ${step.text}\n    ${clips}, then ${step.pauseAfterSeconds}s, showing ${step.picture ?? "lamp"}`;
};

it.each(nights)("tells the same night as before: %s", (_name, roles, changes) => {
  const cards = Object.fromEntries(roles.map((role) => [role, 1]));
  const night = nightScript({ ...defaultSettings(), cards, ...changes });
  expect(night.map(describeStep).join("\n")).toMatchSnapshot();
});
