import type { Cards } from "../src/settings";
import { expect, test } from "./game";

const wordyDeck: Cards = {
  doppel: 1,
  minion: 1,
  wolf: 2,
  mason: 1,
  sentinel: 1,
  pi: 1,
  revealer: 1,
  curator: 1,
  witch: 1,
  dream: 1,
  insomniac: 1,
  robber: 1,
};

const screens = [
  { name: "iPhone SE with Safari's bars", width: 375, height: 553 },
  { name: "iPhone SE", width: 375, height: 667 },
  { name: "first iPhone SE with Safari's bars", width: 320, height: 454 },
  { name: "iPhone 15", width: 393, height: 852 },
  { name: "iPhone SE on its side", width: 667, height: 331 },
];

for (const { name, width, height } of screens) {
  test(`every step fits and nothing moves: ${name}`, async ({ game, page }) => {
    await page.setViewportSize({ width, height });
    await game.open({ players: 10, cards: wordyDeck });
    await game.begin();

    const steps = await page.evaluate(() => {
      const box = (id: string) => document.getElementById(id)!.getBoundingClientRect();
      const skip = document.getElementById("skip")!;
      const narration = document.getElementById("narration")!;
      const measured = [];
      while (true) {
        measured.push({
          line: document.getElementById("line")!.textContent,
          textIsCutOff: narration.scrollHeight > narration.clientHeight,
          pageScrolls: document.documentElement.scrollHeight > innerHeight,
          positions: [box("picture").top, box("picture").height, box("who").top, box("stop").top].join(),
        });
        if (skip.hidden) return measured;
        skip.click();
      }
    });

    expect(steps.length).toBeGreaterThan(30);
    expect(steps.filter((step) => step.textIsCutOff || step.pageScrolls)).toEqual([]);
    expect(new Set(steps.map((step) => step.positions)).size).toBe(1);
  });
}

for (const { name, width, height } of screens) {
  test(`the main button stays in the same place when setting the table: ${name}`, async ({ game, page }) => {
    await page.setViewportSize({ width, height });
    await game.open();
    const bottomOf = (id: string) =>
      page.locator(id).evaluate((button) => Math.round(button.getBoundingClientRect().bottom));
    const dealBottom = await bottomOf("#start");
    await game.deal.click();
    expect(await bottomOf("#begin")).toBe(dealBottom);
  });
}

test("the setup screen is never wider than the display", async ({ game, page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await game.open();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});
