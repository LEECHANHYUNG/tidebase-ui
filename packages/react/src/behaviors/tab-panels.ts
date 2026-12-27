import type { Part } from "./part.ts";

/** Which tab a panel belongs to. */
export interface PanelItem {
  value: string;
}

export type PanelPart = Part<PanelItem, "id" | "role" | "tabindex" | "hidden" | "aria-labelledby">;

interface Mounted extends PanelItem {
  element: HTMLElement;
  isTabStop: boolean;
}

/** A value can hold spaces, and those would make several ids of one. */
export const idOf = (start: string, value: string) => `${start}-${encodeURIComponent(value)}`;

/** The panels that belong to a list of tabs, for `createSelection`. */
export function createTabPanels(
  ids: { item: string; panel: string },
  isSelected: (value: string) => boolean,
  onChange: () => void,
) {
  const panels = new Set<Mounted>();
  const find = (value: string) => [...panels].find((it) => it.value === value);

  const part: PanelPart = {
    attributes: ({ value }) => ({
      id: idOf(ids.panel, value),
      role: "tabpanel",
      // Until its content is there to look at, it is safer that Tab can reach it.
      tabindex: (find(value)?.isTabStop ?? true) ? 0 : undefined,
      hidden: isSelected(value) ? undefined : true,
      "aria-labelledby": idOf(ids.item, value),
    }),
    mount(element, { value }) {
      const mounted = { element, value, isTabStop: needsTabStop(element) };
      panels.add(mounted);
      onChange();
      const look = () => {
        const isTabStop = needsTabStop(element);
        if (mounted.isTabStop === isTabStop) return;
        mounted.isTabStop = isTabStop;
        onChange();
      };
      const observer = new MutationObserver(look);
      observer.observe(element, {
        childList: true,
        subtree: true,
        characterData: true,
        // `hidden` is also the one of the panel itself: nothing in it shows until that is gone.
        attributeFilter: [
          "aria-hidden",
          "contenteditable",
          "disabled",
          "hidden",
          "href",
          "tabindex",
        ],
      });
      element.addEventListener("blur", look);
      return () => {
        observer.disconnect();
        element.removeEventListener("blur", look);
        panels.delete(mounted);
        onChange();
      };
    },
  };

  return {
    part,
    has: (value: string) => find(value) !== undefined,
    values: () => [...panels].map((it) => it.value),
  };
}

const CONTROLS =
  'a[href], button, input, select, textarea, summary, iframe, audio[controls], video[controls], [contenteditable]:not([contenteditable="false"]), [tabindex]:not([tabindex="-1"])';
const PICTURES = "img, svg, canvas, video, object";

const isDrawn = (it: Element | Range) => it.getClientRects().length > 0;
const isUsable = (it: Element) => it.matches(CONTROLS) && !it.matches(":disabled") && isDrawn(it);

/**
 * What APG asks for: Tab goes to the panel itself if it would pass by the first thing in there,
 * or if there is nothing for it to go to.
 */
function needsTabStop(panel: HTMLElement): boolean {
  // Taking it away now would take focus away too.
  if (panel === (panel.getRootNode() as Document | ShadowRoot).activeElement) return true;
  if (!isUsableFirst(panel)) return true;
  return ![...panel.querySelectorAll<HTMLElement>(CONTROLS)].some(
    (it) => it.tabIndex >= 0 && isUsable(it),
  );
}

/** Is the first thing that anyone can see or hear in it something to use? */
function isUsableFirst(panel: HTMLElement): boolean {
  const walker = panel.ownerDocument.createTreeWalker(
    panel,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    (node) => {
      const isSilent = node instanceof Element && node.getAttribute("aria-hidden") === "true";
      return isSilent ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
    },
  );
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node instanceof Element) {
      if (isUsable(node)) return true;
      if (node.matches(PICTURES) && isDrawn(node)) return false;
    } else if (node.textContent?.trim()) {
      const range = panel.ownerDocument.createRange();
      range.selectNodeContents(node);
      if (isDrawn(range)) return false;
    }
  }
  return false;
}
