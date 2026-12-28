import { isFocusLost } from "./elements.ts";
import { isReachable, tryFocus } from "./reachable.ts";

/** Pressing one of these by mistake does not change a value. */
const SAFE = "a[href]:not([role]), button:not([role], [aria-pressed], [aria-checked])";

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
}

/**
 * What to go on with: the same button of the next row, or else of the one before, or else
 * whatever is closest. With `isRowOnly` it looks no further than the rows.
 */
function findNeighbor(place: Place, limit: Element, isRowOnly: boolean): HTMLElement | undefined {
  let { parent, next, index } = place;
  while (parent instanceof Element && parent.isConnected) {
    const siblings = [...parent.children];
    while (next && !(next instanceof Element)) next = next.nextSibling;
    const at = next ? siblings.indexOf(next) : -1;
    const split = at < 0 ? siblings.length : at;
    for (const it of [...siblings.slice(split), ...siblings.slice(0, split).reverse()]) {
      if (isRowOnly && it.localName !== place.tag) continue;
      const all = safeOnesIn(it);
      const same = all[index];
      const found = same && isReachable(same) ? same : all.find(isReachable);
      if (found) return found;
    }
    if (isRowOnly || parent === limit || !parent.parentNode) return undefined;
    next = parent.nextSibling;
    index = 0;
    parent = parent.parentNode;
  }
  return undefined;
}

export interface WayBack {
  /**
   * Moves focus back. Should the place be taken away a little later, as when a server has
   * deleted the row, focus moves on to what is next to it, unless the user has gone elsewhere.
   */
  go(isUnmounting: boolean): boolean;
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
    if (note(records) && goal && isFocusLost()) goOn();
  });
  let watched = opener;
  let place: Place | undefined;
  /** What got focus back. */
  let goal: HTMLElement | undefined;
  let isRowOnly = false;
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
          const tag = node.nodeName.toLowerCase();
          place = { parent: target, next: nextSibling, tag, index: Math.max(index, 0) };
        } else if (place?.next === node) place.next = nextSibling;
      }
    }
    return isMoved;
  }

  function goOn(): boolean {
    stop();
    if (!watched) return around?.goBack() ?? false;
    if (watched.isConnected && tryFocus(watched)) return true;
    // Still there, but hidden or out of use.
    if (watched.isConnected && watched.parentNode) {
      const { parentNode: parent, nextSibling: next, localName: tag } = watched;
      place = { parent, next, tag, index: 0 };
    }
    const neighbor = place && findNeighbor(place, around?.content ?? document.body, isRowOnly);
    return (neighbor && tryFocus(neighbor)) || (around?.goBack() ?? false);
  }

  function stop() {
    observer.disconnect();
    listening?.abort();
  }

  if (opener) observer.observe(document, { childList: true, subtree: true });

  return {
    stop,
    go(isUnmounting) {
      isRowOnly = isUnmounting;
      note(observer.takeRecords());
      stop();
      for (const it of [wanted(), isFromTrigger ? trigger() : opener]) {
        if (!it?.isConnected || !tryFocus(it)) continue;
        if (it !== watched) place = undefined;
        [goal, watched] = [it, it];
        listening = new AbortController();
        const always = { capture: true, signal: listening.signal };
        const stopIfElsewhere = (event: Event) => event.target !== it && stop();
        document.addEventListener("focusin", stopIfElsewhere, always);
        document.addEventListener("pointerdown", stop, always);
        observer.observe(document, { childList: true, subtree: true });
        return true;
      }
      return goOn();
    },
  };
}
