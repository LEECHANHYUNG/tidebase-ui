import { createCheck, PATIENCE } from "./create-check.ts";
import { createPosition, type PositionOptions } from "./create-position.ts";
import type { RovingAttribute, RovingFocus } from "./create-roving-focus.ts";
import type { Typeahead } from "./create-typeahead.ts";
import { focusedIn, hasFocus, hasName, isOff, isRightToLeft, isTextField } from "./elements.ts";
import { addLayer, isWithin } from "./layers.ts";
import type { Optional, Part, PartAttributes } from "./part.ts";
import { HOVER_DELAY, isMouseMove, isOnTheWay, type Point, REST_DELAY } from "./pointing.ts";

export type OpenReason =
  | "trigger"
  | "arrow-key"
  /** The mouse rested on what opens a submenu. */
  | "hover"
  /** `open()` was called without a reason. */
  | "program";

export type CloseReason =
  | "trigger"
  | "select"
  | "escape"
  | "tab"
  | "arrow-key"
  | "outside-press"
  | "focus-out"
  | "anchor-hidden"
  | "content-hidden"
  | "unmount"
  /** `close()` was called without a reason. */
  | "program";

export interface OpenChangeDetails {
  /** An `OpenReason` if it is open now, and else a `CloseReason`. */
  reason: OpenReason | CloseReason;
}

/** What can change while the popup is there. */
export interface PopupSettings {
  /**
   * Is it open? Its parts do not have to be on the page yet: it shows as soon as they are.
   * @default false
   */
  open?: boolean;
  /**
   * True when someone else keeps `open`. The user, `open()` and `close()` then only run
   * `onOpenChange`, and nothing changes until `update({ open })`.
   */
  controlled?: boolean | undefined;
  /**
   * Runs once for each opening and closing, after the popup, focus and the listeners are done
   * with it. After an item was chosen it waits until the click is over, so that the product can
   * take the item away. Never for `update()`.
   */
  onOpenChange?: ((open: boolean, details: OpenChangeDetails) => void) | undefined;
}

/** Accessible name of the content. */
export type PopupName = { from: "trigger" } | { label: string };

/** What every menu needs. Leaving something out that is required is a type error. */
interface MenuConnections extends PopupSettings {
  role: "menu";
  /** Links the trigger and the content. Must be the same on server and client. */
  ids: { trigger: string; content: string };
  name: PopupName;
  /** The items, how arrow keys move between them, and where focus goes on open. */
  items: RovingFocus<"menuitem">;
  /** Finds items by the letters they start with. */
  typeahead?: Typeahead;
  position?: Omit<PositionOptions, "onAnchorHidden">;
}

/** A menu that a button opens. */
export interface MenuPopupOptions extends MenuConnections {
  parent?: undefined;
}

/**
 * A menu that an item of another menu opens. By default it lies next to that item. Choosing
 * an item, or leaving with Tab, closes all of them.
 */
export interface SubmenuPopupOptions extends MenuConnections {
  parent: Popup<MenuParts> | Popup<SubmenuParts>;
}

/** Every role has a type of its own, because each needs other connections. */
export type PopupOptions = MenuPopupOptions | SubmenuPopupOptions;

export type MenuItemOptions = Optional<{
  value?: string;
  disabled?: boolean | undefined;
  /** For an item that is on or off, or one of several. Without it, it is a plain item. */
  type?: "checkbox" | "radio" | undefined;
  /** Is it on? Only for an item with a `type`. */
  checked?: boolean | undefined;
  /**
   * Does choosing it close the menu? By default a plain item does. One with a `type` closes
   * it with Enter only, so that a press, or Space, can change several.
   */
  closeOnSelect?: boolean | undefined;
}>;

type TriggerAttribute = "id" | "aria-haspopup" | "aria-expanded" | "aria-controls" | "data-open";

export type MenuParts = {
  /** Has to be a `<button>`. */
  trigger: Part<void, TriggerAttribute | "type">;
  /**
   * With `named` it leaves out the name, because the element has an `aria-label` or an
   * `aria-labelledby` of its own.
   */
  content: Part<
    Optional<{ named?: boolean | undefined }>,
    "id" | "role" | "popover" | "tabindex" | "data-open"
  >;
  /** A link in the menu is an item too: an `<a>` with this part. */
  item: Part<MenuItemOptions, RovingAttribute | "aria-checked" | "data-selected" | "data-disabled">;
};

export type SubmenuParts = Omit<MenuParts, "trigger"> & {
  /** Also an item of the menu around it. */
  trigger: Part<
    Optional<{ value?: string; disabled?: boolean | undefined }>,
    TriggerAttribute | RovingAttribute | "data-disabled"
  >;
};

export interface OpenOptions {
  /**
   * Which item gets focus. `keep` leaves it where it is.
   * @default "first"
   */
  focus?: "first" | "last" | "keep";
}

export interface Popup<Parts = MenuParts> {
  parts: Parts;
  /** From opening to closing, also while the content is not on the page yet. */
  isOpen(): boolean;
  /** Runs after every open and close. Returns a function that unsubscribes. */
  subscribe(listener: () => void): () => void;
  open(reason?: OpenReason, options?: OpenOptions): void;
  close(reason?: CloseReason): void;
  /** Changes what is given and leaves the rest. Does not run `onOpenChange`. */
  update(changes: PopupSettings): void;
}

/** What a menu and its submenus know about each other. */
interface Family {
  items: RovingFocus<"menuitem">;
  typeahead: Typeahead | undefined;
  root: Family;
  children: Set<Family>;
  isShown(): boolean;
  close(reason: CloseReason): void;
  /** Runs right before an item is taken away, so that focus does not go with it. */
  keepFocus(item: HTMLElement): void;
  /** Shows it if it is open and everything is there by now. */
  sync(): void;
  /** Takes it off the screen for as long as the menu around it is gone. */
  interrupt(): void;
  /** Closes it if focus has left it, and then looks at the one around it. */
  leave(next: Node): void;
  isTrigger(element: HTMLElement): boolean;
  /** Is the mouse on its way here, across what lies in between? */
  isApproached(point: Point): boolean;
}

/** Does the mouse only cross this item, on its way into a submenu that another one has opened? */
function isPassingOver(menu: Family, item: HTMLElement, at: Point): boolean {
  const open = [...menu.children].find((it) => it.isShown());
  return open !== undefined && !open.isTrigger(item) && open.isApproached(at);
}

const families = new WeakMap<object, Family>();
/** The content of every menu. A submenu can lie inside of the one around it. */
const contents = new WeakSet<EventTarget>();
const contentOf = (event: Event) => event.composedPath().find((it) => contents.has(it));

/**
 * After these the user is done pressing, so the page may scroll to show the trigger
 * that gets focus back. Any other close can happen while they scroll or aim at
 * something: an outside press closes before its click, and scrolling in between
 * makes the click land on whatever moved under the finger.
 */
const MAY_SCROLL = new Set<CloseReason>(["trigger", "select", "escape", "tab", "arrow-key"]);

const isShownNow = (content: HTMLElement) => content.matches(":popover-open");
/** How long a chosen item waits for the product to close the menu, in ms, before focus returns. */
const ANSWER_DELAY = 500;

/** The browser drops focus to the body when it removes or hides what has it. */
const isFocusLost = () => !document.activeElement || document.activeElement === document.body;

/**
 * A key that is still down after it has chosen an item must not press what gets focus then,
 * nor write into it. Firefox even clicks a button when Space is let go.
 */
function ignoreUntilReleased(key: string) {
  const listening = new AbortController();
  const always = { capture: true, signal: listening.signal };
  const stop = () => listening.abort();
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== key || !event.repeat) return stop();
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    always,
  );
  document.addEventListener(
    "keyup",
    (event) => {
      if (event.key !== key) return;
      event.preventDefault();
      stop();
    },
    always,
  );
  // Without `capture`, or every element that loses focus would end it.
  window.addEventListener("blur", stop, { signal: listening.signal });
}

/**
 * Opens and closes something that lies on top of the page, moves focus there and back, and
 * says so to assistive technology.
 */
export function createPopup(options: MenuPopupOptions): Popup<MenuParts>;
export function createPopup(options: SubmenuPopupOptions): Popup<SubmenuParts>;
export function createPopup(options: PopupOptions): Popup<MenuParts> | Popup<SubmenuParts>;
export function createPopup(options: PopupOptions): Popup<MenuParts> | Popup<SubmenuParts> {
  const { role, ids, name, items, typeahead } = options;
  const parent = options.parent && families.get(options.parent);
  if (options.parent && !parent) {
    throw new Error("createPopup: `parent` has to be what createPopup() returned, not a copy.");
  }
  const settings: PopupSettings & { open: boolean } = {
    open: options.open ?? false,
    controlled: options.controlled,
    onOpenChange: options.onOpenChange,
  };
  const listeners = new Set<() => void>();
  const children = new Set<Family>();
  /** What can be chosen here. The trigger of a submenu cannot. */
  const choices = new Map<HTMLElement, Exclude<MenuItemOptions, void>>();
  let trigger: HTMLElement | undefined;
  let content: HTMLElement | undefined;
  /** The content while it is on the screen. */
  let shown: HTMLElement | undefined;
  let stopWatching: (() => void) | undefined;
  /** While the browser hides the content, it cannot be shown. */
  let isLeaving = false;
  /** Whether focus was last seen in here. Tells a removed item from a blur elsewhere. */
  let hadFocus = false;
  /** Where focus goes when it shows, and the reason for hiding it. */
  let focusNext: OpenOptions["focus"] | HTMLElement = "first";
  let hideReason: CloseReason = "program";
  /** Set when a part went away while it was open: where focus was. */
  let interrupted: { focus: Element | null } | undefined;
  /** What `onOpenChange` said last, or what the product knows without it. */
  let told = settings.open;
  let isAsking = false;
  /** Waits for the end of the click that chose an item. */
  let afterClick: { run: () => void; timer: ReturnType<typeof setTimeout> } | undefined;
  /** The item that was chosen, while focus is on the trigger and the product has not closed it. */
  let chosen: { item: HTMLElement; timer: ReturnType<typeof setTimeout> } | undefined;
  /** Where the mouse was last seen on the trigger. */
  let pointed: Point | undefined;
  /** Was the content ever there since it opened? And did it close without? */
  let hadContent = false;
  let lacksContent = false;
  let contentSince = 0;

  const position = createPosition({
    ...(parent && { side: "inline-end" }),
    ...options.position,
    onAnchorHidden: () => close("anchor-hidden"),
  });

  const check = createCheck(`createPopup, "${role}"`, findProblems, () => trigger ?? content);

  function findProblems(): string[] {
    if (process.env.NODE_ENV === "production") return [];
    const problems: string[] = [];
    if (trigger && !hasName(trigger)) {
      problems.push(
        "its trigger has no name for screen readers. Give it a text, or an `aria-label` if there is only an icon in it.",
      );
    }
    // What a product draws in its place can come a little later.
    const wait = content && !trigger ? contentSince + PATIENCE - Date.now() : 0;
    if (wait > 0) check.later(wait);
    else if (content && !trigger) {
      problems.push("its `trigger` part is not on the page, so nothing opens it.");
    }
    if (lacksContent) {
      problems.push("it was opened and closed without its `content` part on the page.");
    }
    const other = content?.querySelector("button, a[href], input, select, textarea");
    if (other && !other.closest('[role^="menuitem"]')) {
      problems.push(
        `there is a <${other.localName}> in it that is not an item. The arrow keys and screen readers miss it. Make it an \`item\` part.`,
      );
    }
    return problems;
  }

  const notify = () => {
    for (const listener of listeners) listener();
  };

  /** Runs `onOpenChange`, but not from inside of itself. */
  function ask(open: boolean, details: OpenChangeDetails) {
    if (isAsking) return;
    isAsking = true;
    try {
      settings.onOpenChange?.(open, details);
    } finally {
      isAsking = false;
    }
  }

  /** For when the popup has changed by itself. */
  function tell(open: boolean, details: OpenChangeDetails) {
    if (open === told) return;
    told = open;
    settings.onOpenChange?.(open, details);
  }

  /**
   * React can take the item away as soon as `onOpenChange` has run, still before its own
   * `onClick` had its turn.
   */
  function runAfterClick(run: () => void) {
    flush();
    afterClick = { run, timer: setTimeout(flush) };
  }

  function flush() {
    if (!afterClick) return;
    const { run, timer } = afterClick;
    clearTimeout(timer);
    afterClick = undefined;
    run();
  }

  function open(reason: OpenReason = "program", { focus = "first" }: OpenOptions = {}) {
    if (settings.open || isLeaving) return;
    flush();
    focusNext = focus;
    if (settings.controlled) return ask(true, { reason });
    settings.open = true;
    if (trigger && content) show(trigger, content);
    else notify();
    if (settings.open) tell(true, { reason });
  }

  function close(reason: CloseReason = "program") {
    if (!settings.open || afterClick) return;
    for (const child of children) child.close(reason);
    hideReason = reason;
    if (settings.controlled) {
      if (reason === "focus-out") {
        // Opening another menu can have moved it, and the product may be about to close this one.
        return queueMicrotask(() => {
          if (settings.open && shown) ask(false, { reason });
        });
      }
      if (reason !== "select") return ask(false, { reason });
      // What the item does can already count on focus being back.
      const focused = shown && hasFocus(shown) ? focusedIn(shown) : undefined;
      if (focused) {
        clearTimeout(chosen?.timer);
        chosen = { item: focused, timer: setTimeout(returnToChosen, ANSWER_DELAY) };
        trigger?.focus();
      }
      return runAfterClick(() => {
        if (settings.open) ask(false, { reason });
      });
    }
    settings.open = false;
    finish();
    // A focus listener has opened it again. Nothing has changed then.
    if (settings.open) return;
    if (reason === "select") runAfterClick(() => tell(false, { reason }));
    else tell(false, { reason });
  }

  /** The product did not close it, so focus goes on where it was. True if it did. */
  function returnToChosen(): boolean {
    if (!chosen) return false;
    const { item, timer } = chosen;
    clearTimeout(timer);
    chosen = undefined;
    if (!shown || !trigger || !hasFocus(trigger)) return false;
    focusItems(shown.contains(item) ? item : "first");
    return true;
  }

  function update({ open = settings.open, ...changes }: PopupSettings) {
    const wasOpen = settings.open;
    Object.assign(settings, changes);
    // Only for a new value: what the popup did by itself can still wait to be told.
    if (open !== wasOpen) told = open;
    settings.open = open;
    if (open) return sync();
    if (!wasOpen) return;
    for (const child of children) child.close(hideReason);
    finish();
  }

  /** It is not open any more, so it leaves the screen. */
  function finish() {
    interrupted = undefined;
    lacksContent = !hadContent && trigger !== undefined;
    hadContent = false;
    check.later();
    const reason = hideReason;
    hideReason = "program";
    if (shown) hide(reason);
    else notify();
  }

  function sync() {
    if (!settings.open) return;
    hadContent ||= content !== undefined;
    if (shown || !trigger || !content?.isConnected || (parent && !parent.isShown())) return;
    show(trigger, content);
  }

  function show(trigger: HTMLElement, content: HTMLElement) {
    if (parent && !parent.isShown()) return notify();
    try {
      if (!isShownNow(content)) content.showPopover();
    } catch (error) {
      settings.open = false;
      throw error;
    }
    // A `beforetoggle` listener ran in between. It can cancel, or call close().
    if (!settings.open || !isShownNow(content)) {
      content.hidePopover();
      if (!settings.open) return;
      settings.open = false;
      if (settings.controlled) ask(false, { reason: "content-hidden" });
      else tell(false, { reason: "content-hidden" });
      return;
    }
    shown = content;
    hadContent = true;
    const removeLayer = addLayer(layer(trigger, content));
    const stopPosition = position.start(trigger, content);
    const stopHidden = watchHidden(content);
    stopWatching = () => {
      removeLayer();
      stopPosition();
      stopHidden();
    };
    typeahead?.reset();
    hadFocus = hasFocus(content);
    notify();
    if (interrupted) {
      const { focus } = interrupted;
      interrupted = undefined;
      const isFree = isFocusLost() || document.activeElement === trigger;
      if (focus && isFree) focusItems(content.contains(focus) ? (focus as HTMLElement) : "first");
    } else {
      focusItems(focusNext);
    }
    focusNext = "first";
    for (const child of children) child.sync();
  }

  function hide(reason: CloseReason) {
    if (!shown) return;
    const [closing, returnsFocus] = [shown, reason !== "focus-out" && ownsFocus()];
    shown = undefined;
    clearTimeout(chosen?.timer);
    chosen = undefined;
    stopWatching?.();
    hadFocus = false;
    isLeaving = true;
    if (isShownNow(closing)) closing.hidePopover();
    isLeaving = false;
    // From here a focus listener may open the popup again.
    if (returnsFocus) trigger?.focus({ preventScroll: !MAY_SCROLL.has(reason) });
    notify();
  }

  /**
   * One part went away. React also does this for a moment, or for as long as an <Activity>
   * is hidden, and then with both of them. That does not close it.
   */
  function interrupt() {
    if (!settings.open) return;
    for (const child of children) child.interrupt();
    if (shown) {
      interrupted = { focus: ownsFocus() ? document.activeElement : null };
      hide("unmount");
    }
    settleSoon();
  }

  function settleSoon() {
    queueMicrotask(() => {
      if (interrupted && !shown && Boolean(trigger) !== Boolean(content)) close("unmount");
    });
  }

  function focusItems(to: typeof focusNext) {
    if (to instanceof HTMLElement) return to.focus({ preventScroll: true });
    if (to === "keep") return;
    items.focus(to ?? "first");
    // Without any item, focus still has to be in the menu.
    if (shown && !hasFocus(shown)) shown.focus();
  }

  function keepFocus(item: HTMLElement) {
    if (!hasFocus(item)) return;
    const index = items.elements().indexOf(item);
    queueMicrotask(() => {
      // Its options have changed, or the menu has gone as well.
      if (!shown || !hadFocus || !isFocusLost()) return;
      const left = items.elements();
      (left[index] ?? left.at(-1) ?? shown).focus();
    });
  }

  /** Focus that is already elsewhere, such as in a text field, stays there. */
  function ownsFocus(): boolean {
    const active = document.activeElement;
    if (isFocusLost()) return hadFocus;
    if (shown && hasFocus(shown)) return true;
    if (!shown || !trigger || !active || trigger.contains(active)) return false;
    return isWithin({ trigger, content: shown }, active);
  }

  function leave(next: Node) {
    if (!shown || !trigger || isWithin({ trigger, content: shown }, next)) return;
    close("focus-out");
    parent?.leave(next);
  }

  function leaveWith(event: FocusEvent) {
    if (event.relatedTarget instanceof Node) leave(event.relatedTarget);
  }

  const layer = (trigger: HTMLElement, content: HTMLElement) => ({
    trigger,
    content,
    dismiss: (reason: CloseReason) => (reason === "tab" ? family.root : family).close(reason),
    enter(to: "first" | "last") {
      if (!returnToChosen()) items.focus(to);
    },
    noteFocus() {
      hadFocus = hasFocus(content);
      // It has arrived. If the menu is still open, the next one to close it is someone else.
      if (hideReason === "focus-out") hideReason = "program";
    },
  });

  /**
   * Moving an element in the document, as React does to reorder a list, hides its
   * popover without any event. Its size dropping to zero is the only sign.
   */
  function watchHidden(content: HTMLElement) {
    const observer = new ResizeObserver(() => {
      if (shown !== content || isShownNow(content)) return;
      if (!settings.controlled) return close("content-hidden");
      // It is still open for the product.
      focusNext = ownsFocus() ? "first" : "keep";
      hide("content-hidden");
      sync();
    });
    observer.observe(content, { box: "border-box" });
    return () => observer.disconnect();
  }

  function mountTrigger(element: HTMLElement) {
    const listening = new AbortController();
    const { signal } = listening;
    let pointerType = "";
    let hovering: ReturnType<typeof setTimeout> | undefined;
    let wasPassing = false;
    trigger = element;

    element.addEventListener("pointerdown", (event) => (pointerType = event.pointerType), {
      signal,
    });
    // Keeps focus in a text field next to the trigger, and its keyboard open.
    element.addEventListener("mousedown", (event) => event.preventDefault(), { signal });
    element.addEventListener(
      "click",
      () => {
        const by = pointerType;
        pointerType = "";
        if (settings.open) {
          // The mouse has opened a submenu already by being there.
          if (!parent || by !== "mouse") close("trigger");
        } else if (!isOff(element)) {
          const isTouch = by === "touch" || by === "pen";
          const staysInField = isTouch && isTextField(document.activeElement);
          open("trigger", { focus: staysInField || (parent && by === "mouse") ? "keep" : "first" });
        }
      },
      { signal },
    );
    element.addEventListener(
      "keydown",
      (event) => {
        // Left over from a press that ended elsewhere.
        pointerType = "";
        handleTriggerKey(event, element);
      },
      { signal },
    );
    // Firefox clicks a button on the release of Space, even if the press was
    // handled or happened on a menu item.
    element.addEventListener(
      "keyup",
      (event) => {
        if (event.key === " ") event.preventDefault();
      },
      { signal },
    );
    if (parent) {
      const stopHovering = () => {
        clearTimeout(hovering);
        hovering = undefined;
      };
      element.addEventListener(
        "pointermove",
        (event) => {
          if (!isMouseMove(event)) return;
          pointed = { x: event.clientX, y: event.clientY };
          if (settings.open || isOff(element)) return;
          const isPassing = isPassingOver(parent, element, pointed);
          // On its way to another submenu it has to stop here first.
          if (isPassing || wasPassing) stopHovering();
          wasPassing = isPassing;
          hovering ??= setTimeout(
            () => {
              hovering = undefined;
              if (parent.isShown() && !isOff(element)) open("hover", { focus: "keep" });
            },
            isPassing ? REST_DELAY : HOVER_DELAY,
          );
        },
        { signal },
      );
      element.addEventListener("pointerleave", stopHovering, { signal });
      // The mouse opens it without moving focus into it.
      element.addEventListener("focusout", leaveWith, { signal });
      signal.addEventListener("abort", stopHovering);
    }
    check.later();
    sync();

    return () => {
      trigger = undefined;
      listening.abort();
      if (!content) check.stop();
      interrupt();
    };
  }

  function handleTriggerKey(event: KeyboardEvent, element: HTMLElement) {
    const { key } = event;
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    if (parent) {
      // Space can be part of a longer name that is being typed.
      if (key === " " && parent.typeahead?.isSearching()) return;
      const [into, back] = arrowKeys(element);
      if (key === into || (key === back && shown)) {
        event.preventDefault();
        event.stopPropagation();
        if (key === back) close("arrow-key");
        else if (shown) items.focus("first");
        else if (!isOff(element)) open("arrow-key");
        return;
      }
    }
    const isPress = key === "Enter" || key === " ";
    if (!isPress && (parent || (key !== "ArrowDown" && key !== "ArrowUp"))) return;
    if (isOff(element) && !settings.open) return;
    event.preventDefault();
    // A key still held down after choosing an item must not reopen the menu.
    if (event.repeat) return;
    // A real click, so the caller's own click handlers run as with a mouse.
    if (isPress) element.click();
    else open("arrow-key", { focus: key === "ArrowUp" ? "last" : "first" });
  }

  /** The keys that lead into a submenu, and out of it. */
  const arrowKeys = (element: HTMLElement) =>
    isRightToLeft(element) ? ["ArrowLeft", "ArrowRight"] : ["ArrowRight", "ArrowLeft"];

  function mountContent(element: HTMLElement) {
    const listening = new AbortController();
    const { signal } = listening;
    const unmountItems = items.mountContainer(element);
    /** The key that is choosing an item right now. */
    let pressed = "";
    let resting: ReturnType<typeof setTimeout> | undefined;
    content = element;
    contentSince = Date.now();
    contents.add(element);

    /** Listens to what happens in here, but not in a submenu inside of it. */
    function on<Type extends keyof HTMLElementEventMap>(
      type: Type,
      listener: (event: HTMLElementEventMap[Type], item: HTMLElement | undefined) => void,
      capture = false,
    ) {
      const own = (event: HTMLElementEventMap[Type]) => {
        if (contentOf(event) === element) listener(event, items.itemOf(event));
      };
      element.addEventListener(type, own, { signal, capture });
    }

    // Pressing an item does not focus it, so a tap leaves a text field focused.
    on("mousedown", (event) => {
      if (event.button === 0) event.preventDefault();
    });
    on("keydown", (event, item) => {
      const { key } = event;
      if (event.defaultPrevented || typeahead?.handleKey(event)) return;
      if (parent && key === arrowKeys(element)[1]) {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        event.preventDefault();
        return close("arrow-key");
      }
      if (key !== "Enter" && key !== " ") return;
      const isChoice = item !== undefined && choices.has(item) && !isOff(item);
      if (event.repeat || !isChoice) return event.preventDefault();
      ignoreUntilReleased(key);
      // The browser follows a link by itself, also into a new tab.
      if (key === "Enter" && item.matches("a[href]")) return;
      event.preventDefault();
      pressed = key;
      item.click();
      pressed = "";
    });
    for (const type of ["click", "auxclick"] as const) {
      const stopIfOff = (event: MouseEvent, item: HTMLElement | undefined) => {
        if (!item || !isOff(item)) return;
        event.preventDefault();
        event.stopPropagation();
      };
      on(type, stopIfOff, true);
    }
    // Runs before the item's own click handlers, so an action that moves focus is not
    // undone by focus returning to the trigger.
    on(
      "click",
      (_event, item) => {
        const choice = item && choices.get(item);
        if (!choice || isOff(item)) return;
        const { type, closeOnSelect = !type || pressed === "Enter" } = choice;
        if (closeOnSelect) family.root.close("select");
      },
      true,
    );
    const stopResting = () => clearTimeout(resting);
    // It has arrived in a submenu, whose content can lie inside of this one.
    element.addEventListener("pointermove", (it) => isMouseMove(it) && stopResting(), { signal });
    element.addEventListener("pointerleave", stopResting, { signal });
    on("pointermove", (event, item) => {
      if (!item || !isMouseMove(event)) return;
      const point = () => {
        if (!shown || document.activeElement === item || isTextField(document.activeElement))
          return;
        item.focus({ preventScroll: true });
      };
      const at = { x: event.clientX, y: event.clientY };
      if (isPassingOver(family, item, at)) resting = setTimeout(point, REST_DELAY);
      else point();
    });
    element.addEventListener("focusout", leaveWith, { signal });
    check.later();
    sync();

    return () => {
      content = undefined;
      contents.delete(element);
      stopResting();
      listening.abort();
      unmountItems();
      if (!trigger) check.stop();
      interrupt();
    };
  }

  const itemPart: MenuParts["item"] = {
    attributes(item) {
      const { type, checked, closeOnSelect: _, ...rest } = item ?? {};
      return {
        ...items.item.attributes(rest),
        role: `${items.itemRole}${type ?? ""}`,
        "aria-checked": type && Boolean(checked),
        "data-selected": type && checked ? "" : undefined,
        "data-disabled": rest.disabled ? "" : undefined,
      };
    },
    mount(element, item) {
      const { value, disabled } = item ?? {};
      const unmount = items.item.mount(element, {
        ...(value !== undefined && { value }),
        disabled,
      });
      choices.set(element, item ?? {});
      // It came late: focus is still waiting for an item, or lost with one that is gone.
      queueMicrotask(() => {
        if (!shown || !choices.has(element)) return;
        if (document.activeElement === shown || (hadFocus && isFocusLost())) items.focus("first");
      });
      return () => {
        family.keepFocus(element);
        choices.delete(element);
        unmount();
      };
    },
  };

  const openMark = () => (shown ? "" : undefined);
  const triggerAttributes = (): Pick<PartAttributes, TriggerAttribute> => ({
    id: ids.trigger,
    "aria-haspopup": role,
    "aria-expanded": shown !== undefined,
    "aria-controls": ids.content,
    "data-open": openMark(),
  });

  const contentPart: MenuParts["content"] = {
    attributes: (it) => ({
      id: ids.content,
      role,
      popover: "manual",
      tabindex: -1,
      ...(!it?.named &&
        ("label" in name ? { "aria-label": name.label } : { "aria-labelledby": ids.trigger })),
      "data-open": openMark(),
    }),
    mount: mountContent,
  };

  const triggerPart: MenuParts["trigger"] = {
    attributes: () => ({ type: "button", ...triggerAttributes() }),
    mount: mountTrigger,
  };

  const subTriggerPart = (around: Family): SubmenuParts["trigger"] => ({
    attributes: (item) => ({
      ...around.items.item.attributes(item),
      "data-disabled": item?.disabled ? "" : undefined,
      ...triggerAttributes(),
    }),
    mount(element, item) {
      around.children.add(family);
      const unmountItem = around.items.item.mount(element, item);
      const unmountTrigger = mountTrigger(element);
      return () => {
        around.keepFocus(element);
        unmountTrigger();
        unmountItem();
        around.children.delete(family);
      };
    },
  });

  const popup = {
    isOpen: () => settings.open && !interrupted,
    open,
    close,
    update,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    parts: {
      trigger: parent ? subTriggerPart(parent) : triggerPart,
      content: contentPart,
      item: itemPart,
    },
  } as Popup<MenuParts> | Popup<SubmenuParts>;

  const family: Family = {
    items,
    typeahead,
    children,
    get root() {
      return parent?.root ?? family;
    },
    isShown: () => shown !== undefined,
    close,
    keepFocus,
    sync,
    interrupt,
    leave,
    isTrigger: (element) => element === trigger,
    isApproached: (point) =>
      pointed !== undefined &&
      shown !== undefined &&
      isOnTheWay(point, pointed, shown.getBoundingClientRect()),
  };
  families.set(popup, family);
  return popup;
}
