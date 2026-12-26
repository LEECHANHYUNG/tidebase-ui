import { Menu, MenuContent, MenuItem, MenuTrigger } from "@tidebase-ui/react/experimental";
import { useState } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import { createRovingFocus } from "../src/behaviors/index.ts";
import { createReactParts } from "../src/create-react-parts.tsx";
import { TwoMenus } from "./fixture.tsx";
import { SHIFT_TAB, TAB } from "./keys.ts";
import { container, hydrateFully, render, watchProblems } from "./render.tsx";
import { watchRunning } from "./running.ts";

const trigger = (name: string) => page.getByRole("button", { name });
const menu = (name: string) => page.getByRole("menu", { name });
const item = (name: string) => page.getByRole("menuitem", { name });

describe("keyboard", () => {
  const onAction = vi.fn<(action: string) => void>();

  beforeEach(async () => {
    onAction.mockClear();
    render(<TwoMenus onAction={onAction} />);
    await expect.element(trigger("Edit")).toBeVisible();
    (trigger("Edit").element() as HTMLElement).focus();
  });

  test.each(["{Enter}", " ", "{ArrowDown}"])("%j opens the menu on the first item", async (key) => {
    await userEvent.keyboard(key);
    await expect.element(menu("Edit")).toBeVisible();
    await expect.element(item("Edit one")).toHaveFocus();
  });

  test("ArrowUp opens the menu on the last item", async () => {
    await userEvent.keyboard("{ArrowUp}");
    await expect.element(item("Edit three")).toHaveFocus();
  });

  test("ArrowDown and ArrowUp move and wrap, Home and End jump", async () => {
    await userEvent.keyboard("{Enter}{ArrowDown}");
    await expect.element(item("Edit two")).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await expect.element(item("Edit one")).toHaveFocus();
    await userEvent.keyboard("{ArrowUp}");
    await expect.element(item("Edit three")).toHaveFocus();
    await userEvent.keyboard("{Home}");
    await expect.element(item("Edit one")).toHaveFocus();
    await userEvent.keyboard("{End}");
    await expect.element(item("Edit three")).toHaveFocus();
  });

  test.each(["{Enter}", " "])("%j runs the item once, closes, and returns focus", async (key) => {
    await userEvent.keyboard("{Enter}{ArrowDown}");
    await userEvent.keyboard(key);
    expect(onAction.mock.calls).toEqual([["Edit two"]]);
    await expect.element(menu("Edit")).not.toBeInTheDocument();
    await expect.element(trigger("Edit")).toHaveFocus();
  });

  test("Escape closes without running anything and returns focus", async () => {
    await userEvent.keyboard("{Enter}{Escape}");
    await expect.element(menu("Edit")).not.toBeInTheDocument();
    await expect.element(trigger("Edit")).toHaveFocus();
    expect(onAction).not.toHaveBeenCalled();
  });

  test("Tab closes and leaves the menu in both directions", async () => {
    await userEvent.keyboard(`{Enter}${TAB}`);
    await expect.element(menu("Edit")).not.toBeInTheDocument();
    await expect.element(trigger("Sort")).toHaveFocus();

    (trigger("Edit").element() as HTMLElement).focus();
    await userEvent.keyboard(`{Enter}${SHIFT_TAB}`);
    await expect.element(menu("Edit")).not.toBeInTheDocument();
    await expect.element(page.getByRole("link", { name: "Before" })).toHaveFocus();
  });
});

test("pressing outside closes the menu", async () => {
  render(<TwoMenus />);
  await trigger("Edit").click();
  await expect.element(menu("Edit")).toBeVisible();
  await page.elementLocator(document.documentElement).click({ position: { x: 380, y: 600 } });
  await expect.element(menu("Edit")).not.toBeInTheDocument();
});

test.each([10, 36])(
  "pressing a button in a list presses that button while the trigger is hidden by %ipx",
  async (hidden) => {
    const pressed = vi.fn<(row: number) => void>();
    render(
      <>
        <div style={{ height: 300 }} />
        <Menu>
          <MenuTrigger style={{ display: "block", height: 44 }}>Filter</MenuTrigger>
          <MenuContent>
            <MenuItem onSelect={() => {}}>All</MenuItem>
          </MenuContent>
        </Menu>
        {Array.from({ length: 30 }, (_, row) => (
          <button key={row} style={{ display: "block", height: 44 }} onClick={() => pressed(row)}>
            {`Delete ${row}`}
          </button>
        ))}
      </>,
    );
    await trigger("Filter").click();
    await expect.element(menu("Filter")).toBeVisible();
    const top = trigger("Filter").element().getBoundingClientRect().top + window.scrollY;
    window.scrollTo(0, top + hidden);
    const scrolled = window.scrollY;

    try {
      // Near the top edge of the row, where a small jump already hits the one above.
      await page.getByRole("button", { name: "Delete 6" }).click({ position: { x: 20, y: 4 } });
      await expect.element(menu("Filter")).not.toBeInTheDocument();
      expect(pressed.mock.calls).toEqual([[6]]);
      expect(window.scrollY).toBe(scrolled);
    } finally {
      window.scrollTo(0, 0);
    }
  },
);

test("a menu that the browser hides because its row moved is closed, and one press reopens it", async () => {
  const running = watchRunning();
  let reorder = (_names: string[]) => {};
  function Rows() {
    const [names, setNames] = useState(["A", "B", "C"]);
    reorder = setNames;
    return names.map((name) => (
      <div key={name}>
        <Menu>
          <MenuTrigger>{name}</MenuTrigger>
          <MenuContent>
            <MenuItem onSelect={() => {}}>{`${name} item`}</MenuItem>
          </MenuContent>
        </Menu>
      </div>
    ));
  }
  render(<Rows />);
  await trigger("A").click();
  await expect.element(menu("A")).toBeVisible();
  expect(running()).toBeGreaterThan(0);

  reorder(["C", "A", "B"]);
  await expect.element(menu("A")).not.toBeInTheDocument();
  await expect.element(trigger("A")).toHaveAttribute("aria-expanded", "false");
  expect(running()).toBe(0);
  await expect.element(trigger("A")).toHaveFocus();

  await trigger("A").click();
  await expect.element(menu("A")).toBeVisible();
});

describe("onClick on the trigger", () => {
  const onClick = vi.fn();
  const onSelect = vi.fn();

  beforeEach(async () => {
    onClick.mockClear();
    onSelect.mockClear();
    render(
      <Menu>
        <MenuTrigger onClick={onClick}>Edit</MenuTrigger>
        <MenuContent>
          <MenuItem onSelect={onSelect}>One</MenuItem>
        </MenuContent>
      </Menu>,
    );
    await expect.element(trigger("Edit")).toBeVisible();
    (trigger("Edit").element() as HTMLElement).focus();
  });

  test.each([
    ["mouse", () => trigger("Edit").click()],
    [
      "a finger",
      () => {
        const button = trigger("Edit").element() as HTMLElement;
        for (const type of ["pointerdown", "pointerup"]) {
          button.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: "touch" }));
        }
        button.click();
      },
    ],
    ["Enter", () => userEvent.keyboard("{Enter}")],
    ["Space", () => userEvent.keyboard("[Space]")],
    ["held Enter", () => userEvent.keyboard("{Enter>5/}")],
    ["held Space", () => userEvent.keyboard("[Space>5/]")],
  ])("%s runs it once and opens the menu", async (_name, press) => {
    await press();
    await expect.element(menu("Edit")).toBeVisible();
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onSelect).not.toHaveBeenCalled();
  });

  test.each(["{ArrowDown}", "{ArrowUp}"])("%s opens the menu without it", async (key) => {
    await userEvent.keyboard(key);
    await expect.element(menu("Edit")).toBeVisible();
    expect(onClick).not.toHaveBeenCalled();
  });

  test.each(["{Enter>5/}", "[Space>5/]"])(
    "%s held on an item neither runs it nor reopens the menu",
    async (keys) => {
      await userEvent.keyboard("{ArrowDown}");
      await expect.element(item("One")).toHaveFocus();
      await userEvent.keyboard(keys);
      expect(onSelect).toHaveBeenCalledTimes(1);
      expect(onClick).not.toHaveBeenCalled();
      await expect.element(menu("Edit")).not.toBeInTheDocument();
      await expect.element(trigger("Edit")).toHaveFocus();
    },
  );
});

test("opening one menu closes the other, and nothing gets mixed up", async () => {
  const onAction = vi.fn<(action: string) => void>();
  render(<TwoMenus onAction={onAction} />);
  await trigger("Edit").click();
  await expect.element(menu("Edit")).toBeVisible();
  await expect.element(trigger("Sort")).toHaveAttribute("aria-expanded", "false");

  await trigger("Sort").click();
  await expect.element(menu("Sort")).toBeVisible();
  await expect.element(menu("Edit")).not.toBeInTheDocument();
  await expect.element(trigger("Edit")).toHaveAttribute("aria-expanded", "false");
  await expect.element(item("Sort one")).toHaveFocus();

  await userEvent.keyboard("{ArrowDown}{Enter}");
  expect(onAction.mock.calls).toEqual([["Sort two"]]);
  await expect.element(trigger("Sort")).toHaveFocus();

  const ids = [...document.querySelectorAll("[id]")].map((element) => element.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const button of document.querySelectorAll("button")) {
    const content = document.getElementById(button.getAttribute("aria-controls") ?? "");
    expect(content?.getAttribute("aria-labelledby")).toBe(button.id);
  }
});

test("a new ref on every render does not close the open menu", async () => {
  function Rerendering() {
    const [count, setCount] = useState(0);
    return (
      <Menu>
        <MenuTrigger ref={() => {}}>Count {count}</MenuTrigger>
        <MenuContent ref={() => {}} onPointerMove={() => setCount((value) => value + 1)}>
          <MenuItem onSelect={() => {}}>Item</MenuItem>
        </MenuContent>
      </Menu>
    );
  }
  render(<Rerendering />);
  await page.getByRole("button").click();
  await item("Item").hover();
  await expect.element(page.getByRole("button")).not.toHaveTextContent("Count 0");
  await expect.element(page.getByRole("menu")).toBeVisible();
});

test("an action that moves focus keeps it", async () => {
  render(
    <>
      <input aria-label="Name" />
      <Menu>
        <MenuTrigger>Edit</MenuTrigger>
        <MenuContent>
          <MenuItem onSelect={() => document.querySelector("input")?.focus()}>Rename</MenuItem>
        </MenuContent>
      </Menu>
    </>,
  );
  await trigger("Edit").click();
  await item("Rename").click();
  await expect.element(page.getByRole("textbox")).toHaveFocus();
});

test("parts read their attributes again whenever the behavior notifies", async () => {
  const listeners = new Set<() => void>();
  let active = "first";
  const list = createReactParts("List", () => ({
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    parts: { box: { attributes: () => ({ "aria-label": active }), mount: () => () => {} } },
  }));
  const Box = list.part("box", "button");
  render(
    <list.Root>
      <Box />
    </list.Root>,
  );
  await expect.element(trigger("first")).toBeVisible();
  active = "second";
  for (const listener of listeners) listener();
  await expect.element(trigger("second")).toBeVisible();
});

describe("server rendering", () => {
  async function hydrateAndOpen(html: string) {
    const problems = await hydrateFully(html, <TwoMenus />);
    // Once: a second click would close the menu, and hide that the first did nothing.
    await trigger("Edit").click();
    await expect.element(trigger("Edit")).toHaveAttribute("aria-expanded", "true");
    return problems;
  }

  test("hydrates without a warning, keeps the server's ids, and then works", async () => {
    const html = await commands.renderOnServer("menus");
    expect(html).not.toContain("style=");
    expect(html).not.toContain("<style");
    const serverIds = [...html.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
    expect(serverIds).toHaveLength(4);

    const styles = document.querySelectorAll("style").length;
    expect(await hydrateAndOpen(html)).toEqual([]);
    await expect.element(item("Edit one")).toHaveFocus();
    expect([...container.querySelectorAll("[id]")].map((element) => element.id)).toEqual(serverIds);
    expect(document.querySelectorAll("style").length).toBe(styles);
  });

  test("the check above does notice a mismatch", async () => {
    const html = await commands.renderOnServer("menus");
    expect(await hydrateAndOpen(html.replace("Edit one", "Edit uno"))).not.toEqual([]);
  });
});

describe("warnings about the arrow keys", () => {
  const settle = () => new Promise((done) => setTimeout(done, 50));

  test("none for a menu that opens, closes, loses items and goes away", async () => {
    const problems = watchProblems();
    const menus = (names: string[]) => (
      <>
        {names.map((name) => (
          <Menu key={name}>
            <MenuTrigger>{name}</MenuTrigger>
            <MenuContent>
              {names.map((it) => (
                <MenuItem key={it} onSelect={() => {}}>{`${name} ${it}`}</MenuItem>
              ))}
            </MenuContent>
          </Menu>
        ))}
      </>
    );
    render(menus(["A", "B"]));
    await trigger("A").click();
    await expect.element(item("A B")).toBeVisible();
    render(menus(["A"]));
    await expect.element(item("A B")).not.toBeInTheDocument();
    await settle();
    await userEvent.keyboard("{Escape}");
    render(null);
    await settle();
    expect(problems).toEqual([]);
  });

  test("tabs of a product, with the part that listens and without it", async () => {
    const tabs = createReactParts("Tabs", () => {
      const roving = createRovingFocus({ itemRole: "tab", keys: "horizontal" });
      return {
        parts: {
          list: {
            attributes: () => ({ role: "tablist" }),
            mount: (it) => roving.mountContainer(it),
          },
          item: roving.item,
        },
        subscribe: roving.subscribe,
      };
    });
    const [List, Tab] = [tabs.part("list", "div"), tabs.part("item", "button")];
    const items = ["a", "b"].map((value) => (
      <Tab key={value} options={{ value }}>
        {value}
      </Tab>
    ));
    const problems = watchProblems();
    render(
      <tabs.Root>
        <List>{items}</List>
      </tabs.Root>,
    );
    await expect.element(page.getByRole("tab", { name: "a" })).toBeVisible();
    await settle();
    expect(problems).toEqual([]);
    render(
      <tabs.Root key="forgotten">
        <div role="tablist">{items}</div>
      </tabs.Root>,
    );
    await expect.poll(() => String(problems)).toContain("`mountContainer` was not called");
    await settle();
    expect(problems).toHaveLength(1);
  });
});
