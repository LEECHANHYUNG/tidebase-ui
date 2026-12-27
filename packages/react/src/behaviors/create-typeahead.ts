import { isTextField } from "./elements.ts";
import { toKeys } from "./hangul.ts";

/** Every connection a search needs. Leaving one out is a type error. */
export interface TypeaheadOptions<Item> {
  /** What to look through, in order. Read again with every key. */
  items(): readonly Item[];
  /** What an item says. A match starts with what was typed. */
  textOf(item: Item): string;
  /** The item that has focus, or that is pointed at. The search goes on from there. */
  current(): Item | undefined;
  /** Runs for every key that finds something: move focus there, or point at it. */
  onMatch(item: Item): void;
  /**
   * After how many milliseconds without a key the next one starts a new search.
   * @default 1000
   */
  resetAfter?: number;
}

export interface Typeahead {
  /**
   * Give it every `keydown`, before anything else gets it. True if the key belongs to a
   * search, also when nothing was found: then it is prevented, and nobody else should use it.
   */
  handleKey(event: KeyboardEvent): boolean;
  /** Space is part of the search then, instead of a press. */
  isSearching(): boolean;
  /** Starts over, for when the list opens. */
  reset(): void;
}

/** Finds the item that starts with what was typed. Neither moves focus nor remembers anything. */
export function findMatch<Item>(
  items: readonly Item[],
  textOf: (item: Item) => string,
  typed: string,
  current: Item | undefined,
): Item | undefined {
  const keys = toKeys(typed);
  if (!keys) return undefined;
  const start = current === undefined ? -1 : items.indexOf(current);
  const find = (searched: string, from: number) =>
    [...items.slice(from), ...items.slice(0, from)].find((item) =>
      toKeys(textOf(item).trim().replaceAll(/\s+/g, " ")).startsWith(searched),
    );
  // The first key leaves the item that has focus. More of them can still mean the same one.
  const isFirst = [...typed].length === 1;
  const found = find(keys, isFirst ? start + 1 : Math.max(start, 0));
  if (found !== undefined || isFirst) return found;
  // The same key again and again goes through everything that starts with it.
  const [first = ""] = typed;
  return [...typed].every((it) => it === first) ? find(toKeys(first), start + 1) : undefined;
}

/**
 * Finds an item by the letters it starts with. It only finds: what happens then is up to
 * `onMatch`, so focus can move there or stay where it is.
 */
export function createTypeahead<Item>(options: TypeaheadOptions<Item>): Typeahead {
  const { items, textOf, current, onMatch, resetAfter = 1000 } = options;
  let typed = "";
  let last = 0;

  const isSearching = () => typed !== "" && Date.now() - last < resetAfter;

  return {
    isSearching,
    reset: () => {
      typed = "";
    },
    handleKey(event) {
      const { key } = event;
      // `Enter`, `ArrowDown` and also `Process` have longer names. Shift is part of `ㄲ`.
      if ([...key].length !== 1 || event.ctrlKey || event.metaKey || event.altKey) return false;
      if (event.isComposing || isTextField(event.target)) return false;
      if (!isSearching()) {
        if (key === " ") return false;
        typed = "";
      }
      event.preventDefault();
      // A key that is held down would race through the list.
      if (event.repeat) return true;
      typed += key;
      last = Date.now();
      const match = findMatch(items(), textOf, typed, current());
      if (match !== undefined) onMatch(match);
      return true;
    },
  };
}
