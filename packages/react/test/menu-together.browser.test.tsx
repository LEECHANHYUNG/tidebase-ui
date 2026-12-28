import { Banner, Tabs, TabsList, TabsPanel, TabsTab } from "@tidebase-ui/react";
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuItem,
  MenuSub,
  MenuSubTrigger,
  MenuTrigger,
} from "@tidebase-ui/react/experimental";
import { type ReactNode, useState } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { expectAccessible } from "./axe.ts";
import { MainTabs } from "./fixture.tsx";
import { TAB } from "./keys.ts";
import { container, render, watchProblems } from "./render.tsx";

// What only goes wrong when a menu is in or next to tabs or a banner.

const nothing = () => {};
const wait = (time = 60) => new Promise((done) => setTimeout(done, time));
const said = () => document.querySelector("[data-tide-announcer]")?.textContent ?? "";
const trigger = () => page.getByRole("button", { name: "Edit", exact: true });
const menu = () => page.getByRole("menu", { name: "Edit" });
const item = (name: string) => page.getByRole("menuitem", { name });
const tab = (name: string) => page.getByRole("tab", { name, exact: true });
const chosen = () => container.querySelector('[role=tab][aria-selected="true"]')?.textContent;
const fadedIn = () => Promise.all(document.getAnimations().map((it) => it.finished));
const focused = () => document.activeElement as HTMLElement;
const focus = (locator: { element(): Element }) => (locator.element() as HTMLElement).focus();
const isGone = () => expect.poll(() => document.querySelector(":popover-open")).toBe(null);

let problems: ReturnType<typeof watchProblems>;
beforeEach(() => {
  document.body.style.margin = "0";
  problems = watchProblems();
});
afterEach(() => {
  expect(problems).toEqual([]);
  document.body.removeAttribute("style");
  document.querySelector("[data-tide-announcer]")?.remove();
  window.scrollTo(0, 0);
});

const EditMenu = ({
  onSelect = nothing,
  children,
}: {
  onSelect?: () => void;
  children?: ReactNode;
}) => (
  <Menu>
    <MenuTrigger>Edit</MenuTrigger>
    <MenuContent>
      <MenuItem onSelect={onSelect}>Copy</MenuItem>
      <MenuSub>
        <MenuSubTrigger>Move</MenuSubTrigger>
        <MenuContent>
          <MenuItem onSelect={nothing}>Up</MenuItem>
          <MenuItem onSelect={nothing}>Down</MenuItem>
        </MenuContent>
      </MenuSub>
      {children}
    </MenuContent>
  </Menu>
);

describe("a menu in the content of a tab", () => {
  const onValueChange = vi.fn();
  beforeEach(() => void onValueChange.mockClear());

  const Views = ({
    value,
    keepMounted = false,
    orientation = "horizontal",
    children = <EditMenu />,
  }: {
    value?: string;
    keepMounted?: boolean;
    orientation?: "horizontal" | "vertical";
    children?: ReactNode;
  }) => (
    <Tabs
      {...(value === undefined ? { defaultValue: "b" } : { value })}
      onValueChange={onValueChange}
      orientation={orientation}
    >
      <TabsList aria-label="Views">
        <TabsTab value="a">A</TabsTab>
        <TabsTab value="b">B</TabsTab>
        <TabsTab value="c">C</TabsTab>
      </TabsList>
      {["a", "b", "c"].map((it) => (
        <TabsPanel key={it} value={it} keepMounted={keepMounted}>
          {it === "b" ? children : it}
        </TabsPanel>
      ))}
    </Tabs>
  );

  test.each(["horizontal", "vertical"] as const)(
    "the arrow keys stay in the menu, next to %s tabs",
    async (orientation) => {
      render(<Views orientation={orientation} />);
      await expect.element(trigger()).toBeVisible();
      focus(trigger());
      await userEvent.keyboard("{ArrowDown}");
      await expect.element(item("Copy")).toHaveFocus();
      await userEvent.keyboard("{ArrowLeft}{ArrowRight}{ArrowDown}");
      await expect.element(item("Move")).toHaveFocus();
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(item("Up")).toHaveFocus();
      await userEvent.keyboard("{ArrowDown}{End}{Home}{ArrowLeft}");
      await expect.element(item("Move")).toHaveFocus();
      await userEvent.keyboard("{Escape}");
      await expect.element(trigger()).toHaveFocus();
      // On the button they belong to the page and to the menu, not to the tabs.
      await userEvent.keyboard("{ArrowRight}{ArrowLeft}");
      await expect.element(trigger()).toHaveFocus();
      expect(chosen()).toBe("B");
      expect(onValueChange).not.toHaveBeenCalled();
      await expectAccessible(container);
    },
  );

  test("the tabs hear them again once the menu is closed and focus is back on a tab", async () => {
    render(<Views />);
    await expect.element(trigger()).toBeVisible();
    focus(trigger());
    await userEvent.keyboard("{Enter}");
    await expect.element(item("Copy")).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await userEvent.keyboard(`{Shift>}${TAB}{/Shift}`);
    await expect.element(tab("B")).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(chosen()).toBe("C");
    expect(focused().textContent).toBe("C");
  });

  test.each([false, true])(
    "one press on another tab closes it and chooses that, keepMounted %s",
    async (keepMounted) => {
      render(<Views keepMounted={keepMounted} />);
      await userEvent.click(trigger());
      await expect.element(menu()).toBeVisible();
      await userEvent.click(tab("C"));
      await isGone();
      expect(chosen()).toBe("C");
      expect(onValueChange.mock.calls).toEqual([["c"]]);
      await userEvent.click(tab("B"));
      await expect.element(trigger()).toBeVisible();
      await wait();
      expect(menu().query()).toBe(null);
    },
  );

  test.each([false, true])(
    "the address shows another tab while it is open, keepMounted %s",
    async (keepMounted) => {
      const onPress = vi.fn();
      const ui = (value: string) => (
        <>
          <button type="button" onClick={onPress}>
            Outside
          </button>
          <Views value={value} keepMounted={keepMounted} />
        </>
      );
      render(ui("b"));
      await expect.element(trigger()).toBeVisible();
      focus(trigger());
      await userEvent.keyboard("{Enter}");
      await expect.element(item("Copy")).toHaveFocus();
      await userEvent.keyboard("{ArrowDown}{ArrowRight}");
      await expect.element(item("Up")).toHaveFocus();
      render(ui("c"));
      await isGone();
      expect(chosen()).toBe("C");
      // Nothing is left over that would take a press or a key.
      await userEvent.click(page.getByRole("button", { name: "Outside" }));
      expect(onPress).toHaveBeenCalledOnce();
      render(ui("b"));
      await expect.element(trigger()).toBeVisible();
      await wait(150);
      expect(menu().query()).toBe(null);
      await userEvent.click(trigger());
      await expect.element(menu()).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await isGone();
    },
  );
});

describe("a menu right above the tabs at the bottom", () => {
  const Screen = ({ rows, children }: { rows: number; children: ReactNode }) => (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100dvh" }}>
      <main>
        {Array.from({ length: rows }, (_, index) => `row ${index + 1}`).map((name) => (
          <p key={name} style={{ height: 40, margin: 0 }}>
            {name}
          </p>
        ))}
        {children}
      </main>
      <MainTabs />
    </div>
  );
  const bar = () => container.querySelector("nav ul")!.getBoundingClientRect();
  const boxOf = (locator: { element(): Element }) => locator.element().getBoundingClientRect();

  test("a long one opens upwards, all of it on the screen, and over nothing it belongs to", async () => {
    render(
      <Screen rows={30}>
        <EditMenu>
          <MenuItem onSelect={nothing}>Rename</MenuItem>
          <MenuItem onSelect={nothing}>Delete</MenuItem>
        </EditMenu>
      </Screen>,
    );
    await expect.element(trigger()).toBeVisible();
    // The browser stops above the bar.
    window.scrollTo(0, 0);
    focus(trigger());
    await wait();
    expect(boxOf(trigger()).bottom).toBeLessThanOrEqual(bar().top);
    await userEvent.keyboard("{Enter}");
    await expect.element(item("Copy")).toHaveFocus();
    await fadedIn();
    expect(boxOf(menu()).bottom).toBeLessThanOrEqual(boxOf(trigger()).top);
    expect(boxOf(menu()).top).toBeGreaterThanOrEqual(0);
    const { scrollY } = window;
    await userEvent.keyboard("{Escape}");
    await expect.element(trigger()).toHaveFocus();
    await wait();
    expect(window.scrollY).toBe(scrollY);
    await expectAccessible(container);
  });

  test("a short one that opens over the bar can be pressed there", async () => {
    const onSelect = vi.fn();
    render(
      <Screen rows={30}>
        <Menu>
          <MenuTrigger>Edit</MenuTrigger>
          <MenuContent>
            <MenuItem onSelect={onSelect}>Copy</MenuItem>
          </MenuContent>
        </Menu>
      </Screen>,
    );
    await expect.element(trigger()).toBeVisible();
    window.scrollTo(0, document.documentElement.scrollHeight);
    await wait();
    await userEvent.click(trigger());
    await expect.element(menu()).toBeVisible();
    await fadedIn();
    const box = boxOf(item("Copy"));
    expect(box.top).toBeGreaterThanOrEqual(0);
    expect(box.bottom).toBeLessThanOrEqual(innerHeight);
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    expect(item("Copy").element().contains(hit)).toBe(true);
    await userEvent.click(item("Copy"));
    expect(onSelect).toHaveBeenCalledOnce();
    await isGone();
  });

  test("a press on the bar closes the menu", async () => {
    render(
      <Screen rows={3}>
        <EditMenu />
      </Screen>,
    );
    await userEvent.click(trigger());
    await expect.element(menu()).toBeVisible();
    const link = container.querySelector<HTMLElement>("nav a")!;
    link.addEventListener("click", (event) => event.preventDefault());
    await userEvent.click(link);
    await isGone();
  });
});

describe("a banner that appears after something was chosen", () => {
  function Screen({ tone, stays = false }: { tone: "success" | "danger"; stays?: boolean }) {
    const [count, setCount] = useState(0);
    return (
      <>
        {count > 0 && <Banner tone={tone}>Done</Banner>}
        <Menu>
          <MenuTrigger>Edit</MenuTrigger>
          <MenuContent>
            {stays ? (
              <MenuCheckboxItem checked={count > 0} onCheckedChange={() => setCount(1)}>
                Weekend
              </MenuCheckboxItem>
            ) : (
              <MenuItem onSelect={() => setCount(1)}>Copy</MenuItem>
            )}
          </MenuContent>
        </Menu>
      </>
    );
  }

  test.each(["success", "danger"] as const)(
    "%s: it is told, and focus is on the button",
    async (tone) => {
      render(<Screen tone={tone} />);
      await expect.element(trigger()).toBeVisible();
      await wait();
      focus(trigger());
      await userEvent.keyboard("{Enter}");
      await expect.element(item("Copy")).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      if (tone === "danger") await expect.element(page.getByRole("alert")).toBeVisible();
      else await expect.poll(said).toBe("Success Done");
      await isGone();
      await wait();
      await expect.element(trigger()).toHaveFocus();
      await expectAccessible(container);
    },
  );

  test("a menu that stays open moves along with its button, and keeps focus", async () => {
    render(<Screen tone="success" stays />);
    await expect.element(trigger()).toBeVisible();
    await wait();
    focus(trigger());
    await userEvent.keyboard("{Enter}");
    const weekend = page.getByRole("menuitemcheckbox", { name: "Weekend" });
    await expect.element(weekend).toHaveFocus();
    await fadedIn();
    const gap = () =>
      menu().element().getBoundingClientRect().top -
      trigger().element().getBoundingClientRect().bottom;
    const before = gap();
    const { top } = trigger().element().getBoundingClientRect();
    await userEvent.keyboard(" ");
    await expect.poll(said).toBe("Success Done");
    await wait();
    expect(trigger().element().getBoundingClientRect().top).toBeGreaterThan(top + 20);
    expect(gap()).toBeCloseTo(before, 0);
    await expect.element(weekend).toHaveFocus();
  });
});

describe("a menu button in a banner or next to it", () => {
  function InBanner({ isControlled = false }: { isControlled?: boolean }) {
    const [isShown, setShown] = useState(true);
    const [isOpen, setOpen] = useState(false);
    return (
      <>
        <Banner open={isShown} onOpenChange={setShown}>
          News
          <Menu {...(isControlled && { open: isOpen, onOpenChange: setOpen })}>
            <MenuTrigger>Edit</MenuTrigger>
            <MenuContent>
              <MenuItem onSelect={nothing}>Copy</MenuItem>
              <MenuItem onSelect={() => setShown(false)}>Hide</MenuItem>
            </MenuContent>
          </Menu>
        </Banner>
        <p>After</p>
        <button type="button">Next</button>
      </>
    );
  }

  test.each([false, true])(
    "choosing something else brings focus back into the banner, controlled %s",
    async (isControlled) => {
      render(<InBanner isControlled={isControlled} />);
      await expect.element(trigger()).toBeVisible();
      focus(trigger());
      await userEvent.keyboard("{Enter}");
      await expect.element(item("Copy")).toHaveFocus();
      await fadedIn();
      await expectAccessible(container);
      await userEvent.keyboard("{Enter}");
      await isGone();
      await wait();
      await expect.element(trigger()).toHaveFocus();
    },
  );

  test.each([false, true])(
    "an item that takes the banner away lets focus go on after it, controlled %s",
    async (isControlled) => {
      render(<InBanner isControlled={isControlled} />);
      await expect.element(trigger()).toBeVisible();
      focus(trigger());
      await userEvent.keyboard("{ArrowUp}");
      await expect.element(item("Hide")).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.poll(() => trigger().query()).toBe(null);
      await wait(600);
      expect(focused().textContent).toBe("After");
      await userEvent.keyboard(TAB);
      expect(focused().textContent).toBe("Next");
    },
  );

  test("the product takes the banner away while the menu in it is open", async () => {
    const ui = (open: boolean) => (
      <>
        <Banner open={open}>
          News <EditMenu />
        </Banner>
        <p>After</p>
      </>
    );
    render(ui(true));
    await expect.element(trigger()).toBeVisible();
    focus(trigger());
    await userEvent.keyboard("{Enter}");
    await expect.element(item("Copy")).toHaveFocus();
    render(ui(false));
    await expect.poll(() => focused().textContent).toBe("After");
    await isGone();
  });

  test("a banner that closes next to it opens nothing, and Tab goes to the button", async () => {
    render(
      <>
        <Banner>News</Banner>
        <EditMenu />
        <p>After</p>
      </>,
    );
    await expect.element(trigger()).toBeVisible();
    focus(page.getByRole("button", { name: "Close" }));
    await userEvent.keyboard("{Enter}");
    await expect.poll(() => page.getByRole("button", { name: "Close" }).query()).toBe(null);
    await wait();
    expect(focused().localName).not.toBe("body");
    expect(menu().query()).toBe(null);
    await userEvent.keyboard("{ArrowDown}");
    await wait();
    expect(menu().query()).toBe(null);
  });

  test("the menu closes after a banner next to it is gone: focus is on the button", async () => {
    function Screen() {
      const [isShown, setShown] = useState(true);
      return (
        <>
          <Banner open={isShown} onOpenChange={setShown}>
            News
          </Banner>
          <EditMenu onSelect={() => setShown(false)} />
        </>
      );
    }
    render(<Screen />);
    await expect.element(trigger()).toBeVisible();
    focus(trigger());
    await userEvent.keyboard("{Enter}");
    await expect.element(item("Copy")).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect.poll(() => page.getByRole("button", { name: "Close" }).query()).toBe(null);
    await wait();
    await expect.element(trigger()).toHaveFocus();
  });
});
