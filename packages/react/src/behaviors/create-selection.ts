import { createCheck } from "./create-check.ts";
import type { RovingAttribute, RovingFocus } from "./create-roving-focus.ts";
import type { PanelPart, TabItem, TabPanels, TabPart } from "./create-tab-panels.ts";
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
   * have it. Never for `update()`, and not for a press that changes nothing. If someone else
   * keeps the value and has not taken the last one, a press on the one that is still chosen
   * counts as a change, because the last one could be on its way.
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

export interface TabListSettings extends Omit<SelectionSettings<string>, "disabled"> {
  /**
   * `automatic` chooses every tab that an arrow key moves to. With `manual` the keys only move
   * focus, and Space, Enter or a press chooses.
   * @default "automatic"
   */
  activation?: "automatic" | "manual" | undefined;
}

/**
 * One of several tabs, each with a panel. Every connection is required, so leaving one out is
 * a type error.
 */
export interface TabListOptions extends TabListSettings {
  role: "tablist";
  name: SelectionName;
  /**
   * The tabs, and how arrow keys move between them. Its `keys` say how they lie, `horizontal`
   * or `vertical`, and screen readers hear the same.
   */
  items: RovingFocus<"tab">;
  /** The panels, and what links them to their tabs. */
  panels: TabPanels;
}

/** What tells one item from another. */
export interface SelectionItem {
  value: string;
  disabled?: boolean | undefined;
}

/**
 * Without `aria-label`: the group writes one only for `{ label }`. For `{ from: "element" }`
 * the product has to.
 */
type GroupPart = Part<
  void,
  | "role"
  | "aria-disabled"
  | "aria-readonly"
  | "aria-required"
  | "data-disabled"
  | "data-readonly"
  | "data-required"
>;
type ItemPart = Part<
  SelectionItem,
  RovingAttribute | "type" | "aria-checked" | "aria-pressed" | "data-selected"
>;

export interface Selection<Settings extends { value: unknown }> {
  /** Every `item` has to be a `<button>`, inside of the element of `group`. */
  parts: { group: GroupPart; item: ItemPart };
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

type TabListPart = Part<void, "role" | "aria-orientation">;

export interface TabSelection extends Omit<Selection<TabListSettings>, "parts"> {
  /**
   * Every `item` is a `<button>` or a link, inside of the element of `group`. There is one
   * `panel` for each value, outside of it. One that is not chosen is `hidden`, or may be taken
   * off the page.
   */
  parts: { group: TabListPart; item: TabPart; panel: PanelPart };
}

/** Remembers what is chosen, and says so to assistive technology. */
export function createSelection(options: RadioGroupOptions): Selection<RadioSettings>;
export function createSelection(
  options: ToggleGroupOptions,
): Selection<SelectionSettings<readonly string[]>>;
export function createSelection(options: TabListOptions): TabSelection;
export function createSelection(
  options: RadioGroupOptions | ToggleGroupOptions | TabListOptions,
): Selection<RadioSettings> | Selection<SelectionSettings<readonly string[]>> | TabSelection {
  const { role, name, ...rest } = options;
  const {
    items: roving,
    panels,
    ...given
  } = rest as Partial<Omit<RadioGroupOptions, "items"> & Pick<TabListOptions, "items" | "panels">>;
  // From here on the kinds differ in the shape of the value, and tabs also have panels.
  type Settings = Omit<RadioSettings, "value" | "onValueChange"> &
    Pick<TabListSettings, "activation"> &
    SelectionSettings<string | readonly string[]>;
  const settings = given as Settings;
  const listeners = new Set<() => void>();
  const items = new Set<{ element: HTMLElement } & TabItem>();
  let group: HTMLElement | undefined;
  /** What the user chose last, while someone else keeps the value and has another one. */
  let asked: string | undefined;

  const notify = () => {
    for (const listener of listeners) listener();
  };
  const isSelected = (item: string) =>
    typeof settings.value === "string" ? settings.value === item : settings.value.includes(item);
  /** Is it chosen, and is there nothing on its way that would change that? */
  const isSettled = (item: string) => settings.value === item && (asked ?? item) === item;
  const showCurrent = () => {
    if (typeof settings.value === "string") roving?.setCurrent(settings.value);
  };
  showCurrent();
  roving?.subscribe(notify);
  panels?.connect(isSelected, () => {
    notify();
    if (group) check.later();
  });

  function select(item: string) {
    const { value, controlled, disabled, readOnly } = settings;
    if (disabled || readOnly) return;
    if ([...items].some((it) => it.value === item && it.disabled)) return;
    let next: string | readonly string[] = item;
    if (typeof value !== "string") {
      next = isSelected(item) ? value.filter((it) => it !== item) : [...value, item];
    } else if (isSettled(item)) return;
    if (controlled) {
      asked = item;
    } else {
      settings.value = next;
      showCurrent();
      notify();
    }
    settings.onValueChange?.(next);
    check.later();
  }

  /** Runs after an arrow key has moved focus to an item. */
  function follow(value: string) {
    if (settings.activation === "manual") return;
    const link = [...items].find((it) => it.value === value && it.tag === "a");
    if (!link) select(value);
    // Pressing it is what opens it, so the address goes along with the tab.
    else if (!link.disabled && !isSettled(value)) link.element.click();
  }

  function update(changes: Partial<Settings>) {
    const isChange = Object.entries(changes).some(
      ([key, value]) => settings[key as keyof Settings] !== value,
    );
    if (!isChange) return;
    Object.assign(settings, changes);
    if (!settings.controlled || settings.value === asked) asked = undefined;
    showCurrent();
    notify();
    check.later();
  }

  const check = createCheck(`createSelection, "${role}"`, findProblems, () => group);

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
    if ([...items].some(({ element, tag = "button" }) => element.localName !== tag)) {
      problems.push(
        panels
          ? 'a tab has to be a <button>, or a link with `tag: "a"`, or Space does nothing.'
          : "every item has to be a <button>, or Space and `disabled` do nothing.",
      );
    }
    if (panels && roving?.keys() === "both") {
      problems.push(
        'the `keys` of its items are "both". Tabs lie in one direction, and the arrow keys of the other one scroll the page.',
      );
    }
    return [...problems, ...(panels?.findProblems(values) ?? [])];
  }

  const groupPart: GroupPart & TabListPart = {
    attributes: () => ({
      role,
      ...("label" in name && { "aria-label": name.label }),
      ...(panels && { "aria-orientation": roving?.keys() === "vertical" ? "vertical" : undefined }),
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
      const unmountItems = roving?.mountContainer(element, follow);
      check.later();
      return () => {
        group = undefined;
        unmountItems?.();
        check.stop();
      };
    },
  };

  const itemPart: ItemPart & TabPart = {
    attributes(item) {
      const { value } = item;
      const isOff = Boolean(item.disabled || settings.disabled);
      const isOn = isSelected(value);
      return {
        ...(roving
          ? {
              ...roving.item.attributes({ value, disabled: isOff }),
              ...(!panels && { "aria-checked": isOn }),
            }
          : { disabled: isOff ? true : undefined, "aria-pressed": isOn }),
        type: "button",
        "data-selected": isOn ? "" : undefined,
        ...panels?.tab.attributes(item, isOff, group !== undefined),
      };
    },
    mount(element, item: TabItem) {
      const mounted = { element, ...item };
      const listening = new AbortController();
      const { signal } = listening;
      items.add(mounted);
      const unmountFocus = roving?.item.mount(element, item);
      panels?.tab.mount(element, item, signal);
      // Space and Enter on a button arrive as a click too.
      element.addEventListener(
        "click",
        (event) => {
          if (!panels?.tab.isOpenedElsewhere(item, event)) select(item.value);
        },
        { signal },
      );
      check.later();
      return () => {
        items.delete(mounted);
        unmountFocus?.();
        listening.abort();
        if (group) check.later();
      };
    },
  };

  return {
    parts: { group: groupPart, item: itemPart, ...(panels && { panel: panels.panel }) },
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
