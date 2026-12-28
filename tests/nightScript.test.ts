import { describe, expect, it } from "vitest";
import { nightScript } from "../src/nightScript";
import { ROLE_IDS, type RoleId } from "../src/roles";
import { defaultSettings, type Settings } from "../src/settings";

const settingsWith = (roles: RoleId[], changes: Partial<Settings> = {}): Settings => ({
  ...defaultSettings(),
  cards: Object.fromEntries(roles.map((role) => [role, 1])),
  ...changes,
});

const recordingsPlayed = (roles: RoleId[], changes?: Partial<Settings>) =>
  nightScript(settingsWith(roles, changes)).flatMap((step) => (step.kind === "spoken" ? step.clips : []));

describe("nightScript", () => {
  it("opens and closes the night even without night roles", () => {
    expect(recordingsPlayed([])).toEqual([
      "everyone_close",
      "everyone_wiggle",
      "everyone_wake",
      "everyone_timeisup_321vote",
    ]);
    expect(nightScript(settingsWith([])).at(-1)?.kind).toBe("reveal");
  });

  it("calls the roles in night order", () => {
    const calls = recordingsPlayed(["drunk", "seer", "sentinel"]).filter((clip) => clip.endsWith("_wake"));
    expect(calls).toEqual(["sentinel_wake", "seer_wake", "drunk_wake", "everyone_wake"]);
  });

  it("lets the Doppelgänger repeat a late role", () => {
    const clips = recordingsPlayed(["doppel", "insomniac"]);
    expect(clips.indexOf("doppelganger_insomniac")).toBeGreaterThan(clips.indexOf("insomniac_close"));
  });

  it("only tells the Doppelgänger to act now if a card allows it", () => {
    expect(recordingsPlayed(["doppel", "insomniac"])).toContain("doppelganger_verb_wake");
    expect(recordingsPlayed(["doppel", "seer"])).toContain("doppelganger_wake");
  });

  it("has the Dream Wolf raise a thumb and put it away", () => {
    const clips = recordingsPlayed(["wolf", "dream"]);
    expect(clips).toContain("werewolf_dreamwolf_wake");
    expect(clips).toContain("werewolf_dreamwolf_thumb");
    expect(clips).not.toContain("werewolf_wake");
  });

  it("calls no werewolves for a Dream Wolf alone", () => {
    expect(recordingsPlayed(["dream"])).not.toContain("werewolf_close");
  });

  it("uses the short recordings for short calls", () => {
    const clips = recordingsPlayed(["seer"], { shortCalls: true });
    expect(clips).toContain("expert_seer_wake");
    expect(clips).not.toContain("seer_wake");
  });

  it("follows the timing settings", () => {
    const night = nightScript(
      settingsWith(["seer"], { secondsToAct: 11, secondsBetweenCalls: 4, discussionMinutes: 2 }),
    );
    expect(night.filter((step) => step.picture === "seer").map((step) => step.pauseAfterSeconds)).toEqual([
      11, 4,
    ]);
    expect(night.find((step) => step.kind === "discussion")?.pauseAfterSeconds).toBe(120);
  });

  describe("extra time for complex roles", () => {
    const secondsToActAs = (picture: string, roles: RoleId[], extraTimeForComplexRoles: boolean) =>
      nightScript(settingsWith(roles, { secondsToAct: 10, extraTimeForComplexRoles }))
        .filter((step) => step.picture === picture)
        .map((step) => step.pauseAfterSeconds);

    it("gives twice the time to a role with several steps only", () => {
      expect(secondsToActAs("witch", ["witch", "drunk"], true)).toEqual([20, 2]);
      expect(secondsToActAs("drunk", ["witch", "drunk"], true)).toEqual([10, 2]);
      expect(secondsToActAs("witch", ["witch", "drunk"], false)).toEqual([10, 2]);
    });

    it("gives the Doppelgänger that time too when such a role can be copied", () => {
      expect(secondsToActAs("doppelganger", ["doppel", "witch", "drunk"], true)).toEqual([10, 20, 2]);
      expect(secondsToActAs("doppelganger", ["doppel", "drunk"], true)).toEqual([10, 10, 2]);
    });
  });

  it.each([false, true])("has a text for every step (short calls: %s)", (shortCalls) => {
    const texts = nightScript(settingsWith(ROLE_IDS, { shortCalls })).map((step) => step.text);
    for (const text of texts) expect(text).toMatch(/^\S.*\S$/s);
    expect(texts.join()).not.toContain("undefined");
  });
});
