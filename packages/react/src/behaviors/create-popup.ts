import { createPosition, type PositionOptions } from "./create-position.ts";
import type { RovingFocus } from "./create-roving-focus.ts";
import type { Part } from "./part.ts";

export type CloseReason =
  | "trigger"
  | "select"
  | "escape"
  | "tab"
  | "outside-press"
  | "focus-out"
  | "anchor-hidden"
  | "content-hidden"
  | "unmount";

/**
 * Every connection a menu needs. Each one is required, so leaving one out is a
 * type error. Other roles will need other connections and get their own type.
 */
export interface PopupOptions {
  role: "menu";
  /** Links the trigger and the content. Must be the same on server and client. */
  ids: { trigger: string; content: string };
  /** Accessible name of the content. */
  name: { from: "trigger" } | { label: string };
  /** The items, how arrow keys move between them, and where focus goes on open. */
  items: RovingFocus<"menuitem">;
  position?: Omit<PositionOptions, "onAnchorHidden">;
}

export interface Popup {
  parts: {
    trigger: Part<
      void,
      "id" | "type" | "aria-haspopup" | "aria-expanded" | "aria-controls" | "data-open"
    >;
    content: Part<void, "id" | "role" | "popover" | "aria-labelledby" | "aria-label" | "data-open">;
    item: RovingFocus<"menuitem">["item"];
  };
  isOpen(): boolean;
  /** Runs after every open and close. Returns a function that unsubscribes. */
  subscribe(listener: () => void): () => void;
  open(focus?: "first" | "last" | "keep"): void;
  close(reason: CloseReason): void;
}

/**
 * After these the user is done pressing, so the page may scroll to show the trigger
 * that gets focus back. Any other close can happen while they scroll or aim at
 * something: an outside press closes before its click, and scrolling in between
 * makes the click land on whatever moved under the finger.
 */
const MAY_SCROLL = new Set<CloseReason>(["trigger", "select", "escape", "tab"]);

/** A finger that moves further than this is scrolling, not pressing. */
const PRESS_SLOP = 10;

/** Input types that do not bring up a keyboard. */
const NOT_TYPED = new Set([
  "button",
  "checkbox",
  "color",
  "file",
  "image",
  "radio",
  "range",
  "reset",
  "submit",
]);

/** True when moving focus away would close the on-screen keyboard. */
function isTextField(element: Element | null): boolean {
  if (element instanceof HTMLInputElement) return !NOT_TYPED.has(element.type);
  return (
    element instanceof HTMLTextAreaElement ||
    (element instanceof HTMLElement && element.isContentEditable)
  );
}

const isShown = (content: HTMLElement) => content.matches(":popover-open");

export function createPopup(options: PopupOptions): Popup {
  const { ids, items, name } = options;
  const listeners = new Set<() => void>();
  /** The content while the popup is open. */
  let opened: HTMLElement | undefined;
  /** While the content is being hidden or unmounted, it cannot be shown. */
  let isLeaving = false;
  /** Whether focus was last seen in the content. Tells a removed item from a blur elsewhere. */
  let hadFocus = false;
  let trigger: HTMLElement | undefined;
  let content: HTMLElement | undefined;
  let stopWatching: (() => void) | undefined;

  const position = createPosition({
    ...options.position,
    onAnchorHidden: () => close("anchor-hidden"),
  });

  const notify = () => {
    for (const listener of listeners) listener();
  };

  function open(focus: "first" | "last" | "keep" = "first") {
    if (opened || isLeaving) return;
    if (!trigger || !content) {
      throw new Error("A popup needs both its trigger and its content on the page.");
    }
    opened = content;
    try {
      content.showPopover();
    } catch (error) {
      opened = undefined;
      throw error;
    }
    // A `beforetoggle` listener ran in between. It can cancel, or call close().
    if (opened !== content || !isShown(content)) {
      opened = undefined;
      content.hidePopover();
      return;
    }
    const stopPosition = position.start(trigger, content);
    const stopDismiss = watchDismiss(trigger, content);
    const stopHidden = watchHidden(content);
    stopWatching = () => {
      stopPosition();
      stopDismiss();
      stopHidden();
    };
    notify();
    if (focus !== "keep") items.focus(focus);
  }

  function close(reason: CloseReason) {
    if (!opened) return;
    const closing = opened;
    opened = undefined;
    stopWatching?.();
    const returnsFocus = reason !== "focus-out" && ownsFocus(closing);
    hadFocus = false;
    isLeaving = true;
    if (isShown(closing)) closing.hidePopover();
    // From here a focus listener may open the popup again, unless it is unmounting.
    isLeaving = reason === "unmount";
    if (returnsFocus) trigger?.focus({ preventScroll: !MAY_SCROLL.has(reason) });
    isLeaving = false;
    notify();
  }

  /** Focus that is already elsewhere, such as in a text field, stays there. */
  function ownsFocus(content: HTMLElement): boolean {
    const active = document.activeElement;
    // The browser drops focus to the body when it removes or hides the focused item.
    return content.contains(active) || (hadFocus && (!active || active === document.body));
  }

  /**
   * Moving an element in the document, as React does to reorder a list, hides its
   * popover without any event. Its size dropping to zero is the only sign.
   */
  function watchHidden(content: HTMLElement) {
    const observer = new ResizeObserver(() => {
      if (!isShown(content)) close("content-hidden");
    });
    observer.observe(content, { box: "border-box" });
    return () => observer.disconnect();
  }

  /**
   * Safari before iOS 18.3 ignores taps outside a `popover="auto"`
   * (https://bugs.webkit.org/show_bug.cgi?id=267688). The popover is "manual" and
   * the outside press is detected here, so every browser runs the same code.
   */
  function watchDismiss(trigger: HTMLElement, content: HTMLElement) {
    const listening = new AbortController();
    const always = { capture: true, signal: listening.signal };
    let press: { id: number; x: number; y: number } | undefined;

    const noteFocus = (target: EventTarget | null) => {
      hadFocus = target instanceof Node && content.contains(target);
    };
    noteFocus(document.activeElement);
    document.addEventListener("focusin", (event) => noteFocus(event.target), always);

    document.addEventListener(
      "pointerdown",
      (event) => {
        const path = event.composedPath();
        press = undefined;
        if (path.includes(content) || path.includes(trigger)) return;
        if (event.pointerType === "mouse") {
          close("outside-press");
        } else if (event.isPrimary) {
          press = { id: event.pointerId, x: event.clientX, y: event.clientY };
        }
      },
      always,
    );
    // A touch closes on release and only if it stayed in place. Closing on
    // contact would make it impossible to scroll the page with the menu open.
    document.addEventListener(
      "pointerup",
      (event) => {
        if (press?.id !== event.pointerId) return;
        const moved = Math.hypot(event.clientX - press.x, event.clientY - press.y);
        press = undefined;
        if (moved <= PRESS_SLOP) close("outside-press");
      },
      always,
    );
    // The browser took the touch over, usually to scroll.
    document.addEventListener("pointercancel", () => (press = undefined), always);

    document.addEventListener(
      "keydown",
      (event) => {
        if (event.isComposing) return;
        const inContent = content.contains(document.activeElement);
        if (event.key === "Escape") {
          event.preventDefault();
          close("escape");
        } else if (event.key === "Tab") {
          // Not prevented: the browser moves on from the trigger, which gets
          // focus back first.
          close("tab");
        } else if (!inContent && event.key === "ArrowDown") {
          event.preventDefault();
          items.focus("first");
        } else if (!inContent && event.key === "ArrowUp") {
          event.preventDefault();
          items.focus("last");
        }
      },
      always,
    );

    content.addEventListener(
      "focusout",
      (event) => {
        const next = event.relatedTarget;
        if (!(next instanceof Node)) return;
        if (!content.contains(next) && !trigger.contains(next)) close("focus-out");
      },
      { signal: listening.signal },
    );
    return () => listening.abort();
  }

  function mountTrigger(element: HTMLElement) {
    const listening = new AbortController();
    const { signal } = listening;
    let pointerType = "";
    trigger = element;

    element.addEventListener("pointerdown", (event) => (pointerType = event.pointerType), {
      signal,
    });
    // Keeps focus in a text field next to the trigger, and its keyboard open.
    element.addEventListener("mousedown", (event) => event.preventDefault(), { signal });
    element.addEventListener(
      "click",
      () => {
        const byTouch = pointerType === "touch" || pointerType === "pen";
        pointerType = "";
        if (opened) close("trigger");
        else open(byTouch && isTextField(document.activeElement) ? "keep" : "first");
      },
      { signal },
    );
    element.addEventListener(
      "keydown",
      (event) => {
        if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
        const press = event.key === "Enter" || event.key === " ";
        if (!press && event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        // A key still held down after choosing an item must not reopen the menu.
        if (event.repeat) return;
        // A real click, so the caller's own click handlers run as with a mouse.
        if (press) element.click();
        else open(event.key === "ArrowUp" ? "last" : "first");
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

    return () => {
      trigger = undefined;
      close("unmount");
      listening.abort();
    };
  }

  function mountContent(element: HTMLElement) {
    const listening = new AbortController();
    const { signal } = listening;
    const unmountItems = items.mountContainer(element);
    content = element;

    // Pressing an item does not focus it, so a tap leaves a text field focused.
    element.addEventListener("mousedown", (event) => event.preventDefault(), { signal });
    element.addEventListener(
      "keydown",
      (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        if (!event.repeat) items.itemOf(event)?.click();
      },
      { signal },
    );
    // Runs before the item's own click handlers in React, so an action that moves
    // focus is not undone by focus returning to the trigger.
    element.addEventListener(
      "click",
      (event) => {
        if (items.itemOf(event)) close("select");
      },
      { signal },
    );

    return () => {
      content = undefined;
      close("unmount");
      unmountItems();
      listening.abort();
    };
  }

  const openMark = () => (opened ? "" : undefined);

  return {
    isOpen: () => opened !== undefined,
    open,
    close,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    parts: {
      trigger: {
        attributes: () => ({
          id: ids.trigger,
          type: "button",
          "aria-haspopup": options.role,
          "aria-expanded": opened !== undefined,
          "aria-controls": ids.content,
          "data-open": openMark(),
        }),
        mount: mountTrigger,
      },
      content: {
        attributes: () => ({
          id: ids.content,
          role: options.role,
          popover: "manual",
          "aria-labelledby": "from" in name ? ids.trigger : undefined,
          "aria-label": "label" in name ? name.label : undefined,
          "data-open": openMark(),
        }),
        mount: mountContent,
      },
      item: items.item,
    },
  };
}
