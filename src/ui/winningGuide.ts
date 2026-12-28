import type { Settings } from "../settings";
import { winningRules } from "../winning";
import { create, createExplanation, element } from "./dom";

export function showWinningGuide(settings: Settings) {
  const items = winningRules(settings).map(({ title, text }) => {
    const item = create("li");
    item.append(createExplanation(title, text));
    return item;
  });
  element("winning-guide", HTMLElement).replaceChildren(...items);
  element("winning-guide-dialog", HTMLDialogElement).showModal();
}
