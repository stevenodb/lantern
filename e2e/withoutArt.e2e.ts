import { expect, test } from "./game";

const deck = { wolf: 2, seer: 1, robber: 1, pi: 1, villager: 1 };

test.use({ serviceWorkers: "block" });

test.beforeEach(async ({ page }) => {
  await page.route("**/assets/**", (route) => route.fulfill({ status: 404 }));
});

test("shows names instead of the pictures when setting up", async ({ game, page }) => {
  await game.open({ cards: deck });
  await expect(page.locator("#setup .card img")).toHaveCount(0);
  await expect(game.card("Seer")).toBeVisible();

  await game.deal.click();
  await expect(page.locator("#dealing-instructions span")).toHaveText([
    "Werewolf",
    "Werewolf",
    "Seer",
    "Robber",
    "Villager",
    "Paranormal Investigator",
  ]);
  await expect(page.locator("#dealing-instructions img")).toHaveCount(0);
});

test("shows the lantern and uses the phone's voice during the night", async ({ game, page }) => {
  await game.open({ cards: deck });
  await game.begin();
  await game.skipTo("Seer");
  await expect(page.locator("#lamp")).toBeVisible();
  await expect(page.locator("#art")).toBeHidden();
  await expect.poll(() => game.heard()).toContainEqual(expect.stringMatching(/^backup voice: Seer, wake up/));
});

test("only offers the background sounds it makes itself", async ({ game, page }) => {
  await game.open({ cards: deck, backgroundSound: "rec:wolves" });
  const sound = page.locator("#sound");
  await expect(sound.locator("option")).toHaveText(["Wind", "Fireplace", "Crickets", "Heartbeat", "Off"]);
  await expect(sound).toHaveValue("fire");
});

test("keeps the checkmark clear of the card's name", async ({ game, page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await game.open({ players: 10, cards: { ...deck, trouble: 1, doppel: 1, insomniac: 1, apprentice: 1 } });
  await expect(page.locator("#setup .card img")).toHaveCount(0);
  const covered = await page.locator('.card[aria-pressed="true"]').evaluateAll((cards) =>
    cards
      .filter((card) => {
        const name = document.createRange();
        name.selectNodeContents(card);
        const box = card.getBoundingClientRect();
        const mark = getComputedStyle(card, "::after");
        const markBottom = box.top + card.clientTop + parseFloat(mark.top) + parseFloat(mark.height);
        const markLeft = box.right - card.clientLeft - parseFloat(mark.right) - parseFloat(mark.width);
        return [...name.getClientRects()].some(({ top, right }) => top < markBottom && right > markLeft);
      })
      .map((card) => card.textContent),
  );
  expect(covered).toEqual([]);
});
