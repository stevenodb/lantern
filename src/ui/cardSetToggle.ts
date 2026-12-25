import { type CardSet, ROLE_IDS, setOf } from "../roles";
import { copiesOf, type Settings } from "../settings";
import { element } from "./dom";

const TITLES: Record<CardSet, string> = { "one-night": "One Night", daybreak: "Daybreak" };

/** A button that shows or hides one set of cards. Hidden cards stay in the deck, so it also counts them. */
export class CardSetToggle {
  private readonly button: HTMLButtonElement;
  private readonly section: HTMLElement;

  constructor(
    private readonly set: CardSet,
    private readonly settings: Settings,
    onChange: () => void,
  ) {
    this.button = element(`show-${set}`, HTMLButtonElement);
    this.section = element(set, HTMLElement);
    this.button.onclick = () => {
      settings.visibleSets[set] = !settings.visibleSets[set];
      onChange();
    };
  }

  refresh() {
    const isVisible = this.settings.visibleSets[this.set];
    this.section.hidden = !isVisible;
    this.button.ariaPressed = String(isVisible);
    const selected = ROLE_IDS.filter((role) => setOf(role) === this.set).reduce(
      (total, role) => total + copiesOf(this.settings, role),
      0,
    );
    this.button.textContent = selected ? `${TITLES[this.set]} (${selected})` : TITLES[this.set];
  }
}
