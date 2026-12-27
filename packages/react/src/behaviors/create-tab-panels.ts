import type { RovingAttribute } from "./create-roving-focus.ts";
import type { SelectionItem } from "./create-selection.ts";
import type { Part, PartAttributes } from "./part.ts";

export interface TabItem extends SelectionItem {
  /**
   * `a` for a link, which needs an `href`. Space then presses it, and an arrow key that chooses
   * it opens it too.
   * @default "button"
   */
  tag?: "button" | "a" | undefined;
}

export type TabPart = Part<
  TabItem,
  | RovingAttribute
  | "id"
  | "type"
  | "aria-selected"
  | "aria-controls"
  | "data-selected"
  | "data-disabled"
>;

/** Which tab a panel belongs to. */
export interface PanelItem {
  value: string;
}

export type PanelPart = Part<PanelItem, "id" | "role" | "tabindex" | "hidden" | "aria-labelledby">;

export interface TabPanelsOptions {
  /** What the `id` of every tab and of every panel begins with. The value comes after it. */
  ids: { item: string; panel: string };
}

/** `createSelection` calls everything in here. There is nothing to do but to hand it over. */
export interface TabPanels {
  panel: PanelPart;
  /** What a tab does and says beyond any other item. */
  tab: {
    /** `isMounted`: is the list on the page? */
    attributes(item: TabItem, isDisabled: boolean, isMounted: boolean): PartAttributes;
    mount(element: HTMLElement, item: TabItem, signal: AbortSignal): void;
    /** Does this click open the link in another window, so that nothing changes here? */
    isOpenedElsewhere(item: TabItem, event: MouseEvent): boolean;
  };
  /** Says what is chosen, and what to run when a panel comes, goes, or gets other content. */
  connect(isSelected: (value: string) => boolean, onChange: () => void): void;
  /** What is wrong with the panels of these tabs. */
  findProblems(tabs: string[]): string[];
}

interface Mounted extends PanelItem {
  element: HTMLElement;
  isTabStop: boolean;
}

/** A value can hold spaces, and those would make several ids of one. */
const idOf = (start: string, value: string) => `${start}-${encodeURIComponent(value)}`;

const isModified = (event: MouseEvent | KeyboardEvent) =>
  event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;

/**
 * The panels that belong to a list of tabs, for `panels` of `createSelection`. Apart from it, so
 * that nothing else to choose from has to carry this along. Make one for each list.
 */
export function createTabPanels({ ids }: TabPanelsOptions): TabPanels {
  const panels = new Set<Mounted>();
  const find = (value: string) => [...panels].find((it) => it.value === value);
  let isSelected: (value: string) => boolean = () => false;
  let onChange = () => {};
  let lists = 0;

  const tab: TabPanels["tab"] = {
    attributes: ({ value, tag }, isDisabled, isMounted) => ({
      id: idOf(ids.item, value),
      "aria-selected": isSelected(value),
      // Only one that is on the page. Before anything is, that is the panel of the chosen tab.
      "aria-controls": (isMounted ? find(value) : isSelected(value))
        ? idOf(ids.panel, value)
        : undefined,
      "data-disabled": isDisabled ? "" : undefined,
      // For a link it would be the type of a file, and it knows no `disabled` either.
      ...(tag === "a" && {
        type: undefined,
        disabled: undefined,
        "aria-disabled": isDisabled ? true : undefined,
      }),
    }),
    // What a button does by itself: Space presses it, and nothing happens while it is disabled.
    mount(link, { tag, disabled }, signal) {
      if (tag !== "a") return;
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
    },
    isOpenedElsewhere: ({ tag }, event) => tag === "a" && isModified(event),
  };

  const panel: PanelPart = {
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
      let wasDrawn = isDrawn(element);
      let frame: number | undefined;
      panels.add(mounted);
      onChange();
      const look = () => {
        // Nothing in there shows, so there is nothing to find out.
        if (!isDrawn(element)) return;
        const isTabStop = needsTabStop(element);
        if (mounted.isTabStop === isTabStop) return;
        mounted.isTabStop = isTabStop;
        onChange();
      };
      // Many changes in a row, such as a number that counts up, are one to look at.
      const observer = new MutationObserver(() => {
        frame ??= requestAnimationFrame(() => {
          frame = undefined;
          look();
        });
      });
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
      // Something around it can have been hidden.
      const sizes = new ResizeObserver(() => {
        const isBack = !wasDrawn;
        wasDrawn = isDrawn(element);
        if (isBack) look();
      });
      sizes.observe(element);
      element.addEventListener("blur", look);
      return () => {
        observer.disconnect();
        sizes.disconnect();
        if (frame !== undefined) cancelAnimationFrame(frame);
        element.removeEventListener("blur", look);
        panels.delete(mounted);
        onChange();
      };
    },
  };

  return {
    panel,
    tab,
    connect(...given) {
      [isSelected, onChange] = given;
      lists++;
    },
    findProblems(tabs) {
      if (process.env.NODE_ENV === "production") return [];
      const owners = [...panels].map(({ value }) => value);
      return [
        ...(lists > 1
          ? [
              "its panels were given to more than one list, and only the last one works with them. Call `createTabPanels` once for each.",
            ]
          : []),
        ...[...new Set(owners.filter((it, index) => owners.indexOf(it) !== index))].map(
          (value) => `more than one panel has the value "${value}".`,
        ),
        ...tabs
          .filter((value) => isSelected(value) && !owners.includes(value))
          .map(
            (value) =>
              `no panel has the value "${value}", so its tab leads nowhere. Links to other pages belong into a <nav> and are no tabs.`,
          ),
      ];
    },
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
  const first = findFirst(panel);
  if (!first) return true;
  for (const it of [first, ...panel.querySelectorAll(CONTROLS)]) {
    if ((it as HTMLElement).tabIndex >= 0 && isUsable(it)) return false;
  }
  return true;
}

/** The first thing that anyone can see or hear in it, if that is something to use. */
function findFirst(panel: HTMLElement): Element | undefined {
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
      if (isUsable(node)) return node;
      if (node.matches(PICTURES) && isDrawn(node)) return undefined;
    } else if (node.textContent?.trim()) {
      const range = panel.ownerDocument.createRange();
      range.selectNodeContents(node);
      if (isDrawn(range)) return undefined;
    }
  }
  return undefined;
}
