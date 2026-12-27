import { createCheck } from "./create-check.ts";
import type { RovingAttribute, RovingFocus } from "./create-roving-focus.ts";
import type { Part } from "./part.ts";
import { createTabPanels, idOf, type PanelPart } from "./tab-panels.ts";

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
  /** What the `id` of every tab and of every panel begins with. The value comes after it. */
  ids: { item: string; panel: string };
}

/** What tells one item from another. */
export interface SelectionItem {
  value: string;
  disabled?: boolean | undefined;
}

export interface TabItem extends SelectionItem {
  /**
   * `a` for a link, which needs an `href`. Space then presses it, and an arrow key that chooses
   * it opens it too.
   * @default "button"
   */
  tag?: "button" | "a" | undefined;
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
type TabPart = Part<
  TabItem,
  | RovingAttribute
  | "id"
  | "type"
  | "aria-selected"
  | "aria-controls"
  | "data-selected"
  | "data-disabled"
>;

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
    ids,
    ...given
  } = rest as Partial<Omit<RadioGroupOptions, "items"> & Pick<TabListOptions, "items" | "ids">>;
  // From here on the kinds differ in the shape of the value, and tabs also have panels.
  type Settings = Omit<RadioSettings, "value" | "onValueChange"> &
    Pick<TabListSettings, "activation"> &
    SelectionSettings<string | readonly string[]>;
  const settings = given as Settings;
  const listeners = new Set<() => void>();
  const items = new Set<{ element: HTMLElement } & TabItem>();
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
  const panels =
    ids &&
    createTabPanels(ids, isSelected, () => {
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
    } else if (value === item) return;
    if (!controlled) {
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
    else if (!link.disabled && !isSelected(value)) link.element.click();
  }

  function update(changes: Partial<Settings>) {
    const isChange = Object.entries(changes).some(
      ([key, value]) => settings[key as keyof Settings] !== value,
    );
    if (!isChange) return;
    Object.assign(settings, changes);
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
    if (panels) {
      const owners = panels.values();
      for (const value of new Set(owners.filter((it, index) => owners.indexOf(it) !== index))) {
        problems.push(`more than one panel has the value "${value}".`);
      }
      const { value } = settings;
      if (typeof value === "string" && values.includes(value) && !owners.includes(value)) {
        problems.push(
          `no panel has the value "${value}", so its tab leads nowhere. Links to other pages belong into a <nav> and are no tabs.`,
        );
      }
    }
    return problems;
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

  /** What a tab says in place of what a radio says. */
  const describeTab = ({ value, tag }: TabItem, isOn: boolean, isOff: boolean) => ({
    id: ids && idOf(ids.item, value),
    "aria-selected": isOn,
    // Only one that is on the page. Before anything is, that is the panel of the chosen tab.
    "aria-controls":
      ids && (group ? panels?.has(value) : isOn) ? idOf(ids.panel, value) : undefined,
    "data-disabled": isOff ? ("" as const) : undefined,
    // For a link it would be the type of a file, and it knows no `disabled` either.
    ...(tag === "a" && {
      type: undefined,
      disabled: undefined,
      "aria-disabled": isOff ? (true as const) : undefined,
    }),
  });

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
        ...(panels && describeTab(item, isOn, isOff)),
      };
    },
    mount(element, item: TabItem) {
      const mounted = { element, ...item };
      const listening = new AbortController();
      const { signal } = listening;
      items.add(mounted);
      const unmountFocus = roving?.item.mount(element, item);
      if (item.tag === "a") listenToLink(element, item, signal);
      // Space and Enter on a button arrive as a click too.
      element.addEventListener(
        "click",
        (event) => {
          // The browser opens the link somewhere else, and nothing changes here.
          if (item.tag === "a" && isModified(event)) return;
          select(item.value);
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
    parts: { group: groupPart, item: itemPart, ...(panels && { panel: panels.part }) },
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

const isModified = (event: MouseEvent | KeyboardEvent) =>
  event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;

/** What a button does by itself: Space presses it, and nothing happens while it is disabled. */
function listenToLink(link: HTMLElement, { disabled }: TabItem, signal: AbortSignal) {
  link.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== " " || event.target !== link || isModified(event)) return;
      event.preventDefault();
      if (!event.repeat) link.click();
    },
    { signal },
  );
  // Routers leave a click alone that somebody has stopped already.
  if (disabled) link.addEventListener("click", (event) => event.preventDefault(), { signal });
}

const isNamed = (element: HTMLElement) =>
  ["aria-label", "aria-labelledby", "title"].some((it) => element.getAttribute(it)?.trim());
