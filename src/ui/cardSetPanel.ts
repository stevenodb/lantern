import { type CardSet, ROLE_IDS, ROLES, type RoleId, setOf } from "../roles";
import { type Cards, copiesOf, defaultCards, type Settings } from "../settings";
import { create, element } from "./dom";
import { createPictureBesideName } from "./picture";

const TITLES: Record<CardSet, string> = { "one-night": "One Night", daybreak: "Daybreak" };

interface Card {
  role: RoleId;
  copy: number;
  button: HTMLButtonElement;
}

/** One set of cards to pick from. Hiding it keeps its cards in the deck, so its toggle also counts them. */
export class CardSetPanel {
  private readonly toggle: HTMLButtonElement;
  private readonly section: HTMLElement;
  private readonly clearButton: HTMLButtonElement;
  private readonly roles: RoleId[];
  private readonly cards: Card[];

  constructor(
    private readonly set: CardSet,
    private readonly settings: Settings,
    private readonly onChange: () => void,
  ) {
    this.toggle = element(`show-${set}`, HTMLButtonElement);
    this.section = element(set, HTMLElement);
    this.clearButton = element(`clear-${set}`, HTMLButtonElement);
    this.roles = ROLE_IDS.filter((role) => setOf(role) === set);
    this.cards = this.roles.flatMap((role) => this.createCopies(role));
    element(`${set}-cards`, HTMLElement).append(...this.cards.map(({ button }) => button));

    this.toggle.onclick = () => this.toggleVisibility();
    this.clearButton.onclick = () => this.selectOnly({});
    element(`default-${set}`, HTMLButtonElement).onclick = () =>
      this.selectOnly(defaultCards(set, settings.players));
    this.showSelection();
  }

  refresh() {
    const isVisible = this.settings.visibleSets[this.set];
    const selected = this.cards.filter(isSelected).length;
    this.section.hidden = !isVisible;
    this.toggle.ariaPressed = String(isVisible);
    this.toggle.textContent = selected ? `${TITLES[this.set]} (${selected})` : TITLES[this.set];
    this.clearButton.disabled = selected === 0;
  }

  private toggleVisibility() {
    this.settings.visibleSets[this.set] = !this.settings.visibleSets[this.set];
    this.onChange();
  }

  private selectOnly(cards: Cards) {
    for (const role of this.roles) this.settings.cards[role] = cards[role] ?? 0;
    this.showSelection();
    this.onChange();
  }

  private showSelection() {
    for (const card of this.cards) setSelected(card, card.copy <= copiesOf(this.settings, card.role));
  }

  private createCopies(role: RoleId): Card[] {
    return Array.from({ length: ROLES[role].maxCopies }, (_, index) => this.createCard(role, index + 1));
  }

  private createCard(role: RoleId, copy: number): Card {
    const { title, asset, maxCopies } = ROLES[role];
    const button = create("button", "card");
    button.type = "button";
    if (maxCopies > 1) button.ariaLabel = `${title}, ${copy} of ${maxCopies}`;
    button.append(createPictureBesideName(asset), title);
    const card = { role, copy, button };
    button.onclick = () => this.toggleCard(card);
    return card;
  }

  private toggleCard(card: Card) {
    setSelected(card, !isSelected(card));
    const copies = this.cards.filter(({ role }) => role === card.role);
    this.settings.cards[card.role] = copies.filter(isSelected).length;
    this.onChange();
  }
}

const isSelected = ({ button }: Card) => button.ariaPressed === "true";

function setSelected({ button }: Card, selected: boolean) {
  button.ariaPressed = String(selected);
}
