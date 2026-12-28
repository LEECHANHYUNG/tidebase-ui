import {
  createRovingFocus,
  createSelection,
  type RadioGroupOptions,
  type RovingFocusOptions,
  type ToggleGroupOptions,
} from "@tidebase-ui/react/experimental/behaviors";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { attach } from "./attach.ts";
import { SHIFT_TAB, TAB } from "./keys.ts";

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

/** One letter is an item, and one in parentheses is a disabled one. */
const parse = (items: string) =>
  [...items.matchAll(/\((\w)\)|(\w)/g)].map((it) => ({
    value: (it[1] ?? it[2])!,
    disabled: it[1] !== undefined,
  }));
const focusedText = () => document.activeElement?.textContent;
const tabStops = () =>
  [...document.querySelectorAll('[tabindex="0"]')].map((it) => it.textContent).join("");

function buildLink(name: string, parent: HTMLElement = document.body) {
  const link = parent.appendChild(document.createElement("a"));
  link.href = `#${name}`;
  link.textContent = name;
  return link;
}

/** Collects what the behaviors complain about from now on. */
const watchErrors = () => {
  const found: string[] = [];
  vi.spyOn(console, "error").mockImplementation((text) => void found.push(text));
  return found;
};
/** Longer than a behavior waits before it complains. */
const settle = () => new Promise((done) => setTimeout(done, 30));

describe("createRovingFocus", () => {
  function build(items: string, options: Partial<RovingFocusOptions<"tab">> = {}) {
    const roving = createRovingFocus({ itemRole: "tab", ...options });
    const container = document.body.appendChild(document.createElement("div"));
    const moves: string[] = [];
    const unmount = roving.mountContainer(container, (value) =>
      moves.push(`${value}, focus on ${focusedText()}`),
    );
    const add = (item: { value: string; disabled: boolean }) => {
      const added = attach("button", roving.item, container, roving, item);
      added.element.textContent = item.value;
      return added;
    };
    const elements = parse(items).map(add);
    const press = async (keys: string) => {
      await userEvent.keyboard(keys);
      return focusedText();
    };
    return { roving, container, moves, unmount, add, elements, press };
  }

  test.each([
    ["vertical", "{ArrowDown}", "{ArrowUp}", ["{ArrowRight}", "{ArrowLeft}"]],
    ["horizontal", "{ArrowRight}", "{ArrowLeft}", ["{ArrowDown}", "{ArrowUp}"]],
    ["both", "{ArrowRight}", "{ArrowUp}", []],
  ] as const)("%s: %s goes on and %s goes back", async (keys, next, previous, others) => {
    const { elements, press, moves } = build("abc", { keys });
    elements[0]!.element.focus();
    expect(await press(next)).toBe("b");
    expect(await press(next)).toBe("c");
    expect(await press(next)).toBe("a");
    expect(await press(previous)).toBe("c");
    expect(await press(previous)).toBe("b");
    for (const other of others) expect(await press(other)).toBe("b");
    // It says so after focus is there, and only for keys that it listens to.
    expect(moves).toEqual(["b", "c", "a", "c", "b"].map((it) => `${it}, focus on ${it}`));
  });

  test("left and right follow the direction of the text", async () => {
    const { container, elements, press } = build("abc", { keys: "both" });
    container.dir = "rtl";
    elements[0]!.element.focus();
    expect(await press("{ArrowLeft}")).toBe("b");
    expect(await press("{ArrowRight}")).toBe("a");
    expect(await press("{ArrowDown}")).toBe("b");
  });

  test("`wrap: false` stops at both ends, and the page does not scroll", async () => {
    const { container, elements, press, moves } = build("ab", { wrap: false });
    const prevented: boolean[] = [];
    container.addEventListener("keydown", (event) => prevented.push(event.defaultPrevented));
    elements[1]!.element.focus();
    expect(await press("{ArrowDown}")).toBe("b");
    expect(await press("{ArrowUp}")).toBe("a");
    expect(await press("{ArrowUp}")).toBe("a");
    expect(prevented).toEqual([true, true, true]);
    expect(moves).toEqual(["a, focus on a"]);
  });

  test("Home and End jump, unless they are left to the page", async () => {
    const jumping = build("abc");
    jumping.elements[1]!.element.focus();
    expect(await jumping.press("{End}")).toBe("c");
    expect(await jumping.press("{Home}")).toBe("a");
    document.body.replaceChildren();

    const plain = build("abc", { homeAndEnd: false });
    plain.elements[1]!.element.focus();
    expect(await plain.press("{End}{Home}")).toBe("b");
    expect(plain.moves).toEqual([]);
  });

  test("a disabled item can have focus, or is skipped", async () => {
    const focusing = build("a(b)c");
    focusing.elements[0]!.element.focus();
    expect(await focusing.press("{ArrowDown}")).toBe("b");
    await expect.element(page.getByRole("tab", { name: "b" })).toHaveAttribute("aria-disabled");
    document.body.replaceChildren();

    const skipping = build("a(b)c(d)", { disabledItems: "skip" });
    skipping.elements[0]!.element.focus();
    expect(await skipping.press("{ArrowDown}")).toBe("c");
    expect(await skipping.press("{ArrowDown}")).toBe("a");
    expect(await skipping.press("{End}")).toBe("c");
    await expect.element(page.getByRole("tab", { name: "b" })).toBeDisabled();
  });

  test("an item that a <fieldset> disables is skipped too", async () => {
    const { container, elements, press } = build("abc", { disabledItems: "skip" });
    const fieldset = document.createElement("fieldset");
    fieldset.disabled = true;
    container.insertBefore(fieldset, elements[1]!.element);
    fieldset.append(elements[1]!.element);
    elements[0]!.element.focus();
    expect(await press("{ArrowDown}")).toBe("c");
    expect(await press("{ArrowUp}")).toBe("a");
  });

  test("keys with Ctrl, Alt or Cmd stay with the browser", async () => {
    const { elements, press } = build("ab");
    elements[0]!.element.focus();
    for (const key of ["Control", "Alt", "Meta"]) {
      expect(await press(`{${key}>}{ArrowDown}{/${key}}`)).toBe("a");
    }
  });

  test("one item is in the Tab order: the current one, or else the first that can have focus", () => {
    const { roving, elements, add } = build("(a)bc", { disabledItems: "skip" });
    expect(tabStops()).toBe("b");
    roving.setCurrent("c");
    // `setCurrent` tells nobody, so the elements are drawn by hand.
    expect(roving.item.attributes({ value: "c" }).tabindex).toBe(0);
    expect(roving.item.attributes({ value: "b" }).tabindex).toBe(-1);
    roving.setCurrent("a");
    expect(roving.item.attributes({ value: "b" }).tabindex).toBe(0);
    roving.setCurrent("d");
    expect(roving.item.attributes({ value: "b" }).tabindex).toBe(0);
    add({ value: "d", disabled: false });
    expect(tabStops()).toBe("d");
    elements[2]!.unmount();
    expect(tabStops()).toBe("d");
  });

  test("the item with focus is the one for Tab until focus leaves, so Tab leaves in one step", async () => {
    const before = buildLink("before");
    const { roving, elements, press } = build("abc");
    const after = buildLink("after");
    roving.setCurrent("a");
    elements[0]!.element.focus();
    await press("{ArrowDown}");
    expect(tabStops()).toBe("b");
    await userEvent.keyboard(SHIFT_TAB);
    expect(document.activeElement).toBe(before);
    expect(tabStops()).toBe("a");
    await userEvent.keyboard(TAB);
    expect(focusedText()).toBe("a");
    await press("{ArrowDown}");
    await userEvent.keyboard(TAB);
    expect(document.activeElement).toBe(after);
  });

  test("on the server, without any element, the current item is the one for Tab", () => {
    const roving = createRovingFocus({ itemRole: "tab" });
    roving.setCurrent("b");
    expect(roving.item.attributes({ value: "a" })).toMatchObject({ role: "tab", tabindex: -1 });
    expect(roving.item.attributes({ value: "b" })).toMatchObject({ role: "tab", tabindex: 0 });
  });

  test("items of a menu are never in the Tab order", () => {
    const roving = createRovingFocus({ itemRole: "menuitem" });
    const container = document.body.appendChild(document.createElement("div"));
    roving.mountContainer(container);
    const item = attach("div", roving.item, container, roving);
    item.element.focus();
    expect(item.element.tabIndex).toBe(-1);
    expect(roving.item.attributes({ disabled: true })).toMatchObject({ "aria-disabled": true });
  });

  test("`focus` goes to an end or to the current item", () => {
    const { roving } = build("abc");
    roving.setCurrent("b");
    const goTo = (to: "first" | "last" | "current") => {
      roving.focus(to);
      const text = focusedText();
      (document.activeElement as HTMLElement).blur();
      return text;
    };
    expect(goTo("last")).toBe("c");
    expect(goTo("first")).toBe("a");
    expect(goTo("current")).toBe("b");
  });

  test("a group without any item that can have focus does nothing", async () => {
    const { roving, press } = build("(a)(b)", { disabledItems: "skip" });
    roving.focus("first");
    roving.focus("current");
    expect(await press("{ArrowDown}")).not.toBe("a");
    expect(document.activeElement).toBe(document.body);
  });

  test("what was unmounted does nothing any more", async () => {
    const { unmount, elements, press, moves } = build("abc");
    elements[0]!.element.focus();
    unmount();
    expect(await press("{ArrowDown}")).toBe("a");
    expect(moves).toEqual([]);
  });
});

describe("createRovingFocus, warnings", () => {
  const add = (roving: ReturnType<typeof createRovingFocus<"tab">>, value: string) =>
    attach("button", roving.item, document.body, roving, { value });
  const addMenuItem = (roving: ReturnType<typeof createRovingFocus<"menuitem">>) =>
    attach("div", roving.item, document.body, roving);

  test("items without an element that listens for their keys, once", async () => {
    const found = watchErrors();
    const roving = createRovingFocus({ itemRole: "tab" });
    add(roving, "a");
    await settle();
    add(roving, "b");
    await settle();
    expect(found).toHaveLength(1);
    expect(found[0]).toContain('createRovingFocus, "tab"');
    expect(found[0]).toContain("`mountContainer` was not called");
  });

  test("items of a menu without it", async () => {
    const found = watchErrors();
    addMenuItem(createRovingFocus({ itemRole: "menuitem" }));
    await settle();
    expect(found.join()).toContain("`mountContainer` was not called");
  });

  test("one for two groups", async () => {
    const found = watchErrors();
    const roving = createRovingFocus({ itemRole: "radio", keys: "both" });
    for (const value of ["a", "b"]) {
      const selection = createSelection({
        role: "radiogroup",
        name: { label: value },
        value,
        items: roving,
      });
      const group = attach("div", selection.parts.group, document.body, selection);
      attach("button", selection.parts.item, group.element, selection, { value });
    }
    await settle();
    expect(found).toHaveLength(1);
    expect(found[0]).toContain("more than one element at the same time");
  });

  test("none when everything is connected, in any order, or moves to another element", async () => {
    const found = watchErrors();
    const roving = createRovingFocus({ itemRole: "tab" });
    const itemsFirst = add(roving, "a");
    const unmount = roving.mountContainer(document.body);
    await settle();
    unmount();
    const unmountNext = roving.mountContainer(document.createElement("div"));
    await settle();
    itemsFirst.unmount();
    unmountNext();
    // Nobody has to have items yet.
    createRovingFocus({ itemRole: "tab" }).mountContainer(document.body);
    await settle();
    expect(found).toEqual([]);
  });

  test("none while the element goes first and its items follow later", async () => {
    const found = watchErrors();
    const roving = createRovingFocus({ itemRole: "tab" });
    const unmount = roving.mountContainer(document.body);
    const items = ["a", "b"].map((value) => add(roving, value));
    unmount();
    for (const item of items) {
      await settle();
      item.unmount();
    }
    await settle();
    expect(found).toEqual([]);
  });
});

describe("createSelection", () => {
  const log: string[] = [];
  afterEach(() => {
    log.length = 0;
  });

  type Behavior = ReturnType<typeof createSelection>;
  function draw(selection: Behavior, items: string, parent: HTMLElement = document.body) {
    const group = attach("div", selection.parts.group, parent, selection);
    const buttons = parse(items).map((item) => {
      const it = attach("button", selection.parts.item, group.element, selection, item);
      it.element.textContent = item.value;
      it.element.addEventListener("focus", () => log.push(`focus ${item.value}`));
      return it;
    });
    const press = (value: string) => {
      const { element } = buttons.find((it) => it.element.textContent === value)!;
      element.click();
      return selection.value();
    };
    return { selection, group, buttons, press };
  }
  const note = (value: string | readonly string[]) => void log.push(`onValueChange ${value}`);

  const buildRadios = (items: string, options: Partial<RadioGroupOptions> = {}) => {
    const selection = createSelection({
      role: "radiogroup",
      name: { label: "Letters" },
      value: "a",
      onValueChange: note,
      items: createRovingFocus({ itemRole: "radio", keys: "both", disabledItems: "skip" }),
      ...options,
    });
    return { ...draw(selection as unknown as Behavior, items), selection };
  };
  const buildToggles = (items: string, options: Partial<ToggleGroupOptions> = {}) => {
    const selection = createSelection({
      role: "group",
      name: { label: "Letters" },
      value: [],
      onValueChange: note,
      ...options,
    });
    return { ...draw(selection as unknown as Behavior, items), selection };
  };
  const on = () =>
    [...document.querySelectorAll('[aria-checked="true"], [aria-pressed="true"]')]
      .map((it) => it.textContent)
      .join("");

  test("a radiogroup has radios, and always one that is checked", async () => {
    const { press } = buildRadios("abc");
    await expect.element(page.getByRole("radiogroup", { name: "Letters" })).toBeVisible();
    await expect.element(page.getByRole("radio", { name: "a" })).toBeChecked();
    expect(press("b")).toBe("b");
    expect(on()).toBe("b");
    expect(press("b")).toBe("b");
    expect(on()).toBe("b");
    expect(log).toEqual(["onValueChange b"]);
  });

  test("a group has buttons that are on or off, each in the Tab order", async () => {
    const { press } = buildToggles("abc", { value: ["b"] });
    await expect.element(page.getByRole("group", { name: "Letters" })).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "b" }))
      .toHaveAttribute("aria-pressed", "true");
    expect(press("a")).toEqual(["b", "a"]);
    expect(press("b")).toEqual(["a"]);
    expect(on()).toBe("a");
    expect(log).toEqual(["onValueChange b,a", "onValueChange a"]);
    for (const name of ["a", "b", "c"]) {
      await userEvent.keyboard(TAB);
      expect(focusedText()).toBe(name);
    }
    await userEvent.keyboard("{ArrowLeft}{ArrowUp}{Home}");
    expect(focusedText()).toBe("c");
  });

  test("a list that was handed over or out never changes", () => {
    const given = ["a"];
    const { selection, press } = buildToggles("ab", { value: given });
    const before = selection.value();
    press("b");
    expect(given).toEqual(["a"]);
    expect(before).toEqual(["a"]);
    expect(selection.value()).toBe(selection.value());
  });

  test("the order is focus, the value, the listeners, `onValueChange`", async () => {
    const { selection, buttons } = buildRadios("abc");
    let seen = selection.value();
    selection.subscribe(() => {
      if (selection.value() !== seen) log.push(`listener ${selection.value()}`);
      seen = selection.value();
    });
    buttons[0]!.element.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(log).toEqual(["focus a", "focus b", "listener b", "onValueChange b"]);
  });

  test("when someone else keeps the value, nothing changes until they say so", () => {
    const { selection, press } = buildRadios("abc", { controlled: true });
    expect(press("b")).toBe("a");
    expect(on()).toBe("a");
    // It was not accepted, so it is asked for again.
    press("b");
    expect(log).toEqual(["onValueChange b", "onValueChange b"]);
    selection.update({ value: "b" });
    expect(on()).toBe("b");
    expect(log).toHaveLength(2);
  });

  test("going back before there is an answer asks for that one too", async () => {
    const { selection, buttons } = buildRadios("abc", { controlled: true });
    buttons[0]!.element.focus();
    await userEvent.keyboard("{ArrowRight}{ArrowLeft}");
    expect(focusedText()).toBe("a");
    expect(log.filter((it) => it.startsWith("onValueChange"))).toEqual([
      "onValueChange b",
      "onValueChange a",
    ]);
    selection.update({ value: "b" });
    selection.update({ value: "a" });
    selection.select("a");
    expect(log.filter((it) => it.startsWith("onValueChange"))).toHaveLength(2);
  });

  test("a value that is not accepted lets focus go on, so that nobody is stuck", async () => {
    const { buttons } = buildRadios("abc", { controlled: true });
    const after = buildLink("after");
    buttons[0]!.element.focus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    expect(focusedText()).toBe("c");
    expect(on()).toBe("a");
    expect(log.filter((it) => it.startsWith("onValueChange"))).toEqual([
      "onValueChange b",
      "onValueChange c",
    ]);
    await userEvent.keyboard(TAB);
    expect(document.activeElement).toBe(after);
    await userEvent.keyboard(SHIFT_TAB);
    expect(focusedText()).toBe("a");
  });

  test("read-only: focus moves, and nothing is chosen", async () => {
    const { buttons, press } = buildRadios("abc", { readOnly: true });
    await expect.element(page.getByRole("radiogroup")).toHaveAttribute("aria-readonly", "true");
    expect(press("b")).toBe("a");
    buttons[0]!.element.focus();
    await userEvent.keyboard("{ArrowRight} ");
    expect(focusedText()).toBe("b");
    expect(on()).toBe("a");
    expect(log.join()).not.toContain("onValueChange");
  });

  test("a disabled item is neither chosen nor reached, also not by code", async () => {
    const { selection, buttons, press } = buildRadios("a(b)c");
    expect(press("b")).toBe("a");
    selection.select("b");
    expect(selection.value()).toBe("a");
    buttons[0]!.element.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(selection.value()).toBe("c");
  });

  test("a chosen item that is disabled stays chosen, and Tab goes to another one", () => {
    buildRadios("(a)bc");
    expect(on()).toBe("a");
    expect(tabStops()).toBe("b");
  });

  test("a disabled group takes every item out of use, and gives them back", async () => {
    const { selection, press } = buildRadios("(a)bc", { disabled: true });
    await expect.element(page.getByRole("radio", { name: "c" })).toBeDisabled();
    expect(press("c")).toBe("a");
    selection.select("c");
    expect(selection.value()).toBe("a");
    selection.update({ disabled: false });
    await expect.element(page.getByRole("radio", { name: "a" })).toBeDisabled();
    expect(tabStops()).toBe("b");
    expect(press("c")).toBe("c");
  });

  test("a disabled <fieldset> does the same", async () => {
    const fieldset = document.body.appendChild(document.createElement("fieldset"));
    const selection = createSelection({
      role: "radiogroup",
      name: { label: "Letters" },
      value: "a",
      items: createRovingFocus({ itemRole: "radio", keys: "both", disabledItems: "skip" }),
    });
    fieldset.disabled = true;
    const { press } = draw(selection as unknown as Behavior, "(a)bc", fieldset);
    expect(press("b")).toBe("a");
    fieldset.disabled = false;
    await userEvent.keyboard(TAB);
    expect(focusedText()).toBe("b");
  });

  test("`update` changes what it is given, and does not call `onValueChange`", () => {
    const { selection, press } = buildRadios("abc");
    const listener = vi.fn();
    const stop = selection.subscribe(listener);
    selection.update({ value: "c" });
    expect(on()).toBe("c");
    expect(tabStops()).toBe("c");
    expect(listener).toHaveBeenCalledTimes(1);
    selection.update({ value: "c" });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(log).toEqual([]);
    stop();
    selection.update({ onValueChange: undefined });
    press("a");
    expect(listener).toHaveBeenCalledTimes(1);
    expect(log).toEqual([]);
  });

  test("what was unmounted does nothing any more", () => {
    const { buttons, press } = buildRadios("ab");
    buttons[1]!.unmount();
    expect(press("b")).toBe("a");
  });

  test("on the server, without any element, everything is there", () => {
    const selection = createSelection({
      role: "radiogroup",
      name: { from: "element" },
      value: "b",
      required: true,
      items: createRovingFocus({ itemRole: "radio" }),
    });
    expect(selection.parts.group.attributes()).toMatchObject({
      role: "radiogroup",
      "aria-required": true,
    });
    expect(selection.parts.group.attributes()).not.toHaveProperty("aria-label");
    expect(selection.parts.item.attributes({ value: "b" })).toMatchObject({
      role: "radio",
      type: "button",
      tabindex: 0,
      "aria-checked": true,
      "data-selected": "",
    });
    expect(selection.parts.item.attributes({ value: "a" })).toMatchObject({
      tabindex: -1,
      "aria-checked": false,
    });
  });

  describe("warnings", () => {
    test("nothing is wrong, also when the items arrive late", async () => {
      const found = watchErrors();
      buildRadios("ab");
      buildToggles("ab", { value: ["gone"] });
      const late = buildRadios("", { value: "z" });
      await settle();
      const item = { value: "z", disabled: false };
      attach("button", late.selection.parts.item, late.group.element, late.selection, item);
      await settle();
      expect(found).toEqual([]);
    });

    test.each<[string, () => void, string]>([
      ["no name", () => buildRadios("ab", { name: { from: "element" } }), "no name for screen"],
      ["no name", () => buildToggles("ab", { name: { from: "element" } }), "no name for screen"],
      ["no such item", () => buildRadios("bc"), 'no item has the value "a"'],
      ["a value twice", () => buildRadios("abb"), 'more than one item has the value "b"'],
    ])("%s", async (_name, build, text) => {
      const found = watchErrors();
      build();
      await settle();
      expect(found).toHaveLength(1);
      expect(found[0]).toContain(text);
    });

    test("items without their group, and items that are no buttons", async () => {
      const found = watchErrors();
      const selection = createSelection({ role: "group", name: { label: "Letters" }, value: [] });
      attach("div", selection.parts.item, document.body, selection, { value: "a" });
      await settle();
      expect(found.join()).toContain("`group` part is not on the page");
      expect(found.join()).toContain("has to be a <button>");
    });

    test("each of them comes once", async () => {
      const found = watchErrors();
      const { selection } = buildRadios("bc");
      await settle();
      selection.update({ disabled: true });
      await settle();
      expect(found).toHaveLength(1);
    });
  });
});
