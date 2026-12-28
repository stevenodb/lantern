import { nightScript } from "../src/nightScript";
import { expect, test } from "./game";

const cards = { doppel: 1, wolf: 1, minion: 1, insomniac: 1, villager: 1, dream: 1 };
const seerDeck = { wolf: 2, seer: 1, robber: 1, villager: 2 };

test.describe("a whole night", () => {
  test.use({ speed: 8 });

  test("plays every recording in order, with warnings before the vote", async ({ game, page }) => {
    const settings = await game.open({
      cards,
      secondsToAct: 3,
      secondsBetweenCalls: 0,
      discussionMinutes: 1,
    });
    await game.begin();
    await expect(game.title).toHaveText("Reveal", { timeout: 50_000 });

    const clips = nightScript(settings).flatMap((step) => (step.kind === "spoken" ? step.clips : []));
    const vote = clips.pop();
    expect(await game.heard()).toEqual([...clips, "timer_1min", "timer_30sec", vote]);

    await page.getByRole("button", { name: "New game" }).click();
    await expect(game.deal).toBeVisible();
  });
});

test("pauses, and reads the line again on resume", async ({ game, page }) => {
  await game.open({ cards: seerDeck });
  await game.begin();
  await game.skipTo("Seer");
  await expect.poll(() => game.heard()).toContain("seer_wake");

  await game.pause.click();
  await expect(game.pause).toHaveText("Resume");
  const heardBefore = await game.heard();
  await page.waitForTimeout(1000);
  expect(await game.heard()).toEqual(heardBefore);
  await expect(game.title).toHaveText("Seer");

  await game.pause.click();
  await expect.poll(() => game.heard()).toEqual([...heardBefore, "seer_wake"]);
});

test("goes back to a turn that was skipped by mistake", async ({ game, page }) => {
  await game.open({ cards: seerDeck });
  await game.begin();
  await expect(page.locator("#back")).toBeDisabled();
  await game.skipTo("Seer");
  await page.locator("#skip").click();
  await expect(game.line).toHaveText("Seer, close your eyes.");
  await page.locator("#back").click();
  await expect(game.line).toHaveText(/^Seer, wake up/);
});

test("gives back the discussion time after a mistaken skip", async ({ game, page }) => {
  await game.open({ cards: seerDeck, discussionMinutes: 5 });
  await game.begin();
  await game.skipTo("Discuss");
  await expect.poll(() => game.secondsLeft()).toBeLessThan(299);
  await page.locator("#skip").click();
  await expect(game.title).toHaveText("Vote");
  await page.locator("#back").click();
  await expect(game.title).toHaveText("Discuss");
  expect(await game.secondsLeft()).toBeLessThan(300);
});

test("comes back paused after a refresh, and continues with sound", async ({ game, page }) => {
  await game.open({ cards: seerDeck });
  await game.begin();
  await game.skipTo("Seer");
  await page.reload();

  await expect(game.title).toHaveText("Seer");
  await expect(game.pause).toHaveText("Resume");
  expect(await game.heard()).toEqual([]);

  await game.pause.click();
  await expect.poll(() => game.heard()).toEqual(["seer_wake"]);
});

test("keeps the discussion clock running through a refresh", async ({ game, page }) => {
  await game.open({ cards: seerDeck, discussionMinutes: 5 });
  await game.begin();
  await game.skipTo("Discuss");
  await page.reload();
  await expect(game.pause).toHaveText("Resume");
  const atFirst = await game.secondsLeft();
  await expect.poll(() => game.secondsLeft()).toBeLessThan(atFirst);
});

test("asks before ending the game", async ({ game, page }) => {
  await game.open({ cards: seerDeck });
  await game.begin();
  await page.locator("#stop").click();
  await page.getByRole("button", { name: "Keep playing" }).click();
  await expect(game.title).toBeVisible();

  await page.locator("#stop").click();
  await page.locator("#confirm-end").click();
  await expect(game.deal).toBeVisible();
  await page.reload();
  await expect(game.deal).toBeVisible();
});

test("highlights New game on the last screen, but not End game during the night", async ({ game, page }) => {
  const amber = "rgb(242, 169, 59)";
  const button = page.locator("#stop");
  await game.open({ cards: seerDeck });
  await game.begin();
  await game.skipTo("Reveal");
  await expect(button).toHaveText("New game");
  await expect(button).toHaveCSS("background-color", amber);

  await button.click();
  await game.begin();
  await expect(button).toHaveText("End game");
  await expect(button).not.toHaveCSS("background-color", amber);
});

test("explains who won, only on the last screen", async ({ game, page }) => {
  const explain = page.getByRole("button", { name: "Who won?" });
  await game.open({ cards: { wolf: 2, seer: 1, tanner: 1, robber: 1, villager: 1 } });
  await game.begin();
  await expect(explain).toBeHidden();
  await game.skipTo("Vote");
  await expect(explain).toBeHidden();

  await game.skipTo("Reveal");
  await explain.click();
  await expect(page.getByRole("dialog", { name: "Who won?" })).toContainText("The Tanner wins");
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("button", { name: "New game" })).toBeVisible();
});

test.describe("without the recordings", () => {
  test.use({ serviceWorkers: "block" });

  test("the backup voice reads the line", async ({ game, page }) => {
    await page.route("**/voice/*.mp3", (route) => route.abort());
    await game.open({ cards: seerDeck });
    await game.begin();
    await game.skipTo("Seer");
    await expect
      .poll(() => game.heard())
      .toContainEqual(expect.stringMatching(/^backup voice: Seer, wake up/));
  });
});

test("works offline after the first visit", async ({ game, page, context }) => {
  await game.open({ cards: seerDeck });
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));
  await context.setOffline(true);
  await page.reload();
  await game.begin();
  await expect(page.locator("#lamp")).toBeVisible();
  await expect(page.locator("#lamp")).not.toHaveJSProperty("naturalWidth", 0);
  await game.skipTo("Seer");
  await expect.poll(() => game.heard()).toContain("seer_wake");
});

test("deletes its own older offline copies, but not those of other apps", async ({ game, page }) => {
  const cacheNames = () => page.evaluate(() => caches.keys());
  await page.goto("/icon.png");
  await page.evaluate(() => Promise.all([caches.open("lantern-2"), caches.open("another-app-1")]));

  await game.open({ cards: seerDeck });
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));
  await expect.poll(cacheNames).not.toContain("lantern-2");
  expect(await cacheNames()).toEqual(["another-app-1", "lantern-3"]);
});
