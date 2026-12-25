import { isDaybreak, pictureUrl, ROLE_IDS, ROLES, type RoleId } from "../roles";
import { copiesOf, type Settings } from "../settings";
import { create, element } from "./dom";

interface Card {
  role: RoleId;
  button: HTMLButtonElement;
}

export class CardPicker {
  private readonly cards: Card[] = [];

  constructor(
    private readonly settings: Settings,
    private readonly onChange: () => void,
  ) {
    for (const role of ROLE_IDS) {
      for (let copy = 1; copy <= ROLES[role].maxCopies; copy++) this.addCard(role, copy);
    }
  }

  clear() {
    for (const { button } of this.cards) setSelected(button, false);
    this.settings.cards = {};
    this.onChange();
  }

  private addCard(role: RoleId, copy: number) {
    const { title, asset, maxCopies } = ROLES[role];
    const button = create("button", "card");
    button.type = "button";
    if (maxCopies > 1) button.ariaLabel = `${title}, ${copy} of ${maxCopies}`;
    const face = create("img");
    face.alt = "";
    face.src = pictureUrl(asset);
    button.append(face, title);
    button.onclick = () => this.toggle(role, button);
    setSelected(button, copy <= copiesOf(this.settings, role));

    this.cards.push({ role, button });
    element(isDaybreak(role) ? "daybreak" : "roles", HTMLElement).append(button);
  }

  private toggle(role: RoleId, button: HTMLButtonElement) {
    setSelected(button, !isSelected(button));
    this.settings.cards[role] = this.cards.filter(
      (card) => card.role === role && isSelected(card.button),
    ).length;
    this.onChange();
  }
}

const isSelected = (button: HTMLButtonElement) => button.ariaPressed === "true";

function setSelected(button: HTMLButtonElement, selected: boolean) {
  button.ariaPressed = String(selected);
}
