import { dealingInstructions, deckTip } from "../dealing";
import type { Settings } from "../settings";
import { create, element } from "./dom";

interface DealActions {
  onBegin: () => void;
  onBackToCards: () => void;
}

export class DealScreen {
  private readonly root = element("deal", HTMLElement);
  private readonly instructions = element("dealing-instructions", HTMLElement);
  private readonly tip = element("deck-tip", HTMLElement);

  constructor({ onBegin, onBackToCards }: DealActions) {
    element("begin", HTMLButtonElement).onclick = onBegin;
    element("back-to-cards", HTMLButtonElement).onclick = onBackToCards;
  }

  show(settings: Settings) {
    const items = dealingInstructions(settings).map((instruction) => {
      const item = create("li");
      item.textContent = instruction;
      return item;
    });
    this.instructions.replaceChildren(...items);
    this.tip.textContent = deckTip(settings);
    this.root.hidden = false;
  }

  hide() {
    this.root.hidden = true;
  }
}
