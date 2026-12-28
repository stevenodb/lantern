import { cardsToTake, dealingInstructions, deckTip } from "../dealing";
import { ROLES, type RoleId } from "../roles";
import { canKeepScreenOn } from "../screenLock";
import type { Settings } from "../settings";
import { create, element } from "./dom";
import { loadPicture } from "./picture";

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
    element("awake", HTMLElement).hidden = canKeepScreenOn;
  }

  show(settings: Settings) {
    const takeCards = createStep("Take these cards out of the box.");
    takeCards.append(createPictures(cardsToTake(settings)));
    this.instructions.replaceChildren(takeCards, ...dealingInstructions(settings).map(createStep));
    this.tip.textContent = deckTip(settings);
    this.root.hidden = false;
  }

  hide() {
    this.root.hidden = true;
  }
}

function createStep(instruction: string): HTMLElement {
  const step = create("li");
  step.textContent = instruction;
  return step;
}

function createPictures(roles: RoleId[]): HTMLElement {
  const pictures = create("div", "cards-to-take");
  pictures.style.setProperty("--columns", String(Math.ceil(roles.length / 2)));
  pictures.append(...roles.map(createPicture));
  return pictures;
}

function createPicture(role: RoleId): HTMLElement {
  const { title, asset } = ROLES[role];
  const picture = create("img");
  picture.alt = title;
  loadPicture(picture, asset, () => picture.replaceWith(createName(title)));
  return picture;
}

function createName(title: string): HTMLElement {
  const name = create("span");
  name.textContent = title;
  return name;
}
