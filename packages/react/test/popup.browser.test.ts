import {
  createPopup,
  createRovingFocus,
  createTypeahead,
  type OpenChangeDetails,
  type Popup,
  type SubmenuParts,
} from "@tidebase-ui/react/experimental/behaviors";
import { afterEach, describe, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { isOnTheWay } from "../src/behaviors/pointing.ts";
import { attach } from "./attach.ts";
import { watchRunning } from "./running.ts";

const popups: { close(): void; update(changes: { controlled: boolean }): void }[] = [];

afterEach(() => {
  for (const popup of popups.splice(0)) {
    popup.update({ controlled: false });
    popup.close();
  }
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

const settle = (ms = 20) => new Promise((done) => setTimeout(done, ms));
const isShown = ({ element }: { element: Element }) => element.matches(":popover-open");
const focused = () => document.activeElement?.textContent;

/** What a menu needs, with everything that happens to it. */
function connect(id: string) {
  const changes: string[] = [];
  const items = createRovingFocus({ itemRole: "menuitem" });
  return {
    changes,
    connections: {
      role: "menu",
      ids: { trigger: `${id}-trigger`, content: `${id}-content` },
      name: { label: id },
      items,
      typeahead: createTypeahead({
        items: items.elements,
        textOf: (it) => it.textContent ?? "",
        current: () => items.elements().find((it) => it === document.activeElement),
        onMatch: (it) => it.focus(),
      }),
      onOpenChange: (open: boolean, { reason }: OpenChangeDetails) =>
        void changes.push(`${open ? "open" : "close"}: ${reason}`),
    } as const,
  };
}

function build(
  id: string,
  labels: string[],
  settings: { open?: boolean; controlled?: boolean } = {},
) {
  const { connections, changes } = connect(id);
  const popup = createPopup({ ...connections, ...settings });
  popups.push(popup);
  const trigger = attach("button", popup.parts.trigger, document.body, popup);
  trigger.element.textContent = id;
  const content = attach("div", popup.parts.content, document.body, popup);
  const add = (label: string, options?: { disabled?: boolean; closeOnSelect?: boolean }) => {
    const item = attach("div", popup.parts.item, content.element, popup, options);
    item.element.textContent = label;
    return item;
  };
  return { popup, changes, trigger, content, add, items: labels.map((it) => add(it)) };
}

/** A menu that an item of another one opens. It lies elsewhere in the document. */
function buildSub(
  id: string,
  labels: string[],
  parent: ReturnType<typeof build>,
  inside?: Element,
) {
  const { connections, changes } = connect(id);
  const popup: Popup<SubmenuParts> = createPopup({ ...connections, parent: parent.popup });
  const trigger = attach("div", popup.parts.trigger, parent.content.element, popup);
  trigger.element.textContent = id;
  const place = (inside as HTMLElement | undefined) ?? document.body;
  const content = attach("div", popup.parts.content, place, popup);
  for (const label of labels) {
    attach("div", popup.parts.item, content.element, popup).element.textContent = label;
  }
  return { popup, changes, trigger, content };
}

describe("onOpenChange", () => {
  test("says why it opened and closed, once each, when everything is done", async () => {
    const { popup, changes, trigger } = build("fruit", ["Apple", "Pear"]);
    const seen: unknown[] = [];
    popup.update({
      onOpenChange: (open, { reason }) => {
        changes.push(reason);
        seen.push([open, popup.isOpen(), focused()]);
      },
    });
    trigger.element.click();
    trigger.element.click();
    await userEvent.keyboard("{ArrowUp}{Escape}");
    popup.open();
    popup.close();
    popup.close();
    expect(changes).toEqual(["trigger", "trigger", "arrow-key", "escape", "program", "program"]);
    expect(seen).toEqual([
      [true, true, "Apple"],
      [false, false, "fruit"],
      [true, true, "Pear"],
      [false, false, "fruit"],
      [true, true, "Apple"],
      [false, false, "fruit"],
    ]);
  });

  test("runs after the click that chose an item, but before anything that comes later", async () => {
    const { popup, changes, items } = build("fruit", ["Apple"]);
    popup.open();
    items[0]?.element.addEventListener("click", () => changes.push("clicked"));
    items[0]?.element.click();
    changes.push("click is over");
    await settle();
    expect(changes).toEqual(["open: program", "clicked", "click is over", "close: select"]);

    changes.length = 0;
    popup.open();
    items[0]?.element.click();
    popup.open();
    await settle();
    expect(changes.filter((it) => it.includes(":"))).toEqual([
      "open: program",
      "close: select",
      "open: program",
    ]);
  });

  test("not for update(), and not for what comes to nothing", () => {
    const { popup, changes, trigger, content } = build("fruit", ["Apple"]);
    popup.update({ open: true });
    expect(isShown(content)).toBe(true);
    popup.update({ open: false });
    expect(isShown(content)).toBe(false);

    const reopen = () => popup.open();
    popup.open();
    changes.length = 0;
    trigger.element.addEventListener("focus", reopen);
    popup.close();
    trigger.element.removeEventListener("focus", reopen);
    expect(popup.isOpen()).toBe(true);
    expect(changes).toEqual([]);
  });

  test("opening and closing from inside of it", () => {
    const { popup, content } = build("fruit", ["Apple"]);
    const seen: boolean[] = [];
    popup.update({
      onOpenChange(open) {
        seen.push(open);
        if (seen.length === 1) popup.close();
        if (seen.length === 2) popup.open();
      },
    });
    popup.open();
    expect(seen).toEqual([true, false, true]);
    expect([popup.isOpen(), isShown(content)]).toEqual([true, true]);
  });
});

describe("a popup that someone else opens and closes", () => {
  test("asks, and changes nothing by itself", async () => {
    const { popup, changes, trigger, content, items } = build("fruit", ["Apple", "Pear"], {
      controlled: true,
    });
    trigger.element.focus();
    await userEvent.keyboard("{ArrowUp}");
    expect(changes).toEqual(["open: arrow-key"]);
    expect([popup.isOpen(), isShown(content)]).toEqual([false, false]);

    // What the user pressed still counts once it does open.
    popup.update({ open: true });
    expect(focused()).toBe("Pear");
    await userEvent.keyboard("{Escape}");
    popup.close();
    items[0]?.element.click();
    await settle();
    expect(changes.slice(1)).toEqual(["close: escape", "close: program", "close: select"]);
    expect([popup.isOpen(), isShown(content)]).toEqual([true, true]);
    // The menu is still there, so focus is too.
    expect(focused()).toBe("Pear");

    popup.update({ open: false });
    expect([popup.isOpen(), isShown(content), focused()]).toEqual([false, false, "fruit"]);
    expect(changes).toHaveLength(4);
  });

  test("shows again when only the browser has hidden it", async () => {
    const { popup, changes, content } = build("fruit", ["Apple"], { controlled: true, open: true });
    expect(isShown(content)).toBe(true);
    // Moving it hides it, without any event.
    document.body.prepend(content.element);
    expect(isShown(content)).toBe(false);
    await expect.poll(() => isShown(content)).toBe(true);
    expect(popup.isOpen()).toBe(true);
    expect(changes).toEqual([]);
  });
});

describe("parts that come and go", () => {
  test("it shows as soon as everything is there", () => {
    const { connections, changes } = connect("fruit");
    const popup = createPopup({ ...connections, open: true });
    popups.push(popup);
    const content = attach("div", popup.parts.content, document.body, popup);
    attach("div", popup.parts.item, content.element, popup).element.textContent = "Apple";
    expect([popup.isOpen(), isShown(content)]).toEqual([true, false]);
    attach("button", popup.parts.trigger, document.body, popup).element.textContent = "fruit";
    expect(isShown(content)).toBe(true);
    expect(focused()).toBe("Apple");
    expect(changes).toEqual([]);
  });

  test("content that is only there while it is open", () => {
    const { connections, changes } = connect("fruit");
    const popup = createPopup(connections);
    popups.push(popup);
    const trigger = attach("button", popup.parts.trigger, document.body, popup);
    trigger.element.focus();
    trigger.element.click();
    expect([popup.isOpen(), trigger.element.getAttribute("aria-expanded")]).toEqual([
      true,
      "false",
    ]);
    const content = attach("div", popup.parts.content, document.body, popup);
    expect([isShown(content), trigger.element.getAttribute("aria-expanded")]).toEqual([
      true,
      "true",
    ]);
    expect(changes).toEqual(["open: trigger"]);
  });

  test("both gone for a while leave it open, one of them closes it", async () => {
    const running = watchRunning();
    const { popup, changes, trigger, content, items } = build("fruit", ["Apple", "Pear"]);
    popup.open();
    items[1]?.element.focus();
    trigger.unmount();
    content.unmount();
    await settle();
    expect([isShown(content), running()]).toEqual([false, 0]);

    popup.parts.content.mount(content.element);
    const unmount = popup.parts.trigger.mount(trigger.element);
    expect([popup.isOpen(), isShown(content), focused()]).toEqual([true, true, "Pear"]);
    expect(changes).toEqual(["open: program"]);

    unmount();
    expect([popup.isOpen(), isShown(content), running()]).toEqual([false, false, 0]);
    await settle();
    expect(changes).toEqual(["open: program", "close: unmount"]);
  });

  test("the first item that comes late gets focus", async () => {
    const { popup, content, add } = build("fruit", []);
    popup.open();
    expect(document.activeElement).toBe(content.element);
    add("Apple");
    add("Pear");
    await settle();
    expect(focused()).toBe("Apple");
  });

  test("without any item it can still be left with the keyboard", async () => {
    const { popup, trigger } = build("fruit", []);
    popup.open();
    await userEvent.keyboard("{ArrowDown}{Enter} {Home}a{Escape}");
    expect(popup.isOpen()).toBe(false);
    expect(document.activeElement).toBe(trigger.element);
  });
});

describe("a disabled item, and one that does not close the menu", () => {
  test("has focus and does nothing", async () => {
    const { popup, changes, add } = build("fruit", ["Apple"]);
    const { element } = add("Pear", { disabled: true });
    const pressed = vi.fn();
    element.addEventListener("click", pressed);
    popup.open();
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(element);
    await userEvent.keyboard("{Enter} ");
    element.click();
    expect(pressed).not.toHaveBeenCalled();
    expect(changes).toEqual(["open: program"]);
  });

  test("closeOnSelect", async () => {
    const { popup, add } = build("fruit", ["Apple"]);
    const { element } = add("Pear", { closeOnSelect: false });
    popup.open();
    element.click();
    element.focus();
    await userEvent.keyboard("{Enter} ");
    expect(popup.isOpen()).toBe(true);
  });
});

describe("a submenu", () => {
  function buildBoth(inside = false) {
    const menu = build("menu", ["One", "Two"]);
    const sub = buildSub(
      "more",
      ["Three", "Four"],
      menu,
      inside ? menu.content.element : undefined,
    );
    return { menu, sub, isOpen: () => [menu.popup.isOpen(), sub.popup.isOpen()] };
  }

  // It works the same wherever its content is in the document.
  describe.each([false, true])("with its content inside of the menu: %s", (inside) => {
    test("the arrow keys go in and out, and each menu keeps to its own items", async () => {
      const { menu, sub, isOpen } = buildBoth(inside);
      menu.popup.open();
      await userEvent.keyboard("{End}{ArrowRight}");
      expect([focused(), ...isOpen()]).toEqual(["Three", true, true]);
      await userEvent.keyboard("{ArrowDown}");
      expect(focused()).toBe("Four");
      await userEvent.keyboard("{ArrowDown}");
      expect(focused()).toBe("Three");
      await userEvent.keyboard("{ArrowLeft}");
      expect(document.activeElement).toBe(sub.trigger.element);
      expect(isOpen()).toEqual([true, false]);
      expect(sub.changes).toEqual(["open: arrow-key", "close: arrow-key"]);
      expect(menu.changes).toEqual(["open: program"]);
    });

    test("Escape closes one, choosing and Tab close all", async () => {
      const { menu, sub, isOpen } = buildBoth(inside);
      const openBoth = async () => {
        menu.popup.open();
        sub.trigger.element.focus();
        await userEvent.keyboard("{Enter}");
        expect([focused(), ...isOpen()]).toEqual(["Three", true, true]);
      };
      await openBoth();
      await userEvent.keyboard("{Escape}");
      expect(isOpen()).toEqual([true, false]);
      expect(document.activeElement).toBe(sub.trigger.element);
      await userEvent.keyboard("{Escape}");
      expect(isOpen()).toEqual([false, false]);

      await openBoth();
      await userEvent.keyboard("{Enter}");
      expect(isOpen()).toEqual([false, false]);
      expect(document.activeElement).toBe(menu.trigger.element);

      await openBoth();
      await userEvent.keyboard("{Tab}");
      expect(isOpen()).toEqual([false, false]);
      await settle();
      expect(sub.changes.filter((it) => it.startsWith("close"))).toEqual([
        "close: escape",
        "close: select",
        "close: tab",
      ]);
    });

    test("focus that leaves closes what it left", async () => {
      const { menu, sub, isOpen } = buildBoth(inside);
      const field = document.body.appendChild(document.createElement("input"));
      menu.popup.open();
      sub.popup.open();
      menu.items[0]?.element.focus();
      expect(isOpen()).toEqual([true, false]);
      sub.popup.open();
      field.focus();
      expect(isOpen()).toEqual([false, false]);
      expect(document.activeElement).toBe(field);
    });

    test("a press in it is not outside of the menu, and one outside closes one at a time", () => {
      const { menu, sub, isOpen } = buildBoth(inside);
      const press = (target: Element) =>
        target.dispatchEvent(
          new PointerEvent("pointerdown", { bubbles: true, composed: true, pointerType: "mouse" }),
        );
      menu.popup.open();
      sub.popup.open();
      press(sub.content.element);
      expect(isOpen()).toEqual([true, true]);
      press(menu.items[0]?.element as Element);
      expect(isOpen()).toEqual([true, false]);
      sub.popup.open();
      press(document.body);
      expect(isOpen()).toEqual([true, false]);
      press(document.body);
      expect(isOpen()).toEqual([false, false]);
    });

    test("typing finds items in the menu that has focus only", async () => {
      const { menu, sub } = buildBoth(inside);
      menu.popup.open();
      await userEvent.keyboard("tw");
      expect(focused()).toBe("Two");
      sub.trigger.element.focus();
      await userEvent.keyboard("{ArrowRight}f");
      expect(focused()).toBe("Four");
    });
  });

  test("closing the menu closes it, and nothing goes on", async () => {
    const running = watchRunning();
    const { menu, sub, isOpen } = buildBoth();
    menu.popup.open();
    sub.popup.open();
    menu.popup.close();
    expect(isOpen()).toEqual([false, false]);
    expect([isShown(menu.content), isShown(sub.content), running()]).toEqual([false, false, 0]);
    expect(document.activeElement).toBe(menu.trigger.element);
  });

  test("a disabled one does not open", async () => {
    const menu = build("menu", ["One"]);
    const { connections } = connect("more");
    const popup = createPopup({ ...connections, parent: menu.popup });
    const options = { disabled: true };
    const trigger = attach("div", popup.parts.trigger, menu.content.element, popup, options);
    attach("div", popup.parts.content, document.body, popup);
    menu.popup.open();
    trigger.element.focus();
    await userEvent.keyboard("{ArrowRight}{Enter} ");
    trigger.element.click();
    expect([menu.popup.isOpen(), popup.isOpen()]).toEqual([true, false]);
  });
});

describe("isOnTheWay", () => {
  const box = { left: 200, top: 100, width: 150, height: 300 };
  const from = { x: 100, y: 120 };

  test.each([
    [{ x: 150, y: 130 }, true],
    [{ x: 150, y: 220 }, true],
    [{ x: 199, y: 390 }, true],
    [{ x: 250, y: 200 }, true],
    [{ x: 90, y: 130 }, false],
    [{ x: 105, y: 170 }, false],
    [{ x: 150, y: 90 }, false],
  ])("%j: %s", (point, expected) => {
    expect(isOnTheWay(point, from, box)).toBe(expected);
  });

  test("the same towards a box on the left, and one below", () => {
    const left = { left: 0, top: 100, width: 50, height: 300 };
    expect(isOnTheWay({ x: 70, y: 200 }, from, left)).toBe(true);
    expect(isOnTheWay({ x: 130, y: 140 }, from, left)).toBe(false);
    const below = { left: 50, top: 200, width: 200, height: 100 };
    expect(isOnTheWay({ x: 110, y: 170 }, from, below)).toBe(true);
    expect(isOnTheWay({ x: 20, y: 130 }, from, below)).toBe(false);
  });
});
