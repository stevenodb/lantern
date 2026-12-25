import { create } from "./dom";

interface StepperOptions {
  label: string;
  min: number;
  max: number;
  get: () => number;
  set: (value: number) => void;
  onChange: () => void;
}

/** A number with a minus and a plus button. */
export class Stepper {
  private readonly output = create("output");
  private readonly fewer: HTMLButtonElement;
  private readonly more: HTMLButtonElement;

  constructor(
    container: HTMLElement,
    private readonly options: StepperOptions,
  ) {
    this.fewer = this.button("−", -1, "Fewer");
    this.more = this.button("+", +1, "More");
    container.append(this.fewer, this.output, this.more);
  }

  /** Shows the current value and disables the button that would leave the range. */
  refresh() {
    const { get, min, max } = this.options;
    this.output.textContent = String(get());
    this.fewer.disabled = get() <= min;
    this.more.disabled = get() >= max;
  }

  private button(symbol: string, change: number, action: string): HTMLButtonElement {
    const { label, get, set, onChange } = this.options;
    const button = create("button");
    button.type = "button";
    button.textContent = symbol;
    button.setAttribute("aria-label", `${action}: ${label}`);
    button.onclick = () => {
      set(get() + change);
      onChange();
    };
    return button;
  }
}
