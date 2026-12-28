import { isFocusLost } from "./elements.ts";
import { focusedElement, isInSight, isReachable, tryFocus } from "./reachable.ts";

/** Pressing one of these by mistake does not change a value. */
const SAFE = "a[href]:not([role]), button:not([role], [aria-pressed], [aria-checked])";

/** Parts of the page that have nothing to do with a list next to them. */
const ELSEWHERE = "main, nav, header, footer, aside";

function safeOnesIn(node: Node): HTMLElement[] {
  if (!(node instanceof HTMLElement)) return [];
  const inside = [...node.querySelectorAll<HTMLElement>(SAFE)];
  return node.matches(SAFE) ? [node, ...inside] : inside;
}

/** Where something was before it left the page. */
interface Place {
  parent: Node;
  next: Node | null;
  /** The name of the tag that has left. */
  tag: string;
  /** How many buttons and links came before it, in what has left. */
  index: number;
  /** What has come at the same moment. */
  added: Set<Node>;
}

/** The children, the closest to where something was first, and those after it before the others. */
function closestTo(parent: Element, next: Node | null): Element[] {
  const siblings = [...parent.children];
  while (next && !(next instanceof Element)) next = next.nextSibling;
  const at = next ? siblings.indexOf(next) : siblings.length;
  return [...siblings.slice(at), ...siblings.slice(0, at).reverse()];
}

/** Has something come right where it was? Then the product may show its next page. */
function isReplaced({ parent, next, added }: Place): boolean {
  const before = next ? next.previousSibling : parent.lastChild;
  return before !== null && added.has(before);
}

/** The same button of the next row, or else of the one before. */
function findInRows(place: Place): HTMLElement | undefined {
  const { parent, next, tag, index, added } = place;
  if (!(parent instanceof Element && parent.isConnected)) return undefined;
  // Other tags are not only for rows. What is next to a page can be anything.
  if (tag !== "li" && tag !== "tr" && isReplaced(place)) return undefined;
  for (const row of closestTo(parent, next)) {
    if (row.localName !== tag || added.has(row)) continue;
    const all = safeOnesIn(row);
    const same = all[index];
    const found = same && isReachable(same) ? same : all.find(isReachable);
    if (found) return found;
  }
  return undefined;
}

const isAround = (part: Element | null, { parent }: Place) => !part || part.contains(parent);

/** After the last row, whatever is closest, if the user can see it and nothing has come instead. */
function findNearby(place: Place, limit: Element): HTMLElement | undefined {
  let { parent, next } = place;
  const { added } = place;
  if ([...added].some((it) => it.parentNode === parent)) return undefined;
  while (parent instanceof Element && parent.isConnected) {
    for (const it of closestTo(parent, next)) {
      const found = safeOnesIn(it).find(
        (one) => isAround(one.closest(ELSEWHERE), place) && isReachable(one) && isInSight(one),
      );
      if (found) return found;
    }
    if (parent === limit || !parent.parentNode) return undefined;
    next = parent.nextSibling;
    parent = parent.parentNode;
  }
  return undefined;
}

export interface WayBack {
  /**
   * Moves focus back. Should the place be taken away a little later, as when a server has
   * deleted the row, focus moves on to what is next to it, unless the user has gone elsewhere.
   */
  go(): boolean;
  stop(): void;
}

/** Something else that is open, and that this was opened from. */
export interface Around {
  content: HTMLElement;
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
): WayBack {
  const observer = new MutationObserver((records) => {
    // The user can have scrolled on by now.
    if (note(records) && goal && isFocusLost()) goOn({ mayScroll: false });
  });
  let watched = opener;
  let place: Place | undefined;
  /** What got focus back. */
  let goal: HTMLElement | undefined;
  let listening: AbortController | undefined;
  const isFromTrigger = !opener || opener === trigger();

  /** True if the element that is watched was taken away, or moved. */
  function note(records: MutationRecord[]): boolean {
    let isMoved = false;
    for (const { target, removedNodes, nextSibling } of records) {
      for (const node of removedNodes) {
        const isOwn = watched !== undefined && node.contains(watched);
        if (isOwn || (place && node.contains(place.parent))) {
          isMoved = true;
          const index = isOwn ? safeOnesIn(node).indexOf(watched as HTMLElement) : 0;
          place = {
            parent: target,
            next: nextSibling,
            tag: node.nodeName.toLowerCase(),
            index: Math.max(index, 0),
            added: new Set(records.flatMap((it) => [...it.addedNodes])),
          };
        } else if (place?.next === node) place.next = nextSibling;
      }
    }
    return isMoved;
  }

  function goOn(options?: { mayScroll: boolean }): boolean {
    stop();
    if (watched?.isConnected && tryFocus(watched, options)) return true;
    // What is still there, but out of use, says nothing about what is next to it.
    const left = watched?.isConnected ? undefined : place;
    const next = left && (findInRows(left) ?? findNearby(left, around?.content ?? document.body));
    return (next && tryFocus(next, options)) || (around?.goBack() ?? false);
  }

  /** Changes in a shadow root are not told outside of it. */
  function observe(element: HTMLElement) {
    for (const root of new Set([document, element.getRootNode()])) {
      observer.observe(root, { childList: true, subtree: true });
    }
  }

  function stop() {
    observer.disconnect();
    listening?.abort();
  }

  if (opener) observe(opener);

  return {
    stop,
    go() {
      note(observer.takeRecords());
      stop();
      for (const it of [wanted(), isFromTrigger ? trigger() : opener]) {
        if (!it?.isConnected || !tryFocus(it)) continue;
        if (it !== watched) place = undefined;
        [goal, watched] = [it, it];
        listening = new AbortController();
        const always = { capture: true, signal: listening.signal };
        document.addEventListener("focusin", () => focusedElement() !== it && stop(), always);
        document.addEventListener("pointerdown", stop, always);
        observe(it);
        return true;
      }
      return goOn();
    },
  };
}
