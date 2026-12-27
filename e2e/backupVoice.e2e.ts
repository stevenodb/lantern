import { expect, test } from "./game";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const voice = (name: string, lang: string, localService = true) =>
      ({ name, lang, localService, voiceURI: `uri:${name}` }) as SpeechSynthesisVoice;
    const voices = [
      voice("Samantha", "en-US"),
      voice("Thomas", "fr-FR"),
      voice("Daniel", "en-GB"),
      voice("Daniel (Enhanced)", "en-GB"),
      voice("Fiona", "en-GB-u-sd-gbsct"),
      voice("A voice with quite a long name (English (United States))", "en_US"),
      voice("Needs a connection", "en-US", false),
    ];
    // a real utterance refuses voices that don't come from the browser itself
    window.SpeechSynthesisUtterance = class {
      voice?: SpeechSynthesisVoice;
      constructor(readonly text: string) {}
    } as unknown as typeof SpeechSynthesisUtterance;
    window.addEventListener("load", () => {
      const speak = speechSynthesis.speak;
      speechSynthesis.speak = (utterance) => {
        window.heard.push(`voice: ${utterance.voice?.name}`);
        speak(utterance);
      };
      window.phoneVoices = voices;
      speechSynthesis.dispatchEvent(new Event("voiceschanged"));
    });
  });
});

test("offers the phone's English voices, with the enhanced Daniel as the default", async ({ game, page }) => {
  await game.open();
  const select = page.getByLabel("Backup voice");
  await expect(select).toHaveValue("uri:Daniel (Enhanced)");
  await expect(select.locator("option")).toHaveText([
    "Phone's default",
    "A voice with quite a long name (English (United States))",
    "Samantha",
    "Daniel",
    "Daniel (Enhanced)",
    "Fiona",
  ]);
  await expect(select.locator("optgroup").first()).toHaveAttribute("label", "American English");
  await expect(select.locator("optgroup").last()).toHaveAttribute("label", "British English");
});

test("lets people hear the voice they choose, and remembers it", async ({ game, page }) => {
  await game.open();
  const select = page.getByLabel("Backup voice");
  await expect(select).toHaveValue("uri:Daniel (Enhanced)");
  await select.selectOption("Samantha");
  await expect
    .poll(() => game.heard())
    .toEqual(["voice: Samantha", "backup voice: I know who the werewolves are."]);
  await page.reload();
  await expect(select).toHaveValue("uri:Samantha");
});

test("leaves the list alone when Safari repeats or briefly loses its voices", async ({ game, page }) => {
  await game.open();
  const select = page.getByLabel("Backup voice");
  await expect(select).toHaveValue("uri:Daniel (Enhanced)");
  await select.selectOption("Samantha");
  const rebuilds = await select.evaluate((element) => {
    const observer = new MutationObserver(() => {});
    observer.observe(element, { childList: true });
    const voices = window.phoneVoices ?? [];
    for (const reported of [[], voices, [...voices, ...voices]]) {
      window.phoneVoices = reported;
      speechSynthesis.dispatchEvent(new Event("voiceschanged"));
    }
    return observer.takeRecords().length;
  });
  expect(rebuilds).toBe(0);
  await expect(select).toHaveValue("uri:Samantha");
  await expect(select.locator("option")).toHaveCount(6);
});

test("fits a long voice name on a narrow screen", async ({ game, page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await game.open();
  await page.getByLabel("Backup voice").selectOption({ index: 1 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
