import { describe, expect, it } from "vitest";
import { nightScript } from "../src/nightScript";
import { ROLE_IDS, type RoleId } from "../src/roles";
import { defaultSettings, type Settings } from "../src/settings";

const settingsWith = (roles: RoleId[], changes: Partial<Settings> = {}): Settings => ({
  ...defaultSettings(),
  cards: Object.fromEntries(roles.map((role) => [role, 1])),
  ...changes,
});

/** Every recording of the night, in the order it is played. */
const recordings = (roles: RoleId[], changes?: Partial<Settings>) =>
  nightScript(settingsWith(roles, changes)).flatMap((step) => (step.kind === "spoken" ? step.clips : []));

describe("nightScript", () => {
  it("opens and closes the night even without night roles", () => {
    expect(recordings([])).toEqual([
      "everyone_close",
      "everyone_wiggle",
      "everyone_wake",
      "everyone_timeisup_321vote",
    ]);
    expect(nightScript(settingsWith([])).at(-1)?.kind).toBe("end");
  });

  it("calls the roles in night order", () => {
    const calls = recordings(["drunk", "seer", "sentinel"]).filter((clip) => clip.endsWith("_wake"));
    expect(calls).toEqual(["sentinel_wake", "seer_wake", "drunk_wake", "everyone_wake"]);
  });

  it("lets the Doppelgänger repeat a late role", () => {
    const clips = recordings(["doppel", "insomniac"]);
    expect(clips.indexOf("doppelganger_insomniac")).toBeGreaterThan(clips.indexOf("insomniac_close"));
    // nothing to copy straight away, so the wake call doesn't mention acting
    expect(clips).toContain("doppelganger_verb_wake");
  });

  it("has the Dream Wolf raise a thumb and put it away", () => {
    const clips = recordings(["wolf", "dream"]);
    expect(clips).toContain("werewolf_dreamwolf_wake");
    expect(clips).toContain("werewolf_dreamwolf_thumb");
    expect(clips).not.toContain("werewolf_wake");
  });

  it("calls no werewolves for a Dream Wolf alone", () => {
    expect(recordings(["dream"])).not.toContain("werewolf_close");
  });

  it("uses the short recordings for short calls", () => {
    const clips = recordings(["seer"], { shortCalls: true });
    expect(clips).toContain("expert_seer_wake");
    expect(clips).not.toContain("seer_wake");
  });

  it("follows the timing settings", () => {
    const night = nightScript(
      settingsWith(["seer"], { secondsToAct: 11, secondsBetweenCalls: 4, discussionMinutes: 2 }),
    );
    expect(night.filter((step) => step.picture === "seer").map((step) => step.waitSeconds)).toEqual([11, 4]);
    expect(night.find((step) => step.kind === "countdown")?.waitSeconds).toBe(120);
  });

  it.each([false, true])("has a text for every step (short calls: %s)", (shortCalls) => {
    const texts = nightScript(settingsWith(ROLE_IDS, { shortCalls })).map((step) => step.text);
    for (const text of texts) expect(text).toMatch(/^\S.*\S$/);
    expect(texts.join()).not.toContain("undefined");
  });
});
