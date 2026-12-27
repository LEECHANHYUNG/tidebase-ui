import { Button, IconButton, Switch } from "@tidebase-ui/react";
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuEmpty,
  MenuGroup,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubTrigger,
  MenuTrigger,
} from "@tidebase-ui/react/experimental";
import { Ellipsis } from "lucide-react";
import { Activity, type ComponentProps, lazy, type ReactElement, Suspense, useState } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, test, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { expectAccessible } from "./axe.ts";
import { WholeMenu } from "./fixture.tsx";
import { TAB } from "./keys.ts";
import { container, hydrateFully, render, watchProblems } from "./render.tsx";

const trigger = (name = "Edit") => page.getByRole("button", { name });
const menu = (name = "Edit") => page.getByRole("menu", { name });
const item = (name: string) => page.getByRole("menuitem", { name });
const settle = (ms = 50) => new Promise((done) => setTimeout(done, ms));
const focus = (locator: { element(): Element }) => (locator.element() as HTMLElement).focus();

async function show(ui: ReactElement, name = "Edit") {
  render(<main>{ui}</main>);
  await expect.element(trigger(name)).toBeVisible();
}

/** While it fades in, its colors are not the ones that it has in the end. */
const fadedIn = () => Promise.all(document.getAnimations().map((it) => it.finished));

/** Taps with a finger, as far as the page can tell. */
function tap(locator: { element(): Element }) {
  const element = locator.element() as HTMLElement;
  for (const type of ["pointerdown", "pointerup"]) {
    element.dispatchEvent(
      new PointerEvent(type, { bubbles: true, isPrimary: true, pointerType: "touch" }),
    );
  }
  element.click();
}

describe("MenuTrigger with render", () => {
  const more = (button: Partial<ComponentProps<typeof IconButton>> = {}) => (
    <Menu>
      <MenuTrigger
        render={
          <IconButton label="More" {...button}>
            <Ellipsis />
          </IconButton>
        }
      />
      <MenuContent>
        <MenuItem onSelect={() => {}}>Copy</MenuItem>
      </MenuContent>
    </Menu>
  );

  test("the label of an <IconButton> names the button and the menu", async () => {
    const problems = watchProblems();
    await show(more(), "More");
    await trigger("More").click();
    await expect.element(menu("More")).toBeVisible();
    expect(trigger("More").element().localName).toBe("button");
    await fadedIn();
    await expectAccessible(document.body);
    expect(problems).toEqual([]);
  });

  test("a <Button> keeps its own handlers, classes and refs", async () => {
    const calls: string[] = [];
    const refs: unknown[] = [];
    await show(
      <Menu>
        <MenuTrigger
          className="mine"
          ref={(it) => void refs.push(it)}
          onClick={() => calls.push("trigger")}
          render={
            <Button
              className="yours"
              ref={(it) => void refs.push(it)}
              onClick={() => calls.push("button")}
            />
          }
        >
          Edit
        </MenuTrigger>
        <MenuContent>
          <MenuItem onSelect={() => {}}>Copy</MenuItem>
        </MenuContent>
      </Menu>,
    );
    await trigger().click();
    await expect.element(menu()).toBeVisible();
    expect(calls.toSorted()).toEqual(["button", "trigger"]);
    expect([...trigger().element().classList]).toEqual(expect.arrayContaining(["mine", "yours"]));
    expect(refs.filter((it) => it === trigger().element()).length).toBeGreaterThanOrEqual(2);
  });

  test.each(["disabled", "pending"])("does not open while it is %s", async (state) => {
    await show(more({ [state]: true }), "More");
    const button = trigger("More").element() as HTMLElement;
    button.click();
    await trigger("More").click({ force: true });
    button.focus();
    for (const key of ["{Enter}", " ", "{ArrowDown}", "{ArrowUp}"]) await userEvent.keyboard(key);
    // With `disabled` it cannot even have focus, so this brings the keys there anyway.
    for (const key of ["Enter", " ", "ArrowDown", "ArrowUp"]) {
      button.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    }
    await settle();
    expect(button.getAttribute("aria-expanded")).toBe("false");

    render(<main>{more()}</main>);
    await trigger("More").click();
    await expect.element(menu("More")).toBeVisible();
  });

  test("an element that comes later, as from a server component", async () => {
    const Late = lazy(async () => ({ default: IconButton }));
    const element = lazy(async () => ({
      default: (
        <Late label="More">
          <Ellipsis />
        </Late>
      ) as never,
    })) as unknown as ReactElement;
    await show(
      <Suspense>
        <Menu>
          <MenuTrigger render={element} />
          <MenuContent>
            <MenuItem onSelect={() => {}}>Copy</MenuItem>
          </MenuContent>
        </Menu>
      </Suspense>,
      "More",
    );
    await trigger("More").click();
    await expect.element(menu("More")).toBeVisible();
  });

  test("something else than a <button> does not work, and says so", async () => {
    const problems = watchProblems();
    render(
      <Menu>
        <MenuTrigger render={<a href="#edit">Edit</a>} />
        <MenuContent>
          <MenuItem onSelect={() => {}}>Copy</MenuItem>
        </MenuContent>
      </Menu>,
    );
    const link = page.getByText("Edit");
    await link.click();
    await settle();
    expect(link.element().getAttribute("aria-expanded")).toBe("false");
    expect(String(problems)).toContain("<MenuTrigger render>: the element has to be a <button>");
  });

  test("another button in its place opens the menu as well", async () => {
    const One = (props: object) => <button {...props} />;
    const Two = (props: object) => <button {...props} data-two="" />;
    const ui = (Which: typeof One) => (
      <Menu>
        <MenuTrigger render={<Which />}>Edit</MenuTrigger>
        <MenuContent>
          <MenuItem onSelect={() => {}}>Copy</MenuItem>
        </MenuContent>
      </Menu>
    );
    await show(ui(One));
    render(<main>{ui(Two)}</main>);
    await expect.element(trigger()).toHaveAttribute("data-two");
    await trigger().click();
    await expect.element(menu()).toBeVisible();
  });
});

describe("a link in the menu", () => {
  const followed: { ctrl: boolean; button: number }[] = [];
  /** Stands in for the router: notes what the browser would follow, and stays here. */
  const follow = (event: MouseEvent) => {
    if (!event.defaultPrevented && (event.target as Element).closest("a")) {
      followed.push({ ctrl: event.ctrlKey, button: event.button });
    }
    event.preventDefault();
  };
  const onSelect = vi.fn();
  const ui = (disabled = false) => (
    <Menu>
      <MenuTrigger>Edit</MenuTrigger>
      <MenuContent>
        <MenuItem
          disabled={disabled}
          onSelect={onSelect}
          render={<a href="#settings">Settings</a>}
        />
        <MenuItem render={<a href="#help" />}>Help</MenuItem>
      </MenuContent>
    </Menu>
  );

  afterEach(() => {
    followed.length = 0;
    onSelect.mockClear();
    window.removeEventListener("click", follow);
    window.removeEventListener("auxclick", follow);
  });

  async function openLinks(disabled = false) {
    window.addEventListener("click", follow);
    window.addEventListener("auxclick", follow);
    await show(ui(disabled));
    focus(trigger());
    await userEvent.keyboard("{Enter}");
    await expect.element(item("Settings")).toHaveFocus();
    expect(item("Settings").element().matches("a[href='#settings']")).toBe(true);
  }

  test.each(["{Enter}", " "])("%j follows it once, and closes the menu", async (key) => {
    await openLinks();
    await userEvent.keyboard(key);
    expect(followed).toEqual([{ ctrl: false, button: 0 }]);
    expect(onSelect).toHaveBeenCalledTimes(1);
    await expect.element(trigger()).toHaveFocus();
  });

  test("Enter that is held down follows it once", async () => {
    await openLinks();
    await userEvent.keyboard("{Enter>5/}");
    expect(followed).toHaveLength(1);
  });

  test("Ctrl with a click, and the middle button, reach the browser as they are", async () => {
    await openLinks();
    const link = item("Help").element();
    const press = (type: string, init: MouseEventInit) =>
      link.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, ...init }));
    // False would mean that something has prevented it.
    expect(press("mousedown", { button: 1 })).toBe(true);
    press("auxclick", { button: 1 });
    press("click", { ctrlKey: true });
    expect(followed).toEqual([
      { ctrl: false, button: 1 },
      { ctrl: true, button: 0 },
    ]);
  });

  test("a disabled one goes nowhere", async () => {
    await openLinks(true);
    await userEvent.keyboard("{Enter} ");
    const link = item("Settings").element() as HTMLElement;
    link.click();
    link.dispatchEvent(new MouseEvent("auxclick", { bubbles: true, button: 1, cancelable: true }));
    expect(followed).toEqual([]);
    expect(onSelect).not.toHaveBeenCalled();
    await expect.element(menu()).toBeVisible();
  });

  test("something that is not a link says so", async () => {
    const problems = watchProblems();
    render(
      <Menu defaultOpen>
        <MenuTrigger>Edit</MenuTrigger>
        <MenuContent>
          <MenuItem render={<span>Settings</span>} />
        </MenuContent>
      </Menu>,
    );
    await expect
      .poll(() => String(problems))
      .toContain("<MenuItem render>: the element has to be a link with `href`");
  });
});

describe("items that are on or off", () => {
  const checkbox = (name: string) => page.getByRole("menuitemcheckbox", { name });
  const radio = (name: string) => page.getByRole("menuitemradio", { name });

  test("a checkbox item changes, and only Enter closes the menu", async () => {
    const onCheckedChange = vi.fn();
    await show(
      <Menu>
        <MenuTrigger>Edit</MenuTrigger>
        <MenuContent>
          <MenuCheckboxItem onCheckedChange={onCheckedChange}>Weekend</MenuCheckboxItem>
          <MenuCheckboxItem defaultChecked>Holiday</MenuCheckboxItem>
        </MenuContent>
      </Menu>,
    );
    await trigger().click();
    await expect.element(checkbox("Weekend")).toHaveAttribute("aria-checked", "false");
    await expect.element(checkbox("Holiday")).toHaveAttribute("aria-checked", "true");
    await checkbox("Weekend").click();
    await expect.element(checkbox("Weekend")).toHaveAttribute("aria-checked", "true");
    await userEvent.keyboard(" ");
    await expect.element(checkbox("Weekend")).toHaveAttribute("aria-checked", "false");
    await expect.element(menu()).toBeVisible();
    await userEvent.keyboard("{Enter}");
    await expect.element(menu()).not.toBeInTheDocument();
    expect(onCheckedChange.mock.calls).toEqual([[true], [false], [true]]);
  });

  test("a value that the product keeps, and does not change, stays", async () => {
    const [onCheckedChange, onValueChange] = [vi.fn(), vi.fn()];
    await show(
      <Menu>
        <MenuTrigger>Edit</MenuTrigger>
        <MenuContent>
          <MenuCheckboxItem checked onCheckedChange={onCheckedChange}>
            Weekend
          </MenuCheckboxItem>
          <MenuRadioGroup value="new" onValueChange={onValueChange} aria-label="Order">
            <MenuRadioItem value="new">Newest</MenuRadioItem>
            <MenuRadioItem value="old">Oldest</MenuRadioItem>
          </MenuRadioGroup>
        </MenuContent>
      </Menu>,
    );
    await trigger().click();
    await checkbox("Weekend").click();
    await radio("Oldest").click();
    await radio("Newest").click();
    await expect.element(checkbox("Weekend")).toHaveAttribute("aria-checked", "true");
    await expect.element(radio("Newest")).toHaveAttribute("aria-checked", "true");
    await expect.element(radio("Oldest")).toHaveAttribute("aria-checked", "false");
    expect(onCheckedChange.mock.calls).toEqual([[false]]);
    // It may still be on its way to the other one, so going back counts too.
    expect(onValueChange.mock.calls).toEqual([["old"], ["new"]]);
  });

  test("one of several is chosen, in a group with a title", async () => {
    const onValueChange = vi.fn();
    await show(
      <Menu>
        <MenuTrigger>Edit</MenuTrigger>
        <MenuContent>
          <MenuRadioGroup label="Order" defaultValue="new" onValueChange={onValueChange}>
            <MenuRadioItem value="new">Newest</MenuRadioItem>
            <MenuRadioItem value="old">Oldest</MenuRadioItem>
            <MenuRadioItem value="big" closeOnSelect>
              Largest
            </MenuRadioItem>
          </MenuRadioGroup>
        </MenuContent>
      </Menu>,
    );
    await trigger().click();
    await expect.element(page.getByRole("group", { name: "Order" })).toBeVisible();
    // Moving there does not choose it, unlike with radios on a page.
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(radio("Oldest")).toHaveFocus();
    await expect.element(radio("Newest")).toHaveAttribute("aria-checked", "true");
    await userEvent.keyboard(" ");
    await expect.element(radio("Oldest")).toHaveAttribute("aria-checked", "true");
    await expect.element(radio("Newest")).toHaveAttribute("aria-checked", "false");
    await radio("Largest").click();
    await expect.element(menu()).not.toBeInTheDocument();
    await trigger().click();
    await expect.element(radio("Largest")).toHaveAttribute("aria-checked", "true");
    expect(onValueChange.mock.calls).toEqual([["old"], ["big"]]);
  });

  test("the mark shows only on what is chosen, and takes up its place either way", async () => {
    await show(<WholeMenu />, "Entry");
    await trigger("Entry").click();
    const tick = (name: string) => checkbox(name).element().querySelector("svg") as Element;
    await expect.element(checkbox("Show weekends")).toBeVisible();
    expect(getComputedStyle(tick("Show weekends")).visibility).toBe("visible");
    expect(getComputedStyle(tick("Show holidays")).visibility).toBe("hidden");
    expect(tick("Show holidays").getBoundingClientRect().width).toBeGreaterThan(0);
  });
});

test("closeOnSelect={false} leaves the menu open after an action", async () => {
  const onSelect = vi.fn();
  await show(
    <Menu>
      <MenuTrigger>Edit</MenuTrigger>
      <MenuContent>
        <MenuItem closeOnSelect={false} onSelect={onSelect}>
          More
        </MenuItem>
      </MenuContent>
    </Menu>,
  );
  await trigger().click();
  await item("More").click();
  await userEvent.keyboard("{Enter} ");
  expect(onSelect).toHaveBeenCalledTimes(3);
  await expect.element(menu()).toBeVisible();
  await expect.element(item("More")).toHaveFocus();
});

test("wrap={false} stops at both ends, also in a submenu", async () => {
  await show(
    <Menu wrap={false}>
      <MenuTrigger>Edit</MenuTrigger>
      <MenuContent>
        <MenuItem onSelect={() => {}}>Copy</MenuItem>
        <MenuSub>
          <MenuSubTrigger>Move</MenuSubTrigger>
          <MenuContent>
            <MenuItem onSelect={() => {}}>Up</MenuItem>
            <MenuItem onSelect={() => {}}>Down</MenuItem>
          </MenuContent>
        </MenuSub>
      </MenuContent>
    </Menu>,
  );
  focus(trigger());
  await userEvent.keyboard("{Enter}{ArrowUp}");
  await expect.element(item("Copy")).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}{ArrowDown}");
  await expect.element(item("Move")).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}{ArrowDown}{ArrowDown}");
  await expect.element(item("Down")).toHaveFocus();
});

describe("typing", () => {
  test("Korean letter by letter, and a text to search for", async () => {
    const onSelect = vi.fn();
    await show(
      <Menu>
        <MenuTrigger>Edit</MenuTrigger>
        <MenuContent>
          <MenuItem onSelect={() => {}}>수입</MenuItem>
          <MenuItem onSelect={onSelect}>식비</MenuItem>
          <MenuItem searchText="transport" onSelect={() => {}}>
            교통
          </MenuItem>
        </MenuContent>
      </Menu>,
    );
    await trigger().click();
    await expect.element(menu()).toBeVisible();
    // What a keyboard that is set to Korean sends outside of a text field.
    const type = (keys: string) => {
      for (const key of keys) {
        document.activeElement?.dispatchEvent(
          new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
        );
      }
    };
    type("ㅅㅣㄱ");
    await expect.element(item("식비")).toHaveFocus();
    expect(onSelect).not.toHaveBeenCalled();
    await settle(1000);
    type("tr");
    await expect.element(item("교통")).toHaveFocus();
  });
});

describe("a menu without items", () => {
  test("shows what the product says about it", async () => {
    const problems = watchProblems();
    await show(
      <Menu>
        <MenuTrigger>Edit</MenuTrigger>
        <MenuContent>
          <MenuEmpty>Nothing here</MenuEmpty>
        </MenuContent>
      </Menu>,
    );
    await trigger().click();
    await expect.element(item("Nothing here")).toHaveFocus();
    await fadedIn();
    await userEvent.keyboard("{Enter}");
    await expect.element(menu()).toBeVisible();
    await expectAccessible(document.body);
    await userEvent.keyboard("{Escape}");
    await expect.element(trigger()).toHaveFocus();
    await settle();
    expect(problems).toEqual([]);
  });

  test("really without any", async () => {
    const problems = watchProblems();
    const ui = (names: string[]) => (
      <Menu>
        <MenuTrigger>Edit</MenuTrigger>
        <MenuContent>
          {names.map((name) => (
            <MenuItem key={name} onSelect={() => {}}>
              {name}
            </MenuItem>
          ))}
        </MenuContent>
      </Menu>
    );
    await show(ui([]));
    await trigger().click();
    await expect.element(menu()).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}a ");
    await expectAccessible(document.body);
    await userEvent.keyboard("{Escape}");
    await expect.element(trigger()).toHaveFocus();

    // They arrive once it is open.
    await trigger().click();
    await expect.element(menu()).toHaveFocus();
    render(<main>{ui(["Copy", "Move"])}</main>);
    await expect.element(item("Copy")).toHaveFocus();
    await settle();
    expect(problems).toEqual([]);
  });
});

describe("who keeps it open", () => {
  test("defaultOpen", async () => {
    const onOpenChange = vi.fn();
    render(
      <Menu defaultOpen onOpenChange={onOpenChange}>
        <MenuTrigger>Edit</MenuTrigger>
        <MenuContent>
          <MenuItem onSelect={() => {}}>Copy</MenuItem>
        </MenuContent>
      </Menu>,
    );
    await expect.element(menu()).toBeVisible();
    await expect.element(item("Copy")).toHaveFocus();
    expect(onOpenChange).not.toHaveBeenCalled();
    await userEvent.keyboard("{Escape}");
    await expect.element(menu()).not.toBeInTheDocument();
    expect(onOpenChange.mock.calls).toEqual([[false, { reason: "escape" }]]);
  });

  /** The two usual ways to keep it, with the content there all the time or only while open. */
  function Kept({ onSelect, isRemoved }: { onSelect: () => void; isRemoved: boolean }) {
    const [open, setOpen] = useState(false);
    const [reason, setReason] = useState("none");
    return (
      <>
        <Menu
          open={open}
          onOpenChange={(next, details) => {
            setOpen(next);
            setReason(details.reason);
          }}
        >
          <MenuTrigger>Edit</MenuTrigger>
          {(open || !isRemoved) && (
            <MenuContent>
              <MenuItem onSelect={onSelect}>Copy</MenuItem>
            </MenuContent>
          )}
        </Menu>
        <output>{reason}</output>
      </>
    );
  }

  test.each([false, true])(
    "open, with content that is only there while it is open: %s",
    async (isRemoved) => {
      const onSelect = vi.fn();
      const reason = page.getByRole("status");
      await show(<Kept onSelect={onSelect} isRemoved={isRemoved} />);
      await trigger().click();
      await expect.element(item("Copy")).toHaveFocus();
      await expect.element(reason).toHaveTextContent("trigger");
      await item("Copy").click();
      await expect.element(menu()).not.toBeInTheDocument();
      await expect.element(reason).toHaveTextContent("select");
      await expect.element(trigger()).toHaveFocus();
      expect(onSelect).toHaveBeenCalledTimes(1);

      await userEvent.keyboard("{ArrowDown}");
      await expect.element(item("Copy")).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      await expect.element(trigger()).toHaveFocus();
      expect(onSelect).toHaveBeenCalledTimes(2);
      await userEvent.keyboard("{ArrowDown}");
      await expect.element(item("Copy")).toHaveFocus();
      await userEvent.keyboard(TAB);
      await expect.element(menu()).not.toBeInTheDocument();
      await expect.element(reason).toHaveTextContent("tab");
    },
  );

  test("content that is only there while it is open, when the menu keeps that itself", async () => {
    const onSelect = vi.fn();
    function Uncontrolled() {
      const [open, setOpen] = useState(false);
      return (
        <Menu onOpenChange={setOpen}>
          <MenuTrigger>Edit</MenuTrigger>
          {open && (
            <MenuContent>
              <MenuItem onSelect={onSelect}>Copy</MenuItem>
            </MenuContent>
          )}
        </Menu>
      );
    }
    const problems = watchProblems();
    await show(<Uncontrolled />);
    for (let times = 1; times <= 2; times++) {
      await trigger().click();
      await expect.element(item("Copy")).toHaveFocus();
      await item("Copy").click();
      await expect.element(menu()).not.toBeInTheDocument();
      await expect.element(trigger()).toHaveFocus();
      expect(onSelect).toHaveBeenCalledTimes(times);
    }
    await settle();
    expect(problems).toEqual([]);
  });

  test("a product that does not take the new value keeps the menu as it is", async () => {
    const onOpenChange = vi.fn();
    const ui = (open: boolean) => (
      <Menu open={open} onOpenChange={onOpenChange}>
        <MenuTrigger>Edit</MenuTrigger>
        <MenuContent>
          <MenuItem onSelect={() => {}}>Copy</MenuItem>
          <MenuItem onSelect={() => {}}>Move</MenuItem>
        </MenuContent>
      </Menu>
    );
    await show(ui(false));
    await trigger().click();
    await settle();
    await expect.element(menu()).not.toBeInTheDocument();
    render(<main>{ui(true)}</main>);
    await expect.element(item("Copy")).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await settle();
    await expect.element(menu()).toBeVisible();
    await expect.element(item("Move")).toHaveFocus();
    expect(onOpenChange.mock.calls).toEqual([
      [true, { reason: "trigger" }],
      [false, { reason: "escape" }],
      [false, { reason: "select" }],
    ]);
  });

  test("onSelect can move focus, also into a dialog that gives it back", async () => {
    function WithDialog() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <Menu open={open} onOpenChange={setOpen}>
            <MenuTrigger>Edit</MenuTrigger>
            <MenuContent>
              <MenuItem onSelect={() => document.querySelector("dialog")?.showModal()}>
                Name
              </MenuItem>
            </MenuContent>
          </Menu>
          <dialog>
            <form method="dialog">
              <button>Done</button>
            </form>
          </dialog>
        </>
      );
    }
    await show(<WithDialog />);
    await trigger().click();
    await item("Name").click();
    await expect.element(page.getByRole("button", { name: "Done" })).toHaveFocus();
    await settle();
    await page.getByRole("button", { name: "Done" }).click();
    await expect.element(trigger()).toHaveFocus();
    await expect.element(menu()).not.toBeInTheDocument();
  });

  test("onOpenChange can open it again, or close it at once", async () => {
    let [closes, opens] = [0, 0];
    function Stubborn() {
      const [open, setOpen] = useState(false);
      return (
        <Menu
          open={open}
          onOpenChange={(next, { reason }) => {
            setOpen(next);
            // Once each: the first Escape does not close it, the first press does not open it.
            if (reason === "escape" && closes++ === 0) setOpen(true);
            if (reason === "trigger" && opens++ === 0) setOpen(false);
          }}
        >
          <MenuTrigger>Edit</MenuTrigger>
          <MenuContent>
            <MenuItem onSelect={() => {}}>Copy</MenuItem>
          </MenuContent>
        </Menu>
      );
    }
    await show(<Stubborn />);
    await trigger().click();
    await settle();
    await expect.element(menu()).not.toBeInTheDocument();
    await trigger().click();
    await expect.element(item("Copy")).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await settle();
    await expect.element(item("Copy")).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect.element(menu()).not.toBeInTheDocument();
  });

  test("an <Activity> hides it while it is open, and brings it back", async () => {
    const onOpenChange = vi.fn();
    const ui = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <Menu onOpenChange={onOpenChange}>
          <MenuTrigger>Edit</MenuTrigger>
          <MenuContent>
            <MenuItem onSelect={() => {}}>Copy</MenuItem>
            <MenuItem onSelect={() => {}}>Move</MenuItem>
          </MenuContent>
        </Menu>
      </Activity>
    );
    await show(ui("visible"));
    await trigger().click();
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(item("Move")).toHaveFocus();
    render(<main>{ui("hidden")}</main>);
    await expect.element(menu()).not.toBeInTheDocument();
    await settle();
    expect(document.querySelector(":popover-open")).toBeNull();
    render(<main>{ui("visible")}</main>);
    await expect.element(item("Move")).toHaveFocus();
    expect(onOpenChange.mock.calls).toEqual([[true, { reason: "trigger" }]]);
    await userEvent.keyboard("{Escape}");
    await expect.element(menu()).not.toBeInTheDocument();
    await expect.element(trigger()).toHaveFocus();
  });
});

describe("a submenu", () => {
  const onAction = vi.fn<(action: string) => void>();
  const onOpenChange = vi.fn();
  const ui = (dir: "ltr" | "rtl" = "ltr", names = ["Up", "Down"]) => (
    <div dir={dir} style={{ paddingBlock: 40, paddingInline: 10 }}>
      <Menu>
        <MenuTrigger>Edit</MenuTrigger>
        <MenuContent style={{ width: 150, minWidth: 0 }}>
          <MenuItem onSelect={() => onAction("Copy")}>Copy</MenuItem>
          <MenuSub onOpenChange={onOpenChange}>
            <MenuSubTrigger>Move</MenuSubTrigger>
            <MenuContent style={{ width: 150, minWidth: 0 }}>
              {names.map((name) => (
                <MenuItem key={name} onSelect={() => onAction(name)}>
                  {name}
                </MenuItem>
              ))}
            </MenuContent>
          </MenuSub>
          <MenuItem onSelect={() => onAction("Delete")}>Delete</MenuItem>
          <MenuItem onSelect={() => onAction("Share")}>Share</MenuItem>
          <MenuItem onSelect={() => onAction("Print")}>Print</MenuItem>
        </MenuContent>
      </Menu>
    </div>
  );
  const box = (locator: { element(): Element }) => locator.element().getBoundingClientRect();

  afterEach(async () => {
    onAction.mockClear();
    onOpenChange.mockClear();
    await commands.releaseMouse();
  });

  test.each([
    ["ltr", "{ArrowRight}", "{ArrowLeft}"],
    ["rtl", "{ArrowLeft}", "{ArrowRight}"],
  ] as const)("%s: %s opens it and %s closes it", async (dir, into, back) => {
    await show(ui(dir));
    focus(trigger());
    await userEvent.keyboard("{Enter}{ArrowDown}");
    await expect.element(item("Move")).toHaveFocus();
    await userEvent.keyboard(back);
    await expect.element(menu("Move")).not.toBeInTheDocument();
    await userEvent.keyboard(into);
    await expect.element(item("Up")).toHaveFocus();
    await expect.element(item("Move")).toHaveAttribute("aria-expanded", "true");
    const [outer, inner] = [box(menu("Edit")), box(menu("Move"))];
    if (dir === "ltr") expect(inner.left).toBeGreaterThanOrEqual(outer.right - 10);
    else expect(inner.right).toBeLessThanOrEqual(outer.left + 10);
    // The first items lie in one line with what opened them.
    expect(Math.abs(box(item("Up")).top - box(item("Move")).top)).toBeLessThanOrEqual(1);
    await fadedIn();
    await expectAccessible(document.body);
    await userEvent.keyboard(back);
    await expect.element(menu("Move")).not.toBeInTheDocument();
    await expect.element(item("Move")).toHaveFocus();
    await expect.element(menu("Edit")).toBeVisible();
    expect(onOpenChange.mock.calls.map(([, { reason }]) => reason)).toEqual([
      "arrow-key",
      "arrow-key",
    ]);
  });

  test("Escape closes only the submenu, an item closes both and runs once", async () => {
    await show(ui());
    focus(trigger());
    await userEvent.keyboard("{Enter}{ArrowDown}{Enter}");
    await expect.element(item("Up")).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect.element(item("Move")).toHaveFocus();
    await expect.element(menu("Edit")).toBeVisible();
    await userEvent.keyboard(" ");
    await expect.element(item("Up")).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await expect.element(menu("Edit")).not.toBeInTheDocument();
    await expect.element(trigger()).toHaveFocus();
    expect(onAction.mock.calls).toEqual([["Down"]]);
  });

  test("the mouse opens it by resting on it, and closes it on another item", async () => {
    await show(ui());
    await trigger().click();
    await item("Move").hover();
    await expect.element(menu("Move")).toBeVisible();
    await expect.element(item("Move")).toHaveFocus();
    // A press on it does not close it again.
    await item("Move").click();
    await settle();
    await expect.element(menu("Move")).toBeVisible();
    await item("Share").hover();
    await expect.element(menu("Move")).not.toBeInTheDocument();
    await expect.element(item("Share")).toHaveFocus();
    expect(onOpenChange.mock.calls.map(([, { reason }]) => reason)).toEqual(["hover", "focus-out"]);
  });

  test("the mouse can cross other items on its way there", async () => {
    await show(ui("ltr", ["Up", "Down", "Left", "Right"]));
    await trigger().click();
    await item("Move").hover();
    await expect.element(menu("Move")).toBeVisible();
    const [from, over, to] = [box(item("Move")), box(item("Delete")), box(item("Right"))];
    const move = (target: Element, x: number, y: number) =>
      target.dispatchEvent(
        new PointerEvent("pointermove", {
          bubbles: true,
          pointerType: "mouse",
          clientX: x,
          clientY: y,
          movementX: 5,
          movementY: 5,
        }),
      );
    move(item("Move").element(), from.right - 40, from.bottom - 2);
    move(item("Delete").element(), from.right - 30, over.top + 5);
    move(item("Delete").element(), from.right - 20, over.top + 20);
    await settle();
    await expect.element(menu("Move")).toBeVisible();
    move(item("Right").element(), to.left + 20, to.top + 10);
    await expect.element(item("Right")).toHaveFocus();
    await settle(350);
    await expect.element(menu("Move")).toBeVisible();

    // Staying on the other item means that item.
    move(item("Move").element(), from.right - 40, from.bottom - 2);
    move(item("Delete").element(), from.right - 30, over.top + 5);
    await expect.element(menu("Move")).toBeVisible();
    await expect.element(item("Delete")).toHaveFocus();
    await expect.element(menu("Move")).not.toBeInTheDocument();
  });

  test("a finger opens it and closes it, and chooses in it", async () => {
    await show(ui());
    tap(trigger());
    await expect.element(menu("Edit")).toBeVisible();
    tap(item("Move"));
    await expect.element(menu("Move")).toBeVisible();
    tap(item("Move"));
    await expect.element(menu("Move")).not.toBeInTheDocument();
    await expect.element(menu("Edit")).toBeVisible();
    tap(item("Move"));
    await expect.element(menu("Move")).toBeVisible();
    tap(item("Down"));
    await expect.element(menu("Edit")).not.toBeInTheDocument();
    expect(onAction.mock.calls).toEqual([["Down"]]);
  });

  test.each([320, 390])("%ipx wide: a long text does not take it off the screen", async (width) => {
    await page.viewport(width, 664);
    try {
      const long = "A name that is much longer than there is room for on a phone";
      await show(ui("ltr", [long, "Down"]));
      focus(trigger());
      await userEvent.keyboard("{Enter}{ArrowDown}{ArrowRight}");
      await expect.element(item(long)).toHaveFocus();
      for (const name of ["Edit", "Move"]) {
        const { left, right, top, bottom } = box(menu(name));
        expect(left).toBeGreaterThanOrEqual(7.5);
        expect(right).toBeLessThanOrEqual(width - 7.5);
        expect(top).toBeGreaterThanOrEqual(7.5);
        expect(bottom).toBeLessThanOrEqual(664 - 7.5);
      }
    } finally {
      await page.viewport(390, 664);
    }
  });

  test("without room at the side it goes below, and leaves its item uncovered", async () => {
    await page.viewport(320, 664);
    try {
      await show(
        <Menu defaultOpen>
          <MenuTrigger>Edit</MenuTrigger>
          <MenuContent style={{ width: 280 }}>
            <MenuSub>
              <MenuSubTrigger>Move</MenuSubTrigger>
              <MenuContent style={{ width: 280 }}>
                <MenuItem onSelect={() => {}}>Up</MenuItem>
              </MenuContent>
            </MenuSub>
          </MenuContent>
        </Menu>,
      );
      await expect.element(item("Move")).toHaveFocus();
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(item("Up")).toHaveFocus();
      expect(box(menu("Move")).top).toBeGreaterThanOrEqual(box(item("Move")).bottom);
    } finally {
      await page.viewport(390, 664);
    }
  });

  test("a long menu that scrolls does not cut it off", async () => {
    await show(
      <Menu>
        <MenuTrigger>Edit</MenuTrigger>
        <MenuContent style={{ width: 150, minWidth: 0, maxHeight: 200 }}>
          {Array.from({ length: 12 }, (_, index) => (
            <MenuItem key={index} onSelect={() => {}}>{`Item ${index}`}</MenuItem>
          ))}
          <MenuSub>
            <MenuSubTrigger>Move</MenuSubTrigger>
            <MenuContent style={{ width: 150, minWidth: 0 }}>
              <MenuItem onSelect={() => {}}>Up</MenuItem>
            </MenuContent>
          </MenuSub>
        </MenuContent>
      </Menu>,
    );
    focus(trigger());
    await userEvent.keyboard("{ArrowUp}{ArrowRight}");
    await expect.element(item("Up")).toHaveFocus();
    const { left, top, width, height } = box(item("Up"));
    const hit = document.elementFromPoint(left + width - 5, top + height / 2);
    expect(item("Up").element().contains(hit)).toBe(true);
    // Scrolled out of sight, its item cannot hold it any longer.
    menu("Edit").element().scrollTop = 0;
    await expect.element(menu("Move")).not.toBeInTheDocument();
    await expect.element(menu("Edit")).toBeVisible();
  });
});

test("a long item breaks into lines where the page around the menu does not allow it", async () => {
  await show(
    <div style={{ whiteSpace: "nowrap" }}>
      <Menu>
        <MenuTrigger render={<Button>Edit</Button>} />
        <MenuContent>
          <MenuGroup label={"The title of a group ".repeat(4)}>
            <MenuItem onSelect={() => {}}>{"A shop with a long name ".repeat(4)}</MenuItem>
          </MenuGroup>
        </MenuContent>
      </Menu>
    </div>,
  );
  await trigger().click();
  await expect.element(menu()).toBeVisible();
  // The menu cuts off what sticks out of it, so nothing may.
  const { clientWidth, scrollWidth } = menu().element();
  expect(scrollWidth).toBe(clientWidth);
});

test("lies above everything else on the page", async () => {
  await show(
    <div style={{ position: "relative", zIndex: 0, overflow: "hidden", height: 60 }}>
      <Menu>
        <MenuTrigger>Edit</MenuTrigger>
        <MenuContent>
          <MenuItem onSelect={() => {}}>Copy</MenuItem>
        </MenuContent>
      </Menu>
      <div style={{ position: "fixed", inset: 30, zIndex: 2147483647, background: "red" }} />
    </div>,
  );
  focus(trigger());
  await userEvent.keyboard("{Enter}");
  await expect.element(item("Copy")).toHaveFocus();
  const { left, top, width, height } = item("Copy").element().getBoundingClientRect();
  const hit = document.elementFromPoint(left + width / 2, top + height / 2);
  expect(item("Copy").element().contains(hit)).toBe(true);
});

describe("a part in the wrong place", () => {
  const item = <MenuItem onSelect={() => {}}>Copy</MenuItem>;

  test.each([
    [
      "<MenuSubTrigger> without a <MenuSub>",
      <MenuSubTrigger key="sub">Move</MenuSubTrigger>,
      "has to be inside of a <MenuSub>",
    ],
    [
      "<MenuTrigger> in a <MenuSub>",
      <MenuSub key="sub">
        <MenuTrigger>Move</MenuTrigger>
        <MenuContent>{item}</MenuContent>
      </MenuSub>,
      "Use <MenuSubTrigger>",
    ],
    [
      "<MenuRadioItem> without a group",
      <MenuRadioItem key="radio" value="a">
        A
      </MenuRadioItem>,
      "has to be inside of a <MenuRadioGroup>",
    ],
  ])("%s says so", (_name, inside, message) => {
    expect(() =>
      renderToString(
        <Menu>
          <MenuTrigger>Edit</MenuTrigger>
          <MenuContent>{inside}</MenuContent>
        </Menu>,
      ),
    ).toThrow(message);
  });
});

describe("a menu with everything", () => {
  test.each(["light", "dark"] as const)("axe finds nothing in the %s theme", async (theme) => {
    document.documentElement.dataset.theme = theme;
    try {
      const problems = watchProblems();
      await show(<WholeMenu />, "Entry");
      await expectAccessible(document.body);
      focus(trigger("Entry"));
      await userEvent.keyboard("{Enter}");
      await expect.element(menu("Entry")).toBeVisible();
      await fadedIn();
      await expectAccessible(document.body);
      focus(item("Move to"));
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(menu("Move to")).toBeVisible();
      await fadedIn();
      await expectAccessible(document.body);
      await settle();
      expect(problems).toEqual([]);
    } finally {
      delete document.documentElement.dataset.theme;
    }
  });

  test("comes from the server, and then opens", async () => {
    const html = await commands.renderOnServer("menu");
    expect(html).not.toContain("style=");
    const problems = await hydrateFully(html, <WholeMenu defaultOpen />);
    await expect.element(menu("Entry")).toBeVisible();
    await expect.element(item("Copy")).toHaveFocus();
    expect(problems).toEqual([]);
    expect(container.querySelectorAll("[role^=menuitem]").length).toBeGreaterThan(8);
  });

  test("the movement is left out for those who asked for less of it", async () => {
    await commands.emulateMedia({ reducedMotion: "reduce" });
    try {
      await show(<WholeMenu />, "Entry");
      await trigger("Entry").click();
      await expect.element(menu("Entry")).toBeVisible();
      expect(getComputedStyle(menu("Entry").element()).animationName).toBe("none");
    } finally {
      await commands.emulateMedia({ reducedMotion: "no-preference" });
    }
    expect(getComputedStyle(menu("Entry").element()).animationName).not.toBe("none");
  });

  test("a control of tidebase next to it is not disturbed", async () => {
    const onCheckedChange = vi.fn();
    await show(
      <>
        <WholeMenu />
        <Switch aria-label="Alerts" onCheckedChange={onCheckedChange} />
      </>,
      "Entry",
    );
    await trigger("Entry").click();
    await userEvent.keyboard("{Escape}");
    await page.getByRole("switch").click();
    expect(onCheckedChange.mock.calls).toEqual([[true]]);
  });
});

test("the separator is one for screen readers, and a group says its title", async () => {
  await show(
    <Menu>
      <MenuTrigger>Edit</MenuTrigger>
      <MenuContent>
        <MenuGroup label="Move">
          <MenuItem onSelect={() => {}}>Up</MenuItem>
        </MenuGroup>
        <MenuSeparator />
        <MenuItem onSelect={() => {}}>Delete</MenuItem>
      </MenuContent>
    </Menu>,
  );
  await trigger().click();
  await expect.element(page.getByRole("group", { name: "Move" })).toBeVisible();
  await expect.element(page.getByRole("separator")).toBeInTheDocument();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(item("Delete")).toHaveFocus();
});
