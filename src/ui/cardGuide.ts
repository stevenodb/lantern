import { pictureUrl, ROLE_IDS, ROLES, type RoleId } from "../roles";
import { copiesOf, type Settings } from "../settings";
import { create, element } from "./dom";

export function showCardGuide(settings: Settings) {
  const selectedRoles = ROLE_IDS.filter((role) => copiesOf(settings, role) > 0);
  element("card-guide", HTMLElement).replaceChildren(...selectedRoles.map(explain));
  element("card-guide-dialog", HTMLDialogElement).showModal();
}

function explain(role: RoleId): HTMLElement {
  const { title, hint, asset } = ROLES[role];
  const face = create("img");
  face.alt = "";
  face.src = pictureUrl(asset);
  const name = create("strong");
  name.textContent = title;
  const text = create("div");
  text.append(name, hint);
  const item = create("li");
  item.append(face, text);
  return item;
}
