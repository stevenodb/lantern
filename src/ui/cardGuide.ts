import { ROLE_IDS, ROLES, type RoleId } from "../roles";
import { copiesOf, type Settings } from "../settings";
import { create, element } from "./dom";
import { createPictureBesideName } from "./picture";

export function showCardGuide(settings: Settings) {
  const selectedRoles = ROLE_IDS.filter((role) => copiesOf(settings, role) > 0);
  element("card-guide", HTMLElement).replaceChildren(...selectedRoles.map(explain));
  element("card-guide-dialog", HTMLDialogElement).showModal();
}

function explain(role: RoleId): HTMLElement {
  const { title, hint, asset } = ROLES[role];
  const name = create("strong");
  name.textContent = title;
  const text = create("div");
  text.append(name, hint);
  const item = create("li");
  item.append(createPictureBesideName(asset), text);
  return item;
}
