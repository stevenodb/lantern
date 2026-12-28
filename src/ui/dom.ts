export function element<T extends Element>(id: string, type: new () => T): T {
  const found = document.getElementById(id);
  if (!(found instanceof type)) throw new Error(`index.html has no ${type.name} with id "${id}"`);
  return found;
}

export function create<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = "",
): HTMLElementTagNameMap[K] {
  const created = document.createElement(tag);
  if (className) created.className = className;
  return created;
}

export function createExplanation(title: string, text: string): HTMLElement {
  const name = create("strong");
  name.textContent = title;
  const explanation = create("div");
  explanation.append(name, text);
  return explanation;
}
