import { drawnParent, findHidden, isSeen, type Looks } from "./drawn.ts";
import { isFocusLost } from "./elements.ts";
import { focusedElement, isReachable, tryFocus } from "./reachable.ts";

/** Where something is on the page: what it lies in, from the inside to the outside. */
type Place = { element: Element; parent: ParentNode | null; siblings: Element[] }[];

function placeOf(element: Element): Place {
  const place: Place = [];
  for (let it: Element | null = element; it; it = drawnParent(it)) {
    const parent = it.parentNode;
    place.push({ element: it, parent, siblings: [...(parent?.children ?? [])] });
  }
  return place;
}

/**
 * The buttons in there that open the same kind of thing. All that Enter does on one of them is
 * to open it. Not those in something that opens itself.
 */
function openersIn(row: Element, kind: string): Element[] {
  const all = [...row.querySelectorAll(`[aria-haspopup="${CSS.escape(kind)}"]`)];
  if (row.getAttribute("aria-haspopup") === kind) all.unshift(row);
  return all.filter((it) => {
    const around = it.closest('dialog, [popover], [role="menu"]');
    return !around || !row.contains(around);
  });
}

/**
 * What opens the same for the next row, or else for the one before, once that of `opener` is
 * gone. Only if there is no doubt: every other button can do something at once.
 */
function findNextOpener(opener: Element, row: Element, rows: Element[]): HTMLElement | undefined {
  const kind = opener.getAttribute("aria-haspopup");
  if (!kind) return undefined;
  const own = openersIn(row, kind);
  const at = rows.indexOf(row);
  for (const other of [...rows.slice(at + 1), ...rows.slice(0, at).reverse()]) {
    if (!other.isConnected || other.localName !== row.localName) continue;
    const all = openersIn(other, kind);
    const found = all.length === own.length ? all[own.indexOf(opener)] : undefined;
    if (found && isReachable(found)) return found;
  }
  return undefined;
}

/** Has something else come right where it was? Then it can be the next page. */
function isReplaced({ element: row, parent, siblings: rows }: Place[number]): boolean {
  const now = [...(parent?.children ?? [])];
  const at = rows.indexOf(row);
  const before = rows.slice(0, at).findLast((it) => now.includes(it));
  const next = now[before ? now.indexOf(before) + 1 : 0];
  return next !== undefined && !rows.includes(next);
}

/** Enter does nothing there, and Tab goes on from there. It can have focus only for that long. */
function focusAround(element: Element): boolean {
  let around: Element | null = element;
  while (around && (!around.checkVisibility() || isReachable(around))) around = drawnParent(around);
  if (!(around instanceof HTMLElement) || around === document.body) return false;
  const target = around;
  const isAdded = !target.hasAttribute("tabindex");
  if (isAdded) {
    target.tabIndex = -1;
    const clean = () => {
      // It still has it when the user only goes to another window.
      if (focusedElement() === target) return;
      target.removeAttribute("tabindex");
      target.removeEventListener("blur", clean);
    };
    target.addEventListener("blur", clean);
  }
  const isDone = tryFocus(target, { mayScroll: false });
  // It is behind another dialog.
  if (isAdded && !isDone) target.removeAttribute("tabindex");
  return isDone;
}

export interface WayBack {
  /**
   * Moves focus back. Should the place be taken away a little later, as when a server has
   * deleted the row, focus moves on to the next row, unless the user has gone elsewhere.
   */
  go(): boolean;
  stop(): void;
}

/** Something else that is open, and that this was opened from. */
export interface Around {
  goBack(): boolean;
}

/** Remembers what had focus, and where that was, while something covers the page. */
export function createWayBack(
  opener: HTMLElement | undefined,
  /** Where to go instead, if the product says so. */
  wanted: () => HTMLElement | null | undefined,
  /** Where to go if nothing had focus. It can be drawn as another tag in the meantime. */
  trigger: () => HTMLElement | undefined,
  around: Around | undefined,
  seen: Looks | undefined,
): WayBack {
  let watched = opener;
  let place = opener && placeOf(opener);
  let listening: AbortController | undefined;
  const isFromTrigger = !opener || opener === trigger();

  /** It cannot have focus any more. */
  function goOn(options?: { mayScroll: boolean }): boolean {
    stop();
    const at = place?.findIndex(({ element }) => element.isConnected) ?? -1;
    const parent = place?.[at]?.element;
    const row = place?.[at - 1];
    // It is what covers the page that is gone, and not something in there.
    const isShown = parent && !findHidden(parent);
    if (!watched || !parent) return around?.goBack() ?? false;
    // It can also be a button that shows only while the mouse is there.
    if (!isShown) return around?.goBack() || focusAround(parent);
    if (!row) return focusAround(drawnParent(parent) ?? parent);
    // All of these were there before, so that nothing on another page is among them.
    const next = findNextOpener(watched, row.element, row.siblings);
    if (next && tryFocus(next, options)) return true;
    return !isReplaced(row) && focusAround(parent);
  }

  function stop() {
    listening?.abort();
  }

  /** The row can be taken away a little later. */
  function watch(element: HTMLElement) {
    watched = element;
    place = placeOf(element);
    listening = new AbortController();
    const { signal } = listening;
    const observer = new MutationObserver(() => {
      // The user can have scrolled on by now.
      if (!element.isConnected && isFocusLost()) goOn({ mayScroll: false });
    });
    // Changes in a shadow root are not told outside of it.
    for (const root of new Set([document, element.getRootNode()])) {
      observer.observe(root, { childList: true, subtree: true });
    }
    signal.addEventListener("abort", () => observer.disconnect());
    // One that shows only with the mouse can go a moment after the dialog that was in there.
    const onBlur = () =>
      queueMicrotask(() => {
        const isHidden = element.isConnected && !isSeen(element);
        if (!signal.aborted && isHidden && isFocusLost()) goOn({ mayScroll: false });
      });
    element.addEventListener("blur", onBlur, { signal });
    const always = { capture: true, signal };
    document.addEventListener("focusin", () => focusedElement() !== element && stop(), always);
    document.addEventListener("pointerdown", stop, always);
  }

  return {
    stop,
    go() {
      stop();
      // Taken away together with the dialog, the trigger goes first. It is still on the page.
      for (const it of [wanted(), (isFromTrigger && trigger()) || opener]) {
        if (!it?.isConnected || !tryFocus(it, { seen })) continue;
        watch(it);
        return true;
      }
      return goOn();
    },
  };
}
