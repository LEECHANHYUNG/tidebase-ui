import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createTypeahead, findMatch } from "../src/behaviors/create-typeahead.ts";

const say = (text: string) => text;
const find = (items: string[], typed: string, current?: string) =>
  findMatch(items, say, typed, current);

describe("finding Korean by its letters", () => {
  test.each([
    { typed: "ㅅ", finds: "식비", what: "the first letter" },
    { typed: "ㅅㅣ", finds: "식비", what: "a syllable that is not finished" },
    { typed: "ㅅㅣㄱ", finds: "식비", what: "a whole syllable" },
    { typed: "ㅅㅣㄱㅂ", finds: "식비", what: "a letter that would first go below" },
    { typed: "ㅅㅣㄱㅂㅣ", finds: "식비", what: "a letter that moves on to the next syllable" },
    { typed: "식비", finds: "식비", what: "whole syllables" },
    { typed: "ㄱㅗㅏㅇ", finds: "광고", what: "a vowel that takes two keys" },
    { typed: "ㄱㅘㅇ", finds: "광고", what: "the same vowel as one letter" },
    { typed: "ㄴㅓㄱㅅ", finds: "넋두리", what: "two letters below" },
    { typed: "ㄴㅓㄳ", finds: "넋두리", what: "the same two as one letter" },
    { typed: "ㄲㅗㅊ", finds: "꽃값", what: "a double letter" },
    { typed: "ㅇㅢ", finds: "의료", what: "a vowel of two others" },
    { typed: "ㅇㅡㅣ", finds: "의료", what: "the same with two keys" },
    { typed: "ㄷㅏㄹㄱ", finds: "닭갈비", what: "another two letters below" },
    { typed: "ㄷㅏㄺ", finds: "닭갈비", what: "the same two as one letter" },
    { typed: "ㅇㅚ", finds: "외식", what: "another vowel of two others" },
    { typed: "ㅇㅗㅣ", finds: "외식", what: "the same with two keys" },
  ])("$typed finds $finds: $what", ({ typed, finds }) => {
    const items = ["교통", "식비", "광고", "넋두리", "꽃값", "의료", "닭갈비", "외식"];
    expect(find(items, typed)).toBe(finds);
  });

  test("a single letter and a double one are not the same", () => {
    expect(find(["꽃", "고기"], "ㄱ")).toBe("고기");
    expect(find(["고기", "꽃"], "ㄲ")).toBe("꽃");
    // Two presses of the same key are not one with Shift. They go on to the next item.
    expect(find(["꽃", "고기", "교통"], "ㄱㄱ", "고기")).toBe("교통");
  });

  test("finds text that is stored letter by letter", () => {
    const stored = "식비".normalize("NFD");
    expect(stored).not.toBe("식비");
    expect(find(["교통", stored], "ㅅㅣㄱㅂ")).toBe(stored);
    expect(find(["교통", "식비"], "식".normalize("NFD"))).toBe("식비");
  });
});

test("ignores upper and lower case, and how text is spaced", () => {
  expect(find(["Cut", "Paste"], "p")).toBe("Paste");
  expect(find(["cut", "paste"], "PA")).toBe("paste");
  expect(find(["Cut", "\n  Save   as "], "save as")).toBe("\n  Save   as ");
});

test("compares the start only", () => {
  expect(find(["외식비", "Compare"], "식")).toBeUndefined();
  expect(find(["외식비", "Compare"], "par")).toBeUndefined();
  expect(find(["Cut"], "")).toBeUndefined();
});

describe("where the search goes on", () => {
  const items = ["Copy", "Cut", "Paste", "Clear"];

  test("the first letter leaves the current item, and comes around", () => {
    expect(find(items, "c", "Copy")).toBe("Cut");
    expect(find(items, "c", "Clear")).toBe("Copy");
    expect(find(["Copy", "Paste"], "c", "Copy")).toBe("Copy");
  });

  test("more letters stay on the current item while it still fits", () => {
    expect(find(items, "cu", "Cut")).toBe("Cut");
    expect(find(items, "cl", "Cut")).toBe("Clear");
  });

  test("the same letter again goes to the next one", () => {
    expect(find(items, "cc", "Cut")).toBe("Clear");
    expect(find(items, "ccc", "Clear")).toBe("Copy");
    expect(find(["식비", "수입", "교통"], "ㅅㅅ", "식비")).toBe("수입");
  });

  test("an item that starts with the same letter twice comes first", () => {
    expect(find(["Aaron", "Abel"], "aa", "Abel")).toBe("Aaron");
    expect(find(["Apple", "Aaron", "Abel"], "aa", "Apple")).toBe("Aaron");
  });
});

describe("typing", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  /** As the browser sends it, with only what is read. */
  function press(key: string, more: Partial<KeyboardEvent> = {}) {
    let isPrevented = false;
    const event = { key, target: null, preventDefault: () => (isPrevented = true), ...more };
    return { event: event as unknown as KeyboardEvent, isPrevented: () => isPrevented };
  }

  function listOf(items: string[]) {
    let current: string | undefined;
    const typeahead = createTypeahead({
      items: () => items,
      textOf: say,
      current: () => current,
      onMatch: (item) => (current = item),
    });
    const type = (keys: string, more?: Partial<KeyboardEvent>) =>
      [...keys].map((key) => typeahead.handleKey(press(key, more).event));
    return { typeahead, type, current: () => current };
  }

  test("one key after another narrows it down", () => {
    const { type, current } = listOf(["수입", "식비", "시장"]);
    type("ㅅ");
    expect(current()).toBe("수입");
    type("ㅣ");
    expect(current()).toBe("식비");
    type("ㅈ");
    expect(current()).toBe("시장");
  });

  test("a key after a pause starts over", () => {
    const { type, current } = listOf(["Cut", "Under", "Copy"]);
    type("c");
    vi.advanceTimersByTime(999);
    type("u");
    expect(current()).toBe("Cut");
    vi.advanceTimersByTime(1000);
    type("u");
    expect(current()).toBe("Under");
  });

  test("Space belongs to a search only while there is one", () => {
    const { type, typeahead, current } = listOf(["Save", "Save as", "Send"]);
    expect(type(" ")).toEqual([false]);
    type("save");
    expect(typeahead.isSearching()).toBe(true);
    expect(type(" a")).toEqual([true, true]);
    expect(current()).toBe("Save as");
    vi.advanceTimersByTime(1000);
    expect(typeahead.isSearching()).toBe(false);
    expect(type(" ")).toEqual([false]);
  });

  test("leaves keys alone that mean something else", () => {
    const { type, typeahead, current } = listOf(["Copy", "Cut"]);
    const others = [
      press("c", { ctrlKey: true }),
      press("c", { metaKey: true }),
      press("c", { altKey: true }),
      press("c", { isComposing: true }),
      press("c", { target: { localName: "input", type: "text" } as HTMLInputElement }),
      press("c", { target: { localName: "textarea" } as HTMLTextAreaElement }),
      press("Enter"),
      press("ArrowDown"),
      press("Process"),
    ];
    for (const { event, isPrevented } of others) {
      expect(typeahead.handleKey(event)).toBe(false);
      expect(isPrevented()).toBe(false);
    }
    expect(current()).toBeUndefined();
    expect(type("c", { shiftKey: true })).toEqual([true]);
    expect(current()).toBe("Copy");
  });

  test("a key that finds nothing, or is held down, still belongs to it", () => {
    const { type, current } = listOf(["Copy", "Cut"]);
    expect(type("x")).toEqual([true]);
    vi.advanceTimersByTime(1000);
    type("c");
    expect(type("ccc", { repeat: true })).toEqual([true, true, true]);
    expect(current()).toBe("Copy");
  });

  test("reset() forgets what was typed", () => {
    const { type, typeahead, current } = listOf(["Cut", "Under"]);
    type("c");
    typeahead.reset();
    type("u");
    expect(current()).toBe("Under");
  });
});
