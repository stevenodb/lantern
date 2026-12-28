import { expect, test } from "./game";

const pressed = "aria-pressed";

test("selects each copy of a card on its own", async ({ game }) => {
  await game.open({ cards: { wolf: 1, seer: 1, robber: 1, trouble: 1, villager: 2 } });
  await expect(game.deal).toHaveText("Deal the cards");

  const [first, second] = [game.card("Werewolf").nth(0), game.card("Werewolf").nth(1)];
  await second.click();
  await expect(game.deal).toHaveText("Remove 1 card (7 of 6)");
  await expect(game.deal).toBeDisabled();

  await first.click();
  await expect(first).toHaveAttribute(pressed, "false");
  await expect(second).toHaveAttribute(pressed, "true");
  await expect(game.deal).toBeEnabled();
});

test("clears and restores one set without touching the other", async ({ game, page }) => {
  await game.open({ cards: { doppel: 1, witch: 1 } });
  await page.locator("#clear-one-night").click();
  await expect(game.card("Doppelgänger")).toHaveAttribute(pressed, "false");
  await expect(game.card("Witch")).toHaveAttribute(pressed, "true");

  await page.locator("#default-one-night").click();
  await expect(page.locator("#one-night-cards [aria-pressed=true]")).toHaveCount(6);
  await expect(game.card("Witch")).toHaveAttribute(pressed, "true");
});

test("selects the default One Night cards for the number of players", async ({ game, page }) => {
  const villagers = page.locator(".card[aria-pressed=true]", { hasText: "Villager" });
  const selectDefault = page.locator("#default-one-night");
  await game.open({ players: 5 });
  await expect(game.deal).toHaveText("Add 2 cards (6 of 8)");
  await selectDefault.click();
  await expect(villagers).toHaveCount(3);
  await expect(game.deal).toHaveText("Deal the cards");

  await page.locator("#players button").last().click();
  await selectDefault.click();
  await expect(game.deal).toHaveText("Add 1 card (8 of 9)");
});

test("keeps the cards of a hidden set in the deck", async ({ game, page }) => {
  await game.open({ cards: { witch: 1 } });
  const daybreak = page.locator("#show-daybreak");
  await daybreak.click();
  await expect(game.card("Witch")).toBeHidden();
  await expect(daybreak).toHaveText("Daybreak (1)");
  await expect(game.deal).toHaveText("Add 5 cards (1 of 6)");

  await page.reload();
  await expect(game.card("Witch")).toBeHidden();
  await expect(daybreak).toHaveText("Daybreak (1)");
});

test("explains the selected cards", async ({ game, page }) => {
  await game.open({ cards: { wolf: 2, seer: 1 } });
  await page.getByRole("button", { name: "What do these cards do?" }).click();
  await expect(page.locator("#card-guide strong")).toHaveText(["Werewolf", "Seer"]);
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.locator("#card-guide")).toBeHidden();
});

test("shows a picture of every card to take out of the box", async ({ game, page }) => {
  await page.setViewportSize({ width: 320, height: 454 });
  await game.open({ cards: { wolf: 2, seer: 1, robber: 1, drunk: 1, witch: 1 } });
  await game.deal.click();
  const pictures = page.locator("#dealing-instructions img");
  const names = await pictures.evaluateAll((images: HTMLImageElement[]) => images.map(({ alt }) => alt));
  expect(names).toEqual(["Werewolf", "Werewolf", "Seer", "Robber", "Drunk", "Witch"]);
  await expect
    .poll(() => pictures.evaluateAll((images: HTMLImageElement[]) => images.every((i) => i.naturalWidth > 0)))
    .toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

for (const width of [320, 375, 1000]) {
  test(`spreads the cards to take over two rows at ${width} px wide`, async ({ game, page }) => {
    await page.setViewportSize({ width, height: 667 });
    await game.open();
    const cardsPerRow = () =>
      page.locator(".cards-to-take img").evaluateAll((images) => {
        const tops = images.map((image) => image.getBoundingClientRect().top);
        return [...new Set(tops)].map((top) => tops.filter((other) => other === top).length);
      });
    await game.deal.click();
    expect(await cardsPerRow()).toEqual([3, 3]);

    await page.locator("#back-to-cards").click();
    await page.locator("#players button").last().click();
    await page.locator("#players button").last().click();
    await game.card("Drunk").click();
    await game.card("Minion").click();
    await game.deal.click();
    expect(await cardsPerRow()).toEqual([4, 4]);
  });
}

test("explains how to deal, and goes back to the same cards", async ({ game, page }) => {
  await game.open({ cards: { alpha: 1, mystic: 1, seer: 1, robber: 1, witch: 1, drunk: 1 } });
  await game.deal.click();
  await expect(page.locator("#dealing-instructions")).toContainText("werewolf card that isn't in your deck");
  await page.locator("#back-to-cards").click();
  await expect(game.card("Alpha Wolf")).toHaveAttribute(pressed, "true");
});

for (const [width, height] of [
  [375, 553],
  [320, 454],
] as const) {
  test(`shows the tips without scrolling at ${width}x${height}`, async ({ game, page }) => {
    await page.setViewportSize({ width, height });
    await game.open({
      players: 4,
      cards: { mason: 1, insomniac: 1, bodyguard: 1, wolf: 2, seer: 1, drunk: 1 },
    });
    await game.deal.click();
    await expect(page.locator("#deck-tip")).toBeInViewport({ ratio: 1 });
  });
}

test("asks to turn off Auto-Lock before the night, only when the page cannot keep the screen on", async ({
  game,
  page,
}) => {
  const message = page.getByText("Turn off Auto-Lock");
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "wakeLock", { value: {}, configurable: true });
  });
  await game.open();
  await game.deal.click();
  await expect(page.locator("#begin")).toBeVisible();
  await expect(message).toBeHidden();

  await page.addInitScript(() => Reflect.deleteProperty(Navigator.prototype, "wakeLock"));
  await page.reload();
  await expect(message).toBeHidden();
  await game.deal.click();
  await expect(message).toBeInViewport({ ratio: 1 });
});
