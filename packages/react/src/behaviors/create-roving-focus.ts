import { createCheck } from "./create-check.ts";
import { isRightToLeft } from "./elements.ts";
import type { Optional, Part } from "./part.ts";

/** The arrow keys to listen to. */
export type ArrowKeys = "vertical" | "horizontal" | "both";

export interface RovingFocusOptions<ItemRole extends string> {
  /** Role of every item. The container's role decides which one is valid. */
  itemRole: ItemRole;
  /**
   * Which arrow keys move. Left and right follow the direction of the text.
   * @default "vertical"
   */
  keys?: ArrowKeys;
  /**
   * Does the last item lead to the first one, and the other way around?
   * @default true
   */
  wrap?: boolean;
  /**
   * Do Home and End go to the first and the last item?
   * @default true
   */
  homeAndEnd?: boolean;
  /**
   * `focus` lets a disabled item have focus, so that everyone can find out it is there. It
   * then gets `aria-disabled`. With `skip` it gets `disabled` and has to be a `<button>`.
   * @default "focus"
   */
  disabledItems?: "focus" | "skip";
}

/**
 * What tells one item from another. Focus comes to a menu when it opens and never with Tab,
 * so its items do not need any of it.
 */
export type RovingItem<ItemRole extends string = string> = ItemRole extends `menuitem${string}`
  ? Optional<{ value?: string; disabled?: boolean | undefined }>
  : { value: string; disabled?: boolean | undefined };

/** What it writes on every item. */
export type RovingAttribute = "role" | "tabindex" | "disabled" | "aria-disabled";

export interface RovingFocus<ItemRole extends string = string> {
  itemRole: ItemRole;
  item: Part<RovingItem<ItemRole>, RovingAttribute>;
  /** `current` is the item that Tab goes to. */
  focus(to: "first" | "last" | "current"): void;
  /**
   * Says which item Tab goes to while focus is elsewhere. If that one cannot have focus, it
   * is the first one that can. Does not run the listeners: the caller knows already.
   */
  setCurrent(value: string | undefined): void;
  /** Which arrow keys move now. */
  keys(): ArrowKeys;
  /** The item an event happened in, if any. */
  itemOf(event: Event): HTMLElement | undefined;
  /** The items that can have focus, in the order on the page. */
  elements(): HTMLElement[];
  /**
   * Changes what is given and leaves the rest: whether it wraps, or which arrow keys move, for
   * items that lie another way on a wide screen.
   */
  update(changes: Pick<RovingFocusOptions<ItemRole>, "keys" | "wrap">): void;
  /**
   * Listens for keys on the element that holds the items. `onMove` runs after a key has
   * moved focus, with the value of the item that has it now.
   */
  mountContainer(container: HTMLElement, onMove?: (value: string) => void): () => void;
  /**
   * Runs when Tab goes to another item than before, or other keys move. Returns a function that
   * unsubscribes.
   */
  subscribe(listener: () => void): () => void;
}

/** Keys that a group has used already. One around it, as with a submenu, leaves them alone. */
const used = new WeakSet<Event>();

interface Mounted {
  element: HTMLElement;
  value: string | undefined;
  isDisabled: boolean;
}

/** Moves DOM focus between items with the arrow keys, and keeps one of them in the Tab order. */
export function createRovingFocus<const ItemRole extends string>(
  options: RovingFocusOptions<ItemRole>,
): RovingFocus<ItemRole> {
  const { itemRole, homeAndEnd = true } = options;
  let { keys = "vertical", wrap = true } = options;
  const skipsDisabled = options.disabledItems === "skip";
  const isInTabOrder = !itemRole.startsWith("menuitem");
  const items = new Set<Mounted>();
  const listeners = new Set<() => void>();
  let current: string | undefined;
  /** The item that has focus. It stays the one for Tab, so that Shift+Tab leaves the group. */
  let focused: Mounted | undefined;
  let tabStop: string | undefined;
  /** How many elements listen for keys right now. */
  let containers = 0;
  const check = createCheck(`createRovingFocus, "${itemRole}"`, findProblems);

  function findProblems(): string[] {
    if (process.env.NODE_ENV === "production") return [];
    const problems: string[] = [];
    if (items.size > 0 && containers === 0) {
      problems.push(
        "`mountContainer` was not called with the element around the items, so no key moves between them. The `group` of `createSelection` and the `content` of `createPopup` do it by themselves.",
      );
    }
    if (containers > 1) {
      problems.push(
        "it listens on more than one element at the same time, so Tab reaches only one item of all of them. Create one for each.",
      );
    }
    return problems;
  }

  const notify = () => {
    for (const listener of listeners) listener();
  };

  // Items can mount in any order, so sort by place in the document.
  const inOrder = () =>
    [...items].sort((a, b) =>
      a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
    );

  const isSkipped = ({ isDisabled }: Mounted) => skipsDisabled && isDisabled;
  // A disabled <fieldset> around it only shows in `:disabled`.
  const canHaveFocus = (it: Mounted) =>
    !isSkipped(it) && !(skipsDisabled && it.element.matches(":disabled"));

  function findTabStop(): string | undefined {
    // Leaves out what a <fieldset> does: nobody says when it is over, and until then Tab
    // passes by all of them anyway.
    const reachable = inOrder().filter((it) => !isSkipped(it));
    if (focused && reachable.includes(focused)) return focused.value;
    // On the server, and before the items are there, `current` is all there is to go by.
    const isThere = reachable.length === 0 || reachable.some(({ value }) => value === current);
    return isThere ? current : reachable[0]?.value;
  }

  function updateTabStop() {
    if (!isInTabOrder) return;
    const before = tabStop;
    tabStop = findTabStop();
    if (tabStop !== before) notify();
  }

  function find(to: "first" | "last" | "current") {
    const reachable = inOrder().filter(canHaveFocus);
    if (to === "current") return reachable.find(({ value }) => value === tabStop);
    return reachable.at(to === "first" ? 0 : -1);
  }

  const mountedOf = (event: Event) =>
    [...items].find(({ element }) => event.composedPath().includes(element));

  /** Where a key leads to. `undefined` if this does not listen to it. */
  function targetOf(event: KeyboardEvent, container: HTMLElement): Mounted | "none" | undefined {
    if (homeAndEnd && event.key === "Home") return find("first") ?? "none";
    if (homeAndEnd && event.key === "End") return find("last") ?? "none";
    const step = stepOf(event.key, keys, container);
    if (!step) return undefined;
    const reachable = inOrder().filter(canHaveFocus);
    const from = mountedOf(event);
    const index = from ? reachable.indexOf(from) : -1;
    if (index === -1) return find(step === 1 ? "first" : "last") ?? "none";
    const next = reachable[index + step];
    if (next) return next;
    return wrap ? (find(step === 1 ? "first" : "last") ?? "none") : "none";
  }

  const item: Part<
    Optional<{ value?: string; disabled?: boolean | undefined }>,
    RovingAttribute
  > = {
    attributes(options) {
      const { value, disabled } = options ?? {};
      const isDisabled = disabled ? true : undefined;
      return {
        role: itemRole,
        tabindex: isInTabOrder && value !== undefined && value === tabStop ? 0 : -1,
        ...(skipsDisabled ? { disabled: isDisabled } : { "aria-disabled": isDisabled }),
      };
    },
    mount(element, options) {
      const { value, disabled = false } = options ?? {};
      const mounted = { element, value, isDisabled: disabled };
      items.add(mounted);
      check.later();
      // It is mounted again when its options change, also while it has focus.
      // The document only knows of the element around a shadow root.
      const { activeElement } = element.getRootNode() as Document | ShadowRoot;
      if (element === activeElement) focused = mounted;
      updateTabStop();
      return () => {
        items.delete(mounted);
        if (focused === mounted) focused = undefined;
        updateTabStop();
      };
    },
  };

  return {
    itemRole,
    item: item as Part<RovingItem<ItemRole>, RovingAttribute>,
    focus: (to) => find(to)?.element.focus(),
    setCurrent(value) {
      current = value;
      if (isInTabOrder) tabStop = findTabStop();
    },
    keys: () => keys,
    itemOf: (event) => mountedOf(event)?.element,
    elements: () =>
      inOrder()
        .filter(canHaveFocus)
        .map(({ element }) => element),
    update(changes) {
      wrap = changes.wrap ?? wrap;
      if (changes.keys === undefined || changes.keys === keys) return;
      keys = changes.keys;
      notify();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    mountContainer(container, onMove) {
      containers++;
      check.later();
      const listening = new AbortController();
      const { signal } = listening;
      container.addEventListener(
        "keydown",
        (event) => {
          if (used.has(event) || event.ctrlKey || event.metaKey || event.altKey) return;
          const target = targetOf(event, container);
          if (!target) return;
          used.add(event);
          // Also at the end of a list that does not wrap, or the page would scroll.
          event.preventDefault();
          if (target === "none") return;
          target.element.focus();
          if (target.value !== undefined) onMove?.(target.value);
        },
        { signal },
      );
      if (isInTabOrder) {
        container.addEventListener(
          "focusin",
          (event) => {
            focused = mountedOf(event);
            updateTabStop();
          },
          { signal },
        );
        container.addEventListener(
          "focusout",
          (event) => {
            // Moving on to another item ends in the listener above.
            if (event.relatedTarget && container.contains(event.relatedTarget as Node)) return;
            focused = undefined;
            updateTabStop();
          },
          { signal },
        );
      }
      return () => {
        listening.abort();
        containers--;
        // Its items may still be there for a moment.
        check.stop();
      };
    },
  };
}

function stepOf(key: string, keys: ArrowKeys, container: HTMLElement): 1 | -1 | undefined {
  if (keys !== "horizontal") {
    if (key === "ArrowDown") return 1;
    if (key === "ArrowUp") return -1;
  }
  if (keys !== "vertical" && (key === "ArrowRight" || key === "ArrowLeft")) {
    return (key === "ArrowRight") === isRightToLeft(container) ? -1 : 1;
  }
  return undefined;
}
