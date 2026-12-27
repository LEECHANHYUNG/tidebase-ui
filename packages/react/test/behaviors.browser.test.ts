import {
  createPopup,
  createPosition,
  createRovingFocus,
} from "@tidebase-ui/react/experimental/behaviors";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { attach } from "./attach.ts";
import { watchRunning } from "./running.ts";

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
  window.scrollTo(0, 0);
});

function buildMenu(id: string, labels: string[], parent: HTMLElement = document.body) {
  const popup = createPopup({
    role: "menu",
    ids: { trigger: `${id}-trigger`, content: `${id}-content` },
    name: { label: id },
    items: createRovingFocus({ itemRole: "menuitem" }),
  });
  const trigger = attach("button", popup.parts.trigger, parent, popup);
  trigger.element.textContent = `Open ${id}`;
  const content = attach("div", popup.parts.content, parent, popup);
  const items = labels.map((label) => {
    const item = attach("div", popup.parts.item, content.element, popup);
    item.element.textContent = label;
    return item;
  });
  return { popup, trigger, content, items };
}

const nextFrames = () =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

const isShown = (content: { element: Element }) => content.element.matches(":popover-open");

function touch(type: string, target: Element, x: number, y: number, pointerType = "touch") {
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      composed: true,
      pointerType,
      pointerId: 7,
      isPrimary: true,
      clientX: x,
      clientY: y,
    }),
  );
}

test("createPopup opens and closes, and says so to assistive technology", async () => {
  buildMenu("fruit", ["Apple", "Pear"]);
  const trigger = page.getByRole("button", { name: "Open fruit" });

  await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
  await expect.element(trigger).toHaveAttribute("aria-haspopup", "menu");
  await trigger.click();
  await expect.element(trigger).toHaveAttribute("aria-expanded", "true");
  await expect.element(page.getByRole("menu", { name: "fruit" })).toBeVisible();
  await trigger.click();
  await expect.element(page.getByRole("menu", { name: "fruit" })).not.toBeInTheDocument();
});

test("a popup without content on the page says what is missing", async () => {
  const problems = vi.spyOn(console, "error").mockImplementation(() => {});
  const { popup, content } = buildMenu("fruit", ["Apple"]);
  content.unmount();
  popup.open();
  expect(isShown(content)).toBe(false);
  popup.close();
  await vi.waitFor(() => expect(String(problems.mock.calls)).toContain("its `content` part"));
});

test("createRovingFocus follows the order on the page, not the order of mounting", async () => {
  const { content, popup, items } = buildMenu("fruit", ["Second"]);
  const late = attach("div", popup.parts.item, content.element, popup);
  late.element.textContent = "First";
  content.element.prepend(late.element);

  popup.open();
  expect(document.activeElement).toBe(late.element);
  await userEvent.keyboard("{ArrowDown}");
  expect(document.activeElement).toBe(items[0]?.element);
});

test("a removed item is skipped", async () => {
  const { popup, items } = buildMenu("fruit", ["Apple", "Pear", "Plum"]);
  items[1]?.unmount();
  items[1]?.element.remove();
  popup.open();
  await userEvent.keyboard("{ArrowDown}");
  expect(document.activeElement).toBe(items[2]?.element);
});

test("two menus built from one recipe do not share state", async () => {
  const a = buildMenu("a", ["A1", "A2"]);
  const b = buildMenu("b", ["B1", "B2"]);
  a.popup.open();
  expect(b.popup.isOpen()).toBe(false);
  await userEvent.keyboard("{ArrowUp}");
  expect(document.activeElement).toBe(a.items[1]?.element);
});

test("a tap outside closes the popup on release", () => {
  const { popup } = buildMenu("fruit", ["Apple"]);
  popup.open();
  touch("pointerdown", document.body, 300, 500);
  expect(popup.isOpen()).toBe(true);
  touch("pointerup", document.body, 303, 502);
  expect(popup.isOpen()).toBe(false);
});

test("a finger that scrolls or drags outside leaves the popup open", () => {
  const { popup } = buildMenu("fruit", ["Apple"]);
  popup.open();
  touch("pointerdown", document.body, 300, 500);
  touch("pointercancel", document.body, 300, 480);
  touch("pointerdown", document.body, 300, 500);
  touch("pointerup", document.body, 300, 460);
  expect(popup.isOpen()).toBe(true);
});

test.each(["touch", "mouse"])(
  "closing with a %s press outside does not scroll back to a trigger that is partly hidden",
  (pointerType) => {
    const { popup, trigger } = buildMenu("fruit", ["Apple"]);
    trigger.element.style.cssText = "display: block; height: 44px";
    document.body.appendChild(document.createElement("div")).style.height = "2000px";
    popup.open();
    const scrolled = trigger.element.getBoundingClientRect().top + window.scrollY + 36;
    window.scrollTo(0, scrolled);
    const before = window.scrollY;

    touch("pointerdown", document.body, 300, 500, pointerType);
    touch("pointerup", document.body, 300, 500, pointerType);
    expect(popup.isOpen()).toBe(false);
    expect(document.activeElement).toBe(trigger.element);
    expect(window.scrollY).toBe(before);
  },
);

test("closing with Escape scrolls to the trigger, so keyboard users see where they are", async () => {
  const { popup, trigger } = buildMenu("fruit", ["Apple"]);
  trigger.element.style.cssText = "display: block; height: 44px";
  document.body.appendChild(document.createElement("div")).style.height = "2000px";
  popup.open();
  window.scrollTo(0, trigger.element.getBoundingClientRect().top + window.scrollY + 36);
  await userEvent.keyboard("{Escape}");
  expect(document.activeElement).toBe(trigger.element);
  expect(trigger.element.getBoundingClientRect().top).toBeGreaterThanOrEqual(0);
});

test("a tap keeps a focused text field focused, before and after choosing", () => {
  const input = document.body.appendChild(document.createElement("input"));
  const { popup, trigger, items } = buildMenu("fruit", ["Apple"]);
  input.focus();
  touch("pointerdown", trigger.element, 0, 0);
  trigger.element.click();
  expect(popup.isOpen()).toBe(true);
  expect(document.activeElement).toBe(input);
  items[0]?.element.click();
  expect(popup.isOpen()).toBe(false);
  expect(document.activeElement).toBe(input);
});

test("arrow keys enter the popup from a text field that kept focus", async () => {
  const input = document.body.appendChild(document.createElement("input"));
  const { popup, items } = buildMenu("fruit", ["Apple", "Pear"]);
  input.focus();
  popup.open("program", { focus: "keep" });
  await userEvent.keyboard("{ArrowDown}");
  expect(document.activeElement).toBe(items[0]?.element);
});

test("the popup follows its trigger in a scroll area and closes when it is scrolled away", async () => {
  const area = document.body.appendChild(document.createElement("div"));
  area.style.cssText = "height: 200px; overflow: auto";
  const { popup, trigger, content } = buildMenu("fruit", ["Apple"], area);
  const space = area.appendChild(document.createElement("div"));
  space.style.height = "900px";
  trigger.element.style.marginTop = "100px";
  const gap = () =>
    content.element.getBoundingClientRect().top - trigger.element.getBoundingClientRect().bottom;

  popup.open();
  const before = gap();
  area.scrollTop = 60;
  await nextFrames();
  expect(gap()).toBeCloseTo(before, 0);

  area.scrollTop = 500;
  await vi.waitFor(() => expect(popup.isOpen()).toBe(false));
  expect(area.scrollTop).toBe(500);
});

describe("focus after closing", () => {
  test("goes to the trigger when the focused item was removed while open", async () => {
    const { popup, trigger, items } = buildMenu("fruit", ["Apple", "Pear"]);
    popup.open();
    expect(document.activeElement).toBe(items[0]?.element);
    items[0]?.unmount();
    items[0]?.element.remove();
    expect(document.activeElement).toBe(document.body);

    await userEvent.keyboard("{Escape}");
    expect(popup.isOpen()).toBe(false);
    expect(document.activeElement).toBe(trigger.element);
  });

  test("stays where the user or the page moved it", async () => {
    const input = document.body.appendChild(document.createElement("input"));
    const { popup, items } = buildMenu("fruit", ["Apple", "Pear"]);

    popup.open();
    input.focus();
    expect(popup.isOpen()).toBe(false);
    expect(document.activeElement).toBe(input);

    popup.open("program", { focus: "keep" });
    await userEvent.keyboard("{Escape}");
    expect(popup.isOpen()).toBe(false);
    expect(document.activeElement).toBe(input);

    popup.open();
    items[0]?.unmount();
    items[0]?.element.remove();
    input.focus();
    await userEvent.keyboard("{Escape}");
    expect(popup.isOpen()).toBe(false);
    expect(document.activeElement).toBe(input);
  });

  test("does not go to the trigger if it was never in the popup", async () => {
    const { popup } = buildMenu("fruit", ["Apple"]);
    popup.open("program", { focus: "keep" });
    await userEvent.keyboard("{Escape}");
    expect(popup.isOpen()).toBe(false);
    expect(document.activeElement).toBe(document.body);
  });
});

describe("calling open() and close() while the popup is opening or closing", () => {
  function onToggle(content: { element: Element }, newState: string, run: (event: Event) => void) {
    const listener = (event: Event) => {
      if ((event as ToggleEvent).newState !== newState) return;
      content.element.removeEventListener("beforetoggle", listener);
      run(event);
    };
    content.element.addEventListener("beforetoggle", listener);
  }

  test("close() during opening leaves it closed", () => {
    const running = watchRunning();
    const { popup, content } = buildMenu("fruit", ["Apple"]);
    onToggle(content, "open", () => popup.close("select"));
    popup.open();
    expect({ open: popup.isOpen(), shown: isShown(content), running: running() }).toEqual({
      open: false,
      shown: false,
      running: 0,
    });
    popup.open();
    expect({ open: popup.isOpen(), shown: isShown(content) }).toEqual({ open: true, shown: true });
  });

  test("an opening that the page cancels leaves it closed", () => {
    const running = watchRunning();
    const { popup, content } = buildMenu("fruit", ["Apple"]);
    onToggle(content, "open", (event) => event.preventDefault());
    popup.open();
    expect({ open: popup.isOpen(), shown: isShown(content), running: running() }).toEqual({
      open: false,
      shown: false,
      running: 0,
    });
  });

  test("open() during closing leaves it closed", () => {
    const running = watchRunning();
    const { popup, content } = buildMenu("fruit", ["Apple"]);
    popup.open();
    onToggle(content, "closed", () => popup.open());
    popup.close("select");
    expect({ open: popup.isOpen(), shown: isShown(content), running: running() }).toEqual({
      open: false,
      shown: false,
      running: 0,
    });
  });

  test("open() when the trigger gets focus back opens it again", () => {
    const running = watchRunning();
    const { popup, trigger, content, items } = buildMenu("fruit", ["Apple"]);
    const reopen = () => popup.open();
    trigger.element.addEventListener("focus", reopen);
    popup.open();
    popup.close("escape");
    expect({ open: popup.isOpen(), shown: isShown(content) }).toEqual({ open: true, shown: true });
    expect(document.activeElement).toBe(items[0]?.element);

    trigger.element.removeEventListener("focus", reopen);
    popup.close("escape");
    expect({ open: popup.isOpen(), shown: isShown(content), running: running() }).toEqual({
      open: false,
      shown: false,
      running: 0,
    });
  });

  test.each(["trigger", "content"] as const)("unmounting the %s does not reopen it", (part) => {
    const running = watchRunning();
    const menu = buildMenu("fruit", ["Apple"]);
    const { popup, trigger, content } = menu;
    const reopen = vi.fn(() => popup.open());
    trigger.element.addEventListener("focus", reopen);
    popup.open();
    menu[part].unmount();
    for (const result of reopen.mock.results) expect(result.type).toBe("return");
    expect({ open: popup.isOpen(), shown: isShown(content), running: running() }).toEqual({
      open: false,
      shown: false,
      running: 0,
    });
  });

  test("open() with content that is off the page fails and stays closed", () => {
    const running = watchRunning();
    const { popup, content } = buildMenu("fruit", ["Apple"]);
    content.element.remove();
    expect(() => popup.open()).toThrow();
    expect({ open: popup.isOpen(), running: running() }).toEqual({ open: false, running: 0 });

    document.body.append(content.element);
    popup.open();
    expect({ open: popup.isOpen(), shown: isShown(content) }).toEqual({ open: true, shown: true });
  });
});

test("createPosition works alone and keeps the popup on screen in the corner", async () => {
  const anchor = document.body.appendChild(document.createElement("button"));
  anchor.textContent = "Anchor";
  anchor.style.cssText = "position: fixed; right: 0; bottom: 0";
  const surface = document.body.appendChild(document.createElement("div"));
  surface.textContent = "A line of text that should not wrap";
  surface.style.cssText = "width: max-content; height: 120px";

  const stop = createPosition().start(anchor, surface);
  const box = surface.getBoundingClientRect();
  // Positions are rounded to whole pixels, so allow less than one.
  expect(Math.abs(box.right - (window.innerWidth - 8))).toBeLessThan(1);
  expect(box.bottom).toBeLessThanOrEqual(anchor.getBoundingClientRect().top);

  surface.style.height = "200px";
  await nextFrames();
  expect(surface.getBoundingClientRect().bottom).toBeLessThanOrEqual(
    anchor.getBoundingClientRect().top,
  );
  stop();
});

test("createPosition stays under its anchor where iOS moves fixed elements for the keyboard", async () => {
  // What Safari does with the keyboard up, rebuilt in Chromium: fixed elements
  // start 330px above the visible area, and rects are measured from that area.
  const shifted = document.body.appendChild(document.createElement("div"));
  shifted.style.cssText = "position: fixed; inset: 0; transform: translateY(-330px)";
  const surface = shifted.appendChild(document.createElement("div"));
  surface.style.cssText = "width: 100px; height: 190px";
  const anchor = document.body.appendChild(document.createElement("button"));
  anchor.style.cssText = "display: block; margin-top: 500px; height: 44px";
  document.body.appendChild(document.createElement("div")).style.height = "2000px";
  vi.spyOn(window, "visualViewport", "get").mockImplementation(
    () =>
      ({
        offsetLeft: 0,
        offsetTop: 330,
        pageLeft: window.scrollX,
        pageTop: window.scrollY,
        width: 390,
        height: 384,
      }) as VisualViewport,
  );
  const onAnchorHidden = vi.fn();
  const gap = () => surface.getBoundingClientRect().top - anchor.getBoundingClientRect().bottom;

  window.scrollTo(0, 400);
  const stop = createPosition({ onAnchorHidden }).start(anchor, surface);
  try {
    expect(Math.abs(gap() - 4)).toBeLessThan(1);
    window.scrollBy(0, 50);
    await nextFrames();
    expect(Math.abs(gap() - 4)).toBeLessThan(1);

    // Above the visible area but not above the layout viewport.
    window.scrollBy(0, 200);
    await nextFrames();
    expect(onAnchorHidden).not.toHaveBeenCalled();
    window.scrollBy(0, 400);
    await nextFrames();
    expect(onAnchorHidden).toHaveBeenCalled();
  } finally {
    stop();
    vi.restoreAllMocks();
  }
});
