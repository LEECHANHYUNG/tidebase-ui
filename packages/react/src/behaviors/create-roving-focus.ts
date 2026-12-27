import type { Part } from "./part.ts";

export interface RovingFocusOptions<ItemRole extends string> {
  /** Role of every item. The container's role decides which one is valid. */
  itemRole: ItemRole;
}

export interface RovingFocus<ItemRole extends string = string> {
  itemRole: ItemRole;
  item: Part;
  focus(edge: "first" | "last"): void;
  /** The item an event happened in, if any. */
  itemOf(event: Event): HTMLElement | undefined;
  /** Listens for arrow keys on the element that holds the items. */
  mountContainer(container: HTMLElement): () => void;
}

/** Moves DOM focus between items with Up, Down, Home and End, wrapping at both ends. */
export function createRovingFocus<const ItemRole extends string>(
  options: RovingFocusOptions<ItemRole>,
): RovingFocus<ItemRole> {
  const items = new Set<HTMLElement>();

  // Items can mount in any order, so sort by place in the document.
  const inOrder = () =>
    [...items].sort((a, b) =>
      a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
    );

  const focus = (edge: "first" | "last") => {
    inOrder()
      .at(edge === "first" ? 0 : -1)
      ?.focus();
  };

  const itemOf = (event: Event) =>
    inOrder().find((item) => event.composedPath().includes(item));

  return {
    itemRole: options.itemRole,
    focus,
    itemOf,
    item: {
      attributes: () => ({ role: options.itemRole, tabindex: -1 }),
      mount(element) {
        items.add(element);
        return () => {
          items.delete(element);
        };
      },
    },
    mountContainer(container) {
      const listening = new AbortController();
      container.addEventListener(
        "keydown",
        (event) => {
          if (event.ctrlKey || event.metaKey || event.altKey) return;
          const list = inOrder();
          const current = itemOf(event);
          const index = current ? list.indexOf(current) : -1;

          switch (event.key) {
            case "ArrowDown":
              list.at((index + 1) % list.length)?.focus();
              break;
            case "ArrowUp":
              list.at(Math.max(index, 0) - 1)?.focus();
              break;
            case "Home":
              focus("first");
              break;
            case "End":
              focus("last");
              break;
            default:
              return;
          }
          event.preventDefault();
        },
        { signal: listening.signal },
      );
      return () => listening.abort();
    },
  };
}
