import {
  createRovingFocus,
  createSelection,
  createTabPanels,
  type TabItem,
  type TabListOptions,
} from "@tidebase-ui/react/experimental/behaviors";
import { afterEach, describe, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { attach } from "./attach.ts";
import { SHIFT_TAB, TAB } from "./keys.ts";

/** `createSelection` for tabs, without React. */

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
});

const settle = () => new Promise((done) => setTimeout(done, 30));
const watchErrors = () => {
  const found: string[] = [];
  vi.spyOn(console, "error").mockImplementation((text) => void found.push(text));
  return found;
};
const focusedText = () => document.activeElement?.textContent;

type Options = Partial<TabListOptions> & { keys?: "horizontal" | "vertical" | "both" };

function build(
  tabs: (string | TabItem)[],
  { keys = "horizontal", ...options }: Options = {},
  parent: ParentNode & Node = document.body,
) {
  const items = createRovingFocus({ itemRole: "tab", keys });
  const selection = createSelection({
    role: "tablist",
    name: { label: "Views" },
    panels: createTabPanels({ ids: { item: "tab", panel: "panel" } }),
    items,
    value: "a",
    ...options,
  });
  const root = parent.appendChild(document.createElement("div"));
  const list = attach("div", selection.parts.group, root, selection).element;
  const all = tabs.map((it) => {
    const item = typeof it === "string" ? { value: it } : it;
    const tab = attach(item.tag ?? "button", selection.parts.item, list, selection, item);
    tab.element.textContent = item.value;
    if (item.tag === "a") (tab.element as HTMLAnchorElement).href = `#${item.value}`;
    return tab;
  });
  const addPanel = (value: string, html = value) => {
    const panel = attach("div", selection.parts.panel, root, selection, { value });
    panel.element.innerHTML = html;
    return panel;
  };
  const tab = (value: string) => all.find((it) => it.element.textContent === value)!.element;
  return { root, items, selection, list, tabs: all, tab, addPanel };
}
const link = (value: string, rest: Partial<TabItem> = {}): TabItem => ({
  value,
  tag: "a",
  ...rest,
});

describe("what it says", () => {
  test("tabs and panels point at each other, and only the chosen one is selected", async () => {
    const { list, tab, addPanel } = build(["a", "b"]);
    const [a, b] = [addPanel("a").element, addPanel("b").element];
    await settle();
    expect(list.getAttribute("role")).toBe("tablist");
    expect(list.getAttribute("aria-label")).toBe("Views");
    expect(list.hasAttribute("aria-orientation")).toBe(false);
    expect([tab("a"), tab("b")].map((it) => it.getAttribute("aria-selected"))).toEqual([
      "true",
      "false",
    ]);
    expect(tab("a").getAttribute("aria-controls")).toBe(a.id);
    expect(tab("b").getAttribute("aria-controls")).toBe(b.id);
    expect(a.getAttribute("aria-labelledby")).toBe(tab("a").id);
    expect(a.getAttribute("role")).toBe("tabpanel");
    expect([a.hidden, b.hidden]).toEqual([false, true]);
    expect(tab("a").hasAttribute("aria-checked")).toBe(false);
    tab("b").click();
    expect([a.hidden, b.hidden]).toEqual([true, false]);
  });

  test("a tab points only at a panel that is on the page", () => {
    const { tab, addPanel } = build(["a", "b"]);
    addPanel("a");
    expect(tab("b").hasAttribute("aria-controls")).toBe(false);
    const b = addPanel("b");
    expect(tab("b").getAttribute("aria-controls")).toBe(b.element.id);
    b.unmount();
    expect(tab("b").hasAttribute("aria-controls")).toBe(false);
  });

  test("before anything is there, as on the server, the chosen tab names its panel", () => {
    const { parts } = createSelection({
      role: "tablist",
      name: { label: "Views" },
      panels: createTabPanels({ ids: { item: "tab", panel: "panel" } }),
      items: createRovingFocus({ itemRole: "tab", keys: "vertical" }),
      value: "a b",
    });
    expect(parts.group.attributes()).toMatchObject({ "aria-orientation": "vertical" });
    // A space would make two ids of one.
    expect(parts.item.attributes({ value: "a b" })).toMatchObject({
      id: "tab-a%20b",
      "aria-controls": "panel-a%20b",
      "aria-selected": true,
      tabindex: 0,
    });
    expect(parts.item.attributes({ value: "b" })).toMatchObject({
      "aria-controls": undefined,
      "aria-selected": false,
      tabindex: -1,
    });
    expect(parts.panel.attributes({ value: "a b" })).toMatchObject({
      hidden: undefined,
      tabindex: 0,
    });
  });
});

describe("keys", () => {
  test("arrow keys choose at once and go around, Home and End jump", async () => {
    const onValueChange = vi.fn();
    const { tab } = build(["a", "b", "c"], { onValueChange });
    tab("a").focus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}{ArrowLeft}{Home}{End}");
    expect(onValueChange.mock.calls.flat().join("")).toBe("bcacac");
    expect(focusedText()).toBe("c");
  });

  test.each([
    ["horizontal", "{ArrowDown}", "{ArrowRight}"],
    ["vertical", "{ArrowRight}", "{ArrowDown}"],
  ] as const)("%s: %s is left to the page", async (keys, other, own) => {
    const { list, selection, tab } = build(["a", "b"], { keys });
    const prevented: boolean[] = [];
    list.addEventListener("keydown", (event) => prevented.push(event.defaultPrevented));
    tab("a").focus();
    await userEvent.keyboard(other);
    expect(selection.value()).toBe("a");
    await userEvent.keyboard(own);
    expect(selection.value()).toBe("b");
    expect(prevented).toEqual([false, true]);
  });

  test("the direction can change, and the list says so", async () => {
    const { list, items, selection, tab } = build(["a", "b"]);
    items.update({ keys: "vertical" });
    expect(list.getAttribute("aria-orientation")).toBe("vertical");
    tab("a").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(selection.value()).toBe("a");
    await userEvent.keyboard("{ArrowDown}");
    expect(selection.value()).toBe("b");
    items.update({ keys: "horizontal" });
    expect(list.hasAttribute("aria-orientation")).toBe(false);
  });

  test("manual: arrow keys only move, Tab goes to the content and comes back to the chosen tab", async () => {
    const { selection, tab, addPanel } = build(["a", "b", "c"], { activation: "manual" });
    const panel = addPanel("a").element;
    tab("a").focus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    expect(focusedText()).toBe("c");
    expect(selection.value()).toBe("a");
    await userEvent.keyboard(TAB);
    expect(document.activeElement).toBe(panel);
    await userEvent.keyboard(SHIFT_TAB);
    expect(document.activeElement).toBe(tab("a"));
    await userEvent.keyboard("{ArrowRight}{Enter}");
    expect(selection.value()).toBe("b");
    await userEvent.keyboard("{ArrowRight} ");
    expect(selection.value()).toBe("c");
  });

  test("a disabled tab gets focus and is never chosen, whichever way it is pressed", async () => {
    const onValueChange = vi.fn();
    const { selection, tab } = build(["a", { value: "b", disabled: true }, "c"], {
      onValueChange,
    });
    expect(tab("b").getAttribute("aria-disabled")).toBe("true");
    expect(tab("b").hasAttribute("disabled")).toBe(false);
    tab("a").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(focusedText()).toBe("b");
    await userEvent.keyboard("{Enter} ");
    tab("b").click();
    expect(selection.value()).toBe("a");
    await userEvent.keyboard("{ArrowRight}");
    expect(onValueChange.mock.calls).toEqual([["c"]]);
  });
});

describe("links", () => {
  test("a link has no `type` and no `disabled`", () => {
    const { tab } = build(["a", link("b"), link("c", { disabled: true })]);
    for (const value of ["b", "c"]) {
      expect(tab(value).hasAttribute("type")).toBe(false);
      expect(tab(value).hasAttribute("disabled")).toBe(false);
      expect(tab(value).getAttribute("role")).toBe("tab");
    }
    expect(tab("a").getAttribute("type")).toBe("button");
    expect(tab("c").getAttribute("aria-disabled")).toBe("true");
  });

  test("Space presses it once and does not scroll, also while it is held", async () => {
    const { selection, tab } = build(["a", link("b")], { activation: "manual" });
    let presses = 0;
    tab("b").addEventListener("click", () => presses++);
    const prevented: boolean[] = [];
    document.body.addEventListener("keydown", (it) => prevented.push(it.defaultPrevented), {
      once: true,
    });
    tab("b").focus();
    await userEvent.keyboard("{ >3/}");
    expect(presses).toBe(1);
    expect(prevented).toEqual([true]);
    expect(selection.value()).toBe("b");
    expect(location.hash).toBe("#b");
  });

  test("an arrow key opens the address of the tab that it chooses", async () => {
    const onValueChange = vi.fn();
    const { tab } = build([link("a"), link("b"), link("c")], { onValueChange });
    tab("a").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(location.hash).toBe("#b");
    await userEvent.keyboard("{ArrowRight}");
    expect(location.hash).toBe("#c");
    expect(onValueChange.mock.calls).toEqual([["b"], ["c"]]);
  });

  test("a disabled one opens nothing", async () => {
    const { selection, tab } = build(["a", link("b", { disabled: true })]);
    tab("a").focus();
    await userEvent.keyboard("{ArrowRight}{Enter} ");
    tab("b").click();
    expect(location.hash).toBe("");
    expect(selection.value()).toBe("a");
  });

  test.each(["ctrlKey", "metaKey", "shiftKey", "altKey"])(
    "a press with %s is left to the browser and chooses nothing",
    (key) => {
      const { selection, tab, list } = build(["a", link("b"), "c"]);
      let isLeft = false;
      list.addEventListener("click", (event) => {
        isLeft = !event.defaultPrevented;
        // Or else a tab opens for every test.
        event.preventDefault();
      });
      const press = (value: string) =>
        tab(value).dispatchEvent(
          new MouseEvent("click", { bubbles: true, cancelable: true, [key]: true }),
        );
      press("b");
      expect(isLeft).toBe(true);
      expect(selection.value()).toBe("a");
      // There is nothing to open for a button.
      press("c");
      expect(selection.value()).toBe("c");
    },
  );
});

describe("where Tab stops in a panel", () => {
  test.each([
    ["words", "Nothing to use", true],
    ["nothing", "", true],
    ["words and then a button", "<p>Read</p><button>Go</button>", true],
    ["a button first", "<div>  <button>Go</button></div><p>Read</p>", false],
    ["a link first", '<a href="#x">Go</a>', false],
    ["a disabled button", "<button disabled>Go</button>", true],
    [
      "a disabled button and then one to use",
      "<button disabled>A</button><button>B</button>",
      true,
    ],
    ["a picture and then a button", '<svg width="9" height="9"></svg><button>B</button>', true],
    [
      "a picture that nobody hears of and then a button",
      '<svg aria-hidden="true" width="9" height="9"></svg><button>B</button>',
      false,
    ],
    ["a hidden text and then a button", "<p hidden>Read</p><button>B</button>", false],
    ["a button that Tab passes by", '<button tabindex="-1">B</button>', true],
  ])("%s", async (_name, html, isStop) => {
    const { addPanel } = build(["a"]);
    const { element } = addPanel("a", html);
    await settle();
    expect(element.getAttribute("tabindex")).toBe(isStop ? "0" : null);
  });

  test("it follows the content, but not while the panel has focus", async () => {
    const { addPanel } = build(["a"]);
    const { element } = addPanel("a", "Loading");
    await settle();
    element.focus();
    element.innerHTML = "<button>Go</button>";
    await settle();
    expect(document.activeElement).toBe(element);
    element.blur();
    await settle();
    expect(element.hasAttribute("tabindex")).toBe(false);
    element.innerHTML = "Empty";
    await settle();
    expect(element.tabIndex).toBe(0);
  });
});

test("a panel that was hidden at first is looked at once it shows", async () => {
  const { root, addPanel } = build(["a"]);
  root.style.display = "none";
  const { element } = addPanel("a", "<button>Go</button><p>Read</p>");
  await settle();
  expect(element.tabIndex).toBe(0);
  root.style.display = "";
  await expect.poll(() => element.hasAttribute("tabindex")).toBe(false);
});

test("many changes of a long content are looked at together", async () => {
  const { addPanel } = build(["a"]);
  const rows = Array.from({ length: 300 }, (_, index) => `<p><a href="#x">${index}</a></p>`);
  const { element } = addPanel("a", `<button>Go</button>${rows.join("")}`);
  await settle();
  const look = vi.spyOn(Element.prototype, "getClientRects");
  const text = element.querySelector("p a")!.firstChild as Text;
  for (let times = 0; times < 100; times++) {
    text.data = `${times}`;
    // Each of them is told by itself.
    await Promise.resolve();
  }
  await settle();
  expect(look).toHaveBeenCalled();
  expect(look.mock.calls.length).toBeLessThan(20);
  element.innerHTML = "Read";
  await settle();
  expect(element.tabIndex).toBe(0);
});

test("while someone else keeps the value, a press only asks", async () => {
  const onValueChange = vi.fn();
  const { selection, tab } = build(["a", "b"], { controlled: true, onValueChange });
  tab("a").focus();
  await userEvent.keyboard("{ArrowRight}");
  expect(onValueChange.mock.calls).toEqual([["b"]]);
  expect(selection.value()).toBe("a");
  expect(tab("a").getAttribute("aria-selected")).toBe("true");
  selection.update({ value: "b" });
  expect(tab("b").getAttribute("aria-selected")).toBe("true");
  expect(onValueChange).toHaveBeenCalledTimes(1);
});

describe.each(["button", "a"] as const)("while someone else keeps the value, with <%s>", (tag) => {
  const start = () => {
    const onValueChange = vi.fn();
    const it = build(
      ["a", "b", "c"].map((value) => ({ value, tag })),
      { controlled: true, onValueChange },
    );
    it.tab("a").focus();
    return { ...it, asked: () => onValueChange.mock.calls.flat().join("") };
  };

  test("going back before there is an answer asks for that tab too", async () => {
    const { selection, tab, asked } = start();
    await userEvent.keyboard("{ArrowRight}{ArrowLeft}");
    expect(focusedText()).toBe("a");
    expect(asked()).toBe("ba");
    if (tag === "a") expect(location.hash).toBe("#a");
    // The answer to the first question comes late, and then the one to the second.
    selection.update({ value: "b" });
    tab("a").click();
    expect(asked()).toBe("baa");
    selection.update({ value: "a" });
    tab("a").click();
    expect(asked()).toBe("baa");
  });

  test("one that was not taken can be asked for again, with keys and with a press", async () => {
    const { tab, addPanel, asked } = start();
    addPanel("a");
    await userEvent.keyboard("{ArrowRight}");
    tab("b").click();
    expect(asked()).toBe("bb");
    // Tab goes back to the tab that is still chosen.
    await userEvent.keyboard(TAB);
    await userEvent.keyboard(SHIFT_TAB);
    expect(focusedText()).toBe("a");
    if (tag === "a") history.replaceState(null, "", "#");
    await userEvent.keyboard("{ArrowRight}");
    expect(asked()).toBe("bbb");
    if (tag === "a") expect(location.hash).toBe("#b");
  });

  test("an answer ends the question, also when the value changes again later", async () => {
    const { selection, tab, asked } = start();
    await userEvent.keyboard("{ArrowRight}");
    selection.update({ value: "b" });
    // Not by the user, such as by going back in the browser.
    selection.update({ value: "a" });
    tab("a").click();
    expect(asked()).toBe("b");
    tab("b").click();
    expect(asked()).toBe("bb");
  });

  test("once there is an answer, the chosen tab is not asked for", async () => {
    const { selection, tab, asked } = start();
    await userEvent.keyboard("{ArrowRight}");
    selection.update({ value: "b" });
    tab("b").click();
    expect(asked()).toBe("b");
  });
});

test("in a shadow root, a tab that is mounted again keeps its place for Tab", () => {
  const host = document.body.appendChild(document.createElement("div"));
  const { selection, tabs, tab } = build(
    ["a", "b"],
    { activation: "manual" },
    host.attachShadow({ mode: "open" }),
  );
  tab("b").focus();
  expect(tab("b").tabIndex).toBe(0);
  tabs[1]!.unmount();
  selection.parts.item.mount(tab("b"), { value: "b" });
  expect(tab("b").tabIndex).toBe(0);
});

describe("warnings", () => {
  const complete = (it: ReturnType<typeof build>, ...values: string[]) => {
    for (const value of values) it.addPanel(value);
  };

  test("none when everything is there, or panels come and go", async () => {
    const found = watchErrors();
    const it = build(["a", link("b"), { value: "c", disabled: true }]);
    complete(it, "a");
    await settle();
    const b = it.addPanel("b");
    it.selection.select("b");
    await settle();
    b.unmount();
    it.addPanel("b");
    await settle();
    expect(found).toEqual([]);
  });

  test("the chosen tab has no panel", async () => {
    const found = watchErrors();
    build(["a", "b"]);
    await settle();
    expect(found.join()).toContain('no panel has the value "a"');
    expect(found).toHaveLength(1);
  });

  test("a tab that is chosen later has no panel", async () => {
    const found = watchErrors();
    const it = build(["a", "b"]);
    complete(it, "a");
    await settle();
    expect(found).toEqual([]);
    it.selection.select("b");
    await settle();
    expect(found.join()).toContain('no panel has the value "b"');
  });

  test("two panels of one tab", async () => {
    const found = watchErrors();
    complete(build(["a"]), "a", "a");
    await settle();
    expect(found.join()).toContain('more than one panel has the value "a"');
  });

  test("a tab that is another tag than it says", async () => {
    const found = watchErrors();
    const it = build(["a"]);
    complete(it, "a");
    attach("a", it.selection.parts.item, it.list, it.selection, { value: "b" });
    await settle();
    expect(found.join()).toContain("a tab has to be a <button>");
  });

  test("the same panels for two lists", async () => {
    const found = watchErrors();
    const panels = createTabPanels({ ids: { item: "tab", panel: "panel" } });
    complete(build(["a"], { panels }), "a");
    await settle();
    expect(found).toEqual([]);
    build(["a"], { panels });
    await settle();
    expect(found.join()).toContain("more than one list");
  });

  test("keys in both directions", async () => {
    const found = watchErrors();
    complete(build(["a"], { keys: "both" }), "a");
    await settle();
    expect(found.join()).toContain('are "both"');
  });

  test("the chosen tab goes away", async () => {
    const found = watchErrors();
    const it = build(["a", "b"]);
    complete(it, "a");
    await settle();
    it.tabs[0]!.unmount();
    it.tabs[0]!.element.remove();
    await settle();
    expect(found.join()).toContain('no item has the value "a"');
    // The rest can still be reached.
    expect(it.tab("b").tabIndex).toBe(0);
  });

  test("no name", async () => {
    const found = watchErrors();
    complete(build(["a"], { name: { from: "element" } }), "a");
    await settle();
    expect(found.join()).toContain("no name for screen readers");
  });
});
