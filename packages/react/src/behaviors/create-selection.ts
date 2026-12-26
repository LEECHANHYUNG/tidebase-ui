import type { RovingFocus } from "./create-roving-focus.ts";
import type { Part } from "./part.ts";

/** What can change while the selection is there. */
export interface SelectionSettings<Value> {
  /** What is chosen: one value, or a list of them in the order in which they were chosen. */
  value: Value;
  /**
   * True when someone else keeps the value. A press then only runs `onValueChange`, and
   * nothing changes until `update({ value })`.
   */
  controlled?: boolean | undefined;
  /** Takes every item out of use. */
  disabled?: boolean | undefined;
  /**
   * Runs once for each change that the user makes, after the selection and its listeners
   * have it. Never for `update()`, and not for a press that changes nothing.
   */
  onValueChange?: ((value: Value) => void) | undefined;
}

/** Accessible name of the group. */
export type SelectionName =
  | { label: string }
  /** The element has an `aria-label` or an `aria-labelledby` of its own when it is mounted. */
  | { from: "element" };

export interface RadioSettings extends SelectionSettings<string> {
  /** Focus still moves, but nothing can be chosen. */
  readOnly?: boolean | undefined;
  required?: boolean | undefined;
}

/**
 * One of several, and always one. Moving to an item with the arrow keys chooses it. Every
 * connection is required, so leaving one out is a type error.
 */
export interface RadioGroupOptions extends RadioSettings {
  role: "radiogroup";
  name: SelectionName;
  /** The items, and how arrow keys move between them. */
  items: RovingFocus<"radio">;
}

/** Any number of buttons that are on or off. Each of them is in the Tab order. */
export interface ToggleGroupOptions extends SelectionSettings<readonly string[]> {
  role: "group";
  name: SelectionName;
}

/** What tells one item from another. */
export interface SelectionItem {
  value: string;
  disabled?: boolean | undefined;
}

export interface Selection<Settings extends { value: unknown }> {
  /** Every `item` has to be a `<button>`, inside of the element of `group`. */
  parts: { group: Part; item: Part<SelectionItem> };
  value(): Settings["value"];
  /**
   * Does what a press on the item does: chooses it, or turns it on or off. Nothing happens
   * if it is disabled, or if the group is disabled or read-only.
   */
  select(item: string): void;
  /** Changes what is given and leaves the rest. Does not run `onValueChange`. */
  update(changes: Partial<Settings>): void;
  /**
   * Runs after every change of the value, a setting, or the item that Tab goes to. Returns a
   * function that unsubscribes.
   */
  subscribe(listener: () => void): () => void;
}

/**
 * Remembers what is chosen, and says so to assistive technology. Other roles, such as tabs,
 * will need other connections and get their own type.
 */
export function createSelection(options: RadioGroupOptions): Selection<RadioSettings>;
export function createSelection(
  options: ToggleGroupOptions,
): Selection<SelectionSettings<readonly string[]>>;
export function createSelection(
  options: RadioGroupOptions | ToggleGroupOptions,
): Selection<RadioSettings> | Selection<SelectionSettings<readonly string[]>> {
  const { role, name, ...rest } = options;
  const { items: roving, ...given } = rest as Partial<RadioGroupOptions>;
  // From here on the two kinds differ only in the shape of the value.
  type Settings = Omit<RadioSettings, "value" | "onValueChange"> &
    SelectionSettings<string | readonly string[]>;
  const settings = given as Settings;
  const listeners = new Set<() => void>();
  const items = new Set<{ element: HTMLElement } & SelectionItem>();
  let group: HTMLElement | undefined;

  const notify = () => {
    for (const listener of listeners) listener();
  };
  const isSelected = (item: string) =>
    typeof settings.value === "string" ? settings.value === item : settings.value.includes(item);
  const showCurrent = () => {
    if (typeof settings.value === "string") roving?.setCurrent(settings.value);
  };
  showCurrent();
  roving?.subscribe(notify);

  function select(item: string) {
    const { value, controlled, disabled, readOnly } = settings;
    if (disabled || readOnly) return;
    if ([...items].some((it) => it.value === item && it.disabled)) return;
    let next: string | readonly string[] = item;
    if (typeof value !== "string") {
      next = isSelected(item) ? value.filter((it) => it !== item) : [...value, item];
    } else if (value === item) return;
    if (!controlled) {
      settings.value = next;
      showCurrent();
      notify();
    }
    settings.onValueChange?.(next);
  }

  function update(changes: Partial<Settings>) {
    const isChange = Object.entries(changes).some(
      ([key, value]) => settings[key as keyof Settings] !== value,
    );
    if (!isChange) return;
    Object.assign(settings, changes);
    showCurrent();
    notify();
    checkLater();
  }

  let checking: ReturnType<typeof setTimeout> | undefined;
  const reported = new Set<string>();
  /**
   * Looks for what no type can see. It waits, because parts are mounted one after another,
   * and in any order.
   */
  function checkLater() {
    if (process.env.NODE_ENV === "production") return;
    clearTimeout(checking);
    checking = setTimeout(() => {
      for (const problem of findProblems()) {
        if (reported.has(problem)) continue;
        reported.add(problem);
        console.error(`createSelection, "${role}": ${problem}`, group ?? "");
      }
    });
  }

  function findProblems(): string[] {
    if (process.env.NODE_ENV === "production") return [];
    const problems: string[] = [];
    const values = [...items].map(({ value }) => value);
    if (group && !isNamed(group)) {
      problems.push(
        "it has no name for screen readers. Give the group an `aria-label` or an `aria-labelledby`. A <Field> around it does that for a control of tidebase.",
      );
    }
    if (!group && items.size > 0) {
      problems.push("its `group` part is not on the page, so keys and screen readers miss it.");
    }
    for (const value of new Set(values.filter((it, index) => values.indexOf(it) !== index))) {
      problems.push(`more than one item has the value "${value}".`);
    }
    // Without any item they may still be on their way.
    if (typeof settings.value === "string" && items.size > 0 && !values.includes(settings.value)) {
      problems.push(`no item has the value "${settings.value}", so none is chosen.`);
    }
    if ([...items].some(({ element }) => element.localName !== "button")) {
      problems.push("every item has to be a <button>, or Space and `disabled` do nothing.");
    }
    return problems;
  }

  const groupPart: Part = {
    attributes: () => ({
      role,
      ...("label" in name && { "aria-label": name.label }),
      "aria-disabled": settings.disabled ? true : undefined,
      "data-disabled": settings.disabled ? "" : undefined,
      ...(role === "radiogroup" && {
        "aria-readonly": settings.readOnly ? true : undefined,
        "data-readonly": settings.readOnly ? "" : undefined,
        "aria-required": settings.required ? true : undefined,
        "data-required": settings.required ? "" : undefined,
      }),
    }),
    mount(element) {
      group = element;
      const unmountItems = roving?.mountContainer(element, select);
      checkLater();
      return () => {
        group = undefined;
        unmountItems?.();
        clearTimeout(checking);
      };
    },
  };

  const itemPart: Part<SelectionItem> = {
    attributes({ value, disabled }) {
      const isOff = disabled || settings.disabled;
      const isOn = isSelected(value);
      return {
        ...(roving
          ? { ...roving.item.attributes({ value, disabled: isOff }), "aria-checked": isOn }
          : { disabled: isOff ? true : undefined, "aria-pressed": isOn }),
        type: "button",
        "data-selected": isOn ? "" : undefined,
      };
    },
    mount(element, item) {
      const mounted = { element, ...item };
      const listening = new AbortController();
      items.add(mounted);
      const unmountFocus = roving?.item.mount(element, item);
      // Space and Enter on a button arrive as a click too.
      element.addEventListener("click", () => select(item.value), { signal: listening.signal });
      checkLater();
      return () => {
        items.delete(mounted);
        unmountFocus?.();
        listening.abort();
        if (group) checkLater();
      };
    },
  };

  return {
    parts: { group: groupPart, item: itemPart },
    value: () => settings.value,
    select,
    update,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  } as Selection<RadioSettings>;
}

const isNamed = (element: HTMLElement) =>
  ["aria-label", "aria-labelledby", "title"].some((it) => element.getAttribute(it)?.trim());
