import { createCheck, PATIENCE } from "./create-check.ts";
import { createPosition, type PositionOptions } from "./create-position.ts";
import type { RovingAttribute, RovingFocus } from "./create-roving-focus.ts";
import type { Typeahead } from "./create-typeahead.ts";
import { drawnParent, findHidden, whenDrawn } from "./drawn.ts";
import {
  focusedIn,
  hasFocus,
  hasName,
  isFocusLost,
  isOff,
  isRightToLeft,
  isTextField,
} from "./elements.ts";
import { addLayer, isWithin, type Layer, layerAround, layersInside, topLayer } from "./layers.ts";
import { closeModal, coverPage, isModal, showModal } from "./modal.ts";
import type { Optional, Part, PartAttributes } from "./part.ts";
import { HOVER_DELAY, isMouseMove, isOnTheWay, type Point, REST_DELAY } from "./pointing.ts";
import { findReachable, focusedElement, tryFocus } from "./reachable.ts";
import { createWayBack, type WayBack } from "./way-back.ts";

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
  /** A `close` part of a dialog was pressed. */
  | "close-button"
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

/** What can change while a dialog is there. */
export interface DialogSettings extends PopupSettings {
  /**
   * What gets focus when it opens. Without it that is the first thing in the dialog that
   * can have focus and does more than close it, if it can be seen without scrolling. In an
   * `alertdialog` it is the first `close` part. And if there is none, the dialog itself.
   */
  initialFocus?: (() => HTMLElement | null | undefined) | undefined;
  /**
   * What gets focus when it closes. Without it that is what had focus before it opened. If
   * that is gone, such as the menu of a row that was deleted, it is the same button of the
   * next row, or whatever is closest.
   */
  returnFocus?: (() => HTMLElement | null | undefined) | undefined;
}

/**
 * A dialog in front of a page that can do nothing until it closes. `alertdialog` is for a
 * question that has to be answered, such as whether to delete something: a press outside does
 * not close it, and it needs a description.
 */
export interface DialogPopupOptions extends DialogSettings {
  role: "dialog" | "alertdialog";
  /** Covers the page, keeps focus inside, and stops the page from scrolling. */
  modal: true;
  /** Links the parts. Must be the same on server and client. */
  ids: { trigger: string; content: string; title: string; description: string };
  name: { from: "title" } | { label: string };
}

/** Every role has a type of its own, because each needs other connections. */
export type PopupOptions = MenuPopupOptions | SubmenuPopupOptions | DialogPopupOptions;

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

export type DialogParts = {
  /** Has to be a `<button>`. A dialog can also do without, if the product opens it. */
  trigger: MenuParts["trigger"];
  /**
   * Has to be a `<dialog>`. With `named` it leaves out the name, because the element has an
   * `aria-label` or an `aria-labelledby` of its own.
   */
  content: Part<
    Optional<{ named?: boolean | undefined }>,
    "id" | "role" | "tabindex" | "aria-describedby" | "data-open"
  >;
  title: Part<void, "id">;
  /** What screen readers say after the title. */
  description: Part<void, "id">;
  /** Has to be a `<button>`. Closes the dialog once its click is over. */
  close: Part<void, "type">;
};

export interface OpenOptions {
  /**
   * Which item of a menu gets focus. `keep` leaves it where it is.
   * @default "first"
   */
  focus?: "first" | "last" | "keep";
}

export interface Popup<Parts = MenuParts, Settings extends PopupSettings = PopupSettings> {
  parts: Parts;
  /** From opening to closing, also while the content is not on the page yet. */
  isOpen(): boolean;
  /** Runs after every open and close. Returns a function that unsubscribes. */
  subscribe(listener: () => void): () => void;
  open(reason?: OpenReason, options?: OpenOptions): void;
  close(reason?: CloseReason): void;
  /** Changes what is given and leaves the rest. Does not run `onOpenChange`. */
  update(changes: Settings): void;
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

/** How something gets on top of the page. */
interface Surface {
  isShown(content: HTMLElement): boolean;
  show(content: HTMLElement): void;
  hide(content: HTMLElement): void;
}

const POPOVER: Surface = {
  isShown: (content) => content.matches(":popover-open"),
  show: (content) => content.showPopover(),
  hide: (content) => content.hidePopover(),
};
const MODAL: Surface = { isShown: isModal, show: showModal, hide: closeModal };

/** How long a chosen item waits for the product to close the menu, in ms, before focus returns. */
const ANSWER_DELAY = 500;

const NAMELESS_TRIGGER =
  "its trigger has no name for screen readers. Give it a text, or an `aria-label` if there is only an icon in it.";

/** Keys that press something, or close it. */
const PRESSES = new Set(["Enter", " ", "Escape"]);
let ignoring: AbortController | undefined;

/**
 * A key that is still down after it has moved focus, by choosing an item or by opening or
 * closing a dialog, must not press what has focus now, nor write into it. Firefox even clicks
 * a button when Space is let go. Without a key that is down, it ends with the next one.
 */
function ignoreHeldKey() {
  ignoring?.abort();
  const listening = new AbortController();
  ignoring = listening;
  const always = { capture: true, signal: listening.signal };
  const stop = () => listening.abort();
  document.addEventListener(
    "keydown",
    (event) => {
      if (!event.repeat) return stop();
      if (!PRESSES.has(event.key)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    always,
  );
  document.addEventListener(
    "keyup",
    (event) => {
      if (!PRESSES.has(event.key)) return;
      event.preventDefault();
      stop();
    },
    always,
  );
  // Without `capture`, or every element that loses focus would end it.
  window.addEventListener("blur", stop, { signal: listening.signal });
}

let ignoringClick: AbortController | undefined;

/** The second half of a double click would press what a dialog has just covered, or left behind. */
function ignoreHeldPress() {
  ignoreHeldKey();
  ignoringClick?.abort();
  const listening = new AbortController();
  ignoringClick = listening;
  document.addEventListener(
    "click",
    (event) => {
      listening.abort();
      if (event.detail < 2) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    { capture: true, signal: listening.signal },
  );
}

/**
 * Opens and closes something that lies on top of the page, moves focus there and back, and
 * says so to assistive technology.
 */
export function createPopup(options: MenuPopupOptions): Popup<MenuParts>;
export function createPopup(options: SubmenuPopupOptions): Popup<SubmenuParts>;
export function createPopup(options: DialogPopupOptions): Popup<DialogParts, DialogSettings>;
export function createPopup(
  options: PopupOptions,
): Popup<MenuParts> | Popup<SubmenuParts> | Popup<DialogParts, DialogSettings>;
export function createPopup(
  options: PopupOptions,
): Popup<MenuParts> | Popup<SubmenuParts> | Popup<DialogParts, DialogSettings> {
  const { role, ids } = options;
  const [menu, dialog] =
    options.role === "menu" ? [options, undefined] : ([undefined, options] as const);
  const surface = dialog ? MODAL : POPOVER;
  const parent = menu?.parent && families.get(menu.parent);
  if (menu?.parent && !parent) {
    throw new Error("createPopup: `parent` has to be what createPopup() returned, not a copy.");
  }
  const settings: DialogSettings & { open: boolean } = {
    open: options.open ?? false,
    controlled: options.controlled,
    onOpenChange: options.onOpenChange,
    initialFocus: dialog?.initialFocus,
    returnFocus: dialog?.returnFocus,
  };
  const listeners = new Set<() => void>();
  const children = new Set<Family>();
  /** What can be chosen here. The trigger of a submenu cannot. */
  const choices = new Map<HTMLElement, Exclude<MenuItemOptions, void>>();
  /** The parts of a dialog that are on the page. */
  const closers = new Set<HTMLElement>();
  let title: HTMLElement | undefined;
  let description: HTMLElement | undefined;
  let trigger: HTMLElement | undefined;
  let content: HTMLElement | undefined;
  /** The content while it is on the screen. */
  let shown: HTMLElement | undefined;
  let stopWatching: (() => void) | undefined;
  /** Set while it is open inside of something that is not on the screen, such as a dialog. */
  let stopWaiting: (() => void) | undefined;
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
  /** What had focus before a dialog opened, and the way back there. */
  let opener: HTMLElement | undefined;
  let wayBack: WayBack | undefined;
  /** What had focus last in a dialog. */
  let focusedLast: HTMLElement | undefined;

  const position = createPosition({
    ...(parent && { side: "inline-end" }),
    ...menu?.position,
    onAnchorHidden: () => close("anchor-hidden"),
  });

  const check = createCheck(
    `createPopup, "${role}"`,
    dialog ? findDialogProblems : findProblems,
    () => trigger ?? content,
  );

  function findProblems(): string[] {
    if (process.env.NODE_ENV === "production") return [];
    const problems: string[] = [];
    if (trigger && !hasName(trigger)) {
      problems.push(NAMELESS_TRIGGER);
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
    if (content && (trigger || dialog)) show(content);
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

  function update({ open = settings.open, ...changes }: DialogSettings) {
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
    stopWaiting?.();
    if (shown) hide(reason);
    else notify();
    opener = undefined;
  }

  function sync() {
    if (!settings.open) return;
    hadContent ||= content !== undefined;
    if (shown || !(trigger || dialog) || !content?.isConnected) return;
    if (parent && !parent.isShown()) return;
    show(content);
  }

  /**
   * What an <Activity> brings back may have been closed in the meantime, and the product says so
   * only after the parts are there.
   */
  function syncAfterMount() {
    if (dialog && interrupted) queueMicrotask(sync);
    else sync();
  }

  /** Then it would be open without anyone seeing it, and a modal would even block the page. */
  function isHiddenAround(content: HTMLElement): boolean {
    stopWaiting?.();
    stopWaiting = undefined;
    const around = drawnParent(content);
    const isHidden = dialog ? findHidden(around) : around?.closest("dialog:not([open])");
    if (!around || !isHidden) return false;
    stopWaiting = whenDrawn(around, sync);
    return true;
  }

  function show(content: HTMLElement) {
    if (parent && !parent.isShown()) return notify();
    if (isHiddenAround(content)) {
      check.later(PATIENCE);
      return notify();
    }
    if (dialog) {
      const active = focusedElement();
      // Closed a moment ago, some browsers still say that focus is in here.
      if (!content.contains(active ?? null)) opener ??= active;
    }
    try {
      if (!surface.isShown(content)) surface.show(content);
    } catch (error) {
      settings.open = false;
      throw error;
    }
    // A `beforetoggle` listener ran in between. It can cancel, or call close().
    if (!settings.open || !surface.isShown(content)) {
      surface.hide(content);
      if (!settings.open) return;
      settings.open = false;
      if (settings.controlled) ask(false, { reason: "content-hidden" });
      else tell(false, { reason: "content-hidden" });
      return;
    }
    shown = content;
    hadContent = true;
    const around = layerAround(opener);
    const removeLayer = addLayer(layer(content));
    const stopSurface =
      trigger && menu ? position.start(trigger, content) : coverPage(content, hideWithPage);
    const stopHidden = watchHidden(content);
    stopWatching = () => {
      removeLayer();
      stopSurface();
      stopHidden();
    };
    if (dialog) {
      ignoreHeldPress();
      // Safari forgets this if it has not found out yet how far it was scrolled.
      if (!interrupted && content.scrollTop > 0) content.scrollTop = 0;
      wayBack?.stop();
      wayBack = createWayBack(
        opener,
        () => settings.returnFocus?.(),
        () => trigger,
        around,
      );
      check.later();
    }
    menu?.typeahead?.reset();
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
    if (dialog) {
      for (const it of layersInside(closing)) {
        if (reason !== "unmount") it.dismiss("content-hidden");
        it.suspend();
      }
    }
    shown = undefined;
    clearTimeout(chosen?.timer);
    chosen = undefined;
    stopWatching?.();
    hadFocus = false;
    isLeaving = true;
    if (dialog || surface.isShown(closing)) surface.hide(closing);
    isLeaving = false;
    if (dialog) ignoreHeldPress();
    // From here a focus listener may open the popup again.
    if (!returnsFocus) wayBack?.stop();
    else if (wayBack) wayBack.go();
    else trigger?.focus({ preventScroll: !MAY_SCROLL.has(reason) });
    notify();
  }

  /** Off the screen, but open: it comes back as soon as everything is there again. */
  function suspend() {
    if (!shown) return;
    interrupted = { focus: ownsFocus() ? document.activeElement : null };
    hide("unmount");
  }

  /**
   * One part went away. React also does this for a moment, or for as long as an <Activity>
   * is hidden, and then with both of them. That does not close it.
   */
  function interrupt() {
    if (!settings.open) return;
    for (const child of children) child.interrupt();
    suspend();
    settleSoon();
  }

  function settleSoon() {
    queueMicrotask(() => {
      if (interrupted && !shown && Boolean(trigger) !== Boolean(content)) close("unmount");
    });
  }

  function focusItems(to: typeof focusNext) {
    if (to instanceof HTMLElement) to.focus({ preventScroll: true });
    if (dialog && shown) return focusDialog(shown);
    if (to instanceof HTMLElement || to === "keep") return;
    menu?.items.focus(to ?? "first");
    // Without any item, focus still has to be in the menu.
    if (shown && !hasFocus(shown)) shown.focus();
  }

  /** Unless something in it has focus already. */
  function focusDialog(content: HTMLElement) {
    if (hasFocus(content)) return;
    const wanted = settings.initialFocus?.();
    if (wanted && content.contains(wanted)) tryFocus(wanted);
    if (hasFocus(content)) return;
    const isAlert = role === "alertdialog";
    const found = findReachable(content, "first", (it) => closers.has(it) === isAlert);
    const { bottom } = content.getBoundingClientRect();
    // Further down, it would take the title out of sight before anyone has read it.
    const isInSight = found && found.getBoundingClientRect().bottom <= bottom;
    // The button to leave with counts more: what is next to it can delete something.
    (found && (isAlert || isInSight) ? found : content).focus({ preventScroll: true });
  }

  function keepFocus(item: HTMLElement) {
    if (!menu || !hasFocus(item)) return;
    const { items } = menu;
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
    if (isFocusLost()) return hadFocus || dialog !== undefined;
    if (shown && hasFocus(shown)) return true;
    if (!shown || !active || trigger?.contains(active)) return false;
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

  const layer = (content: HTMLElement): Layer => ({
    trigger: menu ? trigger : opener,
    content,
    isModal: dialog !== undefined,
    dismiss(reason) {
      if (reason === "outside-press" && role === "alertdialog") return;
      if (reason === "tab" && parent) parent.root.close(reason);
      else close(reason);
    },
    suspend() {
      suspend();
      // By then what it lies in is gone.
      queueMicrotask(sync);
    },
    enter(to) {
      if (!returnToChosen()) menu?.items.focus(to);
    },
    goBack: () => (wayBack ? wayBack.go() : trigger !== undefined && tryFocus(trigger)),
    noteFocus() {
      hadFocus = hasFocus(content);
      if (hadFocus) focusedLast = focusedIn(content) ?? undefined;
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
      if (shown !== content || surface.isShown(content)) return;
      if (dialog) {
        // Moved in the document, or closed. The `close` event is about the second.
        if ((content as HTMLDialogElement).open) showAgain();
        return;
      }
      if (!settings.controlled) return close("content-hidden");
      // It is still open for the product.
      focusNext = ownsFocus() ? "first" : "keep";
      hide("content-hidden");
      sync();
    });
    observer.observe(content, { box: "border-box" });
    return () => observer.disconnect();
  }

  /** If the product keeps it open, it comes back with what is around it. */
  function hideWithPage() {
    close("content-hidden");
    suspend();
    sync();
  }

  function showAgain() {
    const focus = focusedLast ?? null;
    suspend();
    if (interrupted) interrupted.focus = focus;
    sync();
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
          // Safari leaves focus where it was, and this is where it has to come back to.
          if (dialog) element.focus({ preventScroll: true });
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
    syncAfterMount();

    return () => {
      trigger = undefined;
      listening.abort();
      if (!content) check.stop();
      // A dialog stays without it.
      if (menu) interrupt();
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
        else if (shown) menu?.items.focus("first");
        else if (!isOff(element)) open("arrow-key");
        return;
      }
    }
    const isPress = key === "Enter" || key === " ";
    const isArrow = menu && !parent && (key === "ArrowDown" || key === "ArrowUp");
    if (!isPress && !isArrow) return;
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

  const openMark = () => (shown ? "" : undefined);
  const triggerAttributes = (): Pick<PartAttributes, TriggerAttribute> => ({
    id: ids.trigger,
    "aria-haspopup": menu ? "menu" : "dialog",
    "aria-expanded": shown !== undefined,
    "aria-controls": ids.content,
    "data-open": openMark(),
  });

  const triggerPart: MenuParts["trigger"] = {
    attributes: () => ({ type: "button", ...triggerAttributes() }),
    mount: mountTrigger,
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };
  const controls = { isOpen: () => settings.open && !interrupted, open, close, update, subscribe };

  function mountDialog(element: HTMLElement) {
    const listening = new AbortController();
    const { signal } = listening;
    /** The browser closes it now, and the product has been asked already. */
    let isTold = false;
    content = element;

    // The back gesture of Android, and Escape where nobody has heard the key.
    element.addEventListener(
      "cancel",
      (event) => {
        // A field for files has one of its own.
        if (event.target !== element) return;
        event.preventDefault();
        isTold = !event.cancelable;
        topLayer()?.dismiss("escape");
      },
      { signal },
    );
    // From a <form method="dialog">, or whoever else calls close().
    element.addEventListener(
      "close",
      (event) => {
        const wasTold = isTold;
        isTold = false;
        if (event.target !== element || shown !== element || surface.isShown(element)) return;
        if (!wasTold) close("content-hidden");
        // The product can keep it open. It gets a moment to say so.
        setTimeout(() => {
          if (shown === element && !surface.isShown(element)) showAgain();
        });
      },
      { signal },
    );
    syncAfterMount();

    return () => {
      content = undefined;
      listening.abort();
      stopWaiting?.();
      check.stop();
      interrupt();
    };
  }

  function findDialogProblems(): string[] {
    if (process.env.NODE_ENV === "production") return [];
    const problems: string[] = [];
    if (trigger && !hasName(trigger)) problems.push(NAMELESS_TRIGGER);
    if (settings.open && !shown && content && stopWaiting) {
      problems.push(
        "it is open, but nobody can see it, because it lies in something that is hidden. Move it out of there, such as out of a menu that closes.",
      );
    }
    if (!shown) return problems;
    const isNamed = ["aria-label", "aria-labelledby"].some((it) => {
      const value = shown?.getAttribute(it)?.trim();
      return value && value !== dialog?.ids.title;
    });
    if (!isNamed && !(title && hasName(title))) {
      problems.push(
        "it has no name for screen readers. Put its `title` part in it, or give its content an `aria-label`.",
      );
    }
    if (role === "alertdialog") {
      if (!description || !hasName(description)) {
        problems.push(
          "it has no description, so screen readers do not say what is about to happen. Put its `description` part in it.",
        );
      }
      if (closers.size === 0 && !settings.initialFocus) {
        problems.push(
          "it has no button that only closes it, so nobody knows where to go to change nothing. Make one its `close` part, or say what `initialFocus` is.",
        );
      }
    }
    return problems;
  }

  if (dialog) {
    const { name } = dialog;
    const parts: DialogParts = {
      trigger: triggerPart,
      content: {
        attributes: (it) => ({
          id: ids.content,
          role,
          tabindex: -1,
          ...(!it?.named &&
            ("label" in name
              ? { "aria-label": name.label }
              : { "aria-labelledby": dialog.ids.title })),
          "aria-describedby": description && dialog.ids.description,
          "data-open": openMark(),
        }),
        mount: mountDialog,
      },
      title: {
        attributes: () => ({ id: dialog.ids.title }),
        mount(element) {
          title = element;
          return () => {
            title = undefined;
          };
        },
      },
      description: {
        attributes: () => ({ id: dialog.ids.description }),
        mount(element) {
          description = element;
          notify();
          return () => {
            description = undefined;
            notify();
          };
        },
      },
      close: {
        attributes: () => ({ type: "button" }),
        mount(element) {
          const onClick = () => {
            if (isOff(element)) return;
            runAfterClick(() => {
              if (content) close("close-button");
            });
          };
          closers.add(element);
          element.addEventListener("click", onClick);
          return () => {
            closers.delete(element);
            element.removeEventListener("click", onClick);
          };
        },
      },
    };
    return { ...controls, parts };
  }

  const { items, typeahead, name } = menu;

  const mountContent = (element: HTMLElement) => {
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
      ignoreHeldKey();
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
  };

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
    ...controls,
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
