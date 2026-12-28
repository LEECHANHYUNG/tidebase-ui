import {
  closeToast,
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuItem,
  MenuSub,
  MenuSubTrigger,
  MenuTrigger,
  showToast,
  Toast,
} from "@tidebase-ui/react/experimental";
import type { CSSProperties } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { TAB } from "./keys.ts";
import { render, watchProblems } from "./render.tsx";

// What only goes wrong when a menu shows a toast, or when both are on the screen.

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const shown = () => document.querySelector<HTMLElement>("section[popover]");
const text = () => shown()?.querySelector("p")?.textContent;
const trigger = () => page.getByRole("button", { name: "More", exact: true });
const menu = () => page.getByRole("menu", { name: "More" });
const item = (name: string) => page.getByRole("menuitem", { name });
const undo = () => page.getByRole("button", { name: "Undo" });
const isMenuOpen = () => menu().query() !== null;
const said = () => document.querySelector("[data-tide-announcer]")?.textContent ?? "";
/** Both slide or fade in, and what moves cannot be pressed at a place that was read before. */
const settle = async () => {
  await wait(50);
  await Promise.all(document.getAnimations().map((it) => it.finished));
};
const middleOf = (element: Element): [x: number, y: number] => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return [Math.round(left + width / 2), Math.round(top + height / 2)];
};
const press = (locator: { element(): Element }) => commands.pressAt(...middleOf(locator.element()));

function showUndo(title = "Deleted") {
  const [onSelect, onClose] = [vi.fn(), vi.fn()];
  showToast({ title, action: { label: "Undo", onSelect }, onClose });
  return { onSelect, onClose };
}

const TOP: CSSProperties = { position: "fixed", left: 20, top: 20 };

/** What a row of a list has. */
const More = ({ onDelete = () => {}, style = TOP }: { onDelete?: () => void; style?: object }) => (
  <Menu>
    <MenuTrigger style={style}>More</MenuTrigger>
    <MenuContent>
      <MenuItem onSelect={onDelete}>Delete</MenuItem>
      <MenuCheckboxItem onCheckedChange={() => showUndo("Changed")}>Hidden</MenuCheckboxItem>
      <MenuSub>
        <MenuSubTrigger>Move</MenuSubTrigger>
        <MenuContent>
          <MenuItem onSelect={() => showUndo("Moved")}>Food</MenuItem>
        </MenuContent>
      </MenuSub>
    </MenuContent>
  </Menu>
);

let problems: ReturnType<typeof watchProblems>;
beforeEach(() => {
  problems = watchProblems();
});
afterEach(async () => {
  closeToast();
  expect(problems).toEqual([]);
  for (const it of document.querySelectorAll("[data-tide-announcer]")) it.remove();
  // The next test begins with someone else.
  await wait(550);
});

describe("an item that shows one", () => {
  test("by mouse: the menu closes, focus is on its button, and Undo runs with one press", async () => {
    const shows: ReturnType<typeof showUndo>[] = [];
    render(
      <>
        <More onDelete={() => shows.push(showUndo())} />
        <Toast />
      </>,
    );
    await trigger().click();
    await expect.element(menu()).toBeVisible();
    await item("Delete").click();
    await expect.poll(text).toBe("Deleted");
    await expect.poll(isMenuOpen).toBe(false);
    await expect.element(trigger()).toHaveFocus();
    await expect.poll(said).toBe("Deleted. Undo.");
    await settle();
    await press(undo());
    expect(shows).toHaveLength(1);
    expect(shows[0]!.onSelect).toHaveBeenCalledTimes(1);
    expect(isMenuOpen()).toBe(false);
    await expect.element(trigger()).toHaveFocus();
  });

  test.each(["{Enter}", " "])(
    "by the key %j, also from a submenu: F6 goes there and back",
    async (key) => {
      render(
        <>
          <More />
          <Toast />
        </>,
      );
      await expect.element(trigger()).toBeVisible();
      (trigger().element() as HTMLElement).focus();
      await userEvent.keyboard("{ArrowUp}");
      await expect.element(item("Move")).toHaveFocus();
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(item("Food")).toHaveFocus();
      await userEvent.keyboard(key);
      await expect.poll(text).toBe("Moved");
      await expect.element(trigger()).toHaveFocus();
      await userEvent.keyboard("{F6}");
      await expect.poll(() => document.activeElement).toBe(shown());
      await userEvent.keyboard("{F6}");
      await expect.element(trigger()).toHaveFocus();
      // The same key on Undo does not press the button of the menu that gets focus back.
      await userEvent.keyboard("{F6}");
      await userEvent.keyboard(TAB);
      await expect.element(undo()).toHaveFocus();
      await userEvent.keyboard(key);
      await userEvent.keyboard(key);
      await expect.poll(shown).toBeNull();
      await expect.element(trigger()).toHaveFocus();
      expect(isMenuOpen()).toBe(false);
    },
  );

  test("where the toast comes: pressing it twice does not undo it", async () => {
    render(<Toast />);
    showUndo();
    await expect.poll(text).toBe("Deleted");
    await settle();
    const [x, y] = middleOf(undo().element());
    closeToast();
    await expect.poll(shown).toBeNull();
    const shows: ReturnType<typeof showUndo>[] = [];
    render(
      <>
        <Menu defaultOpen>
          <MenuTrigger style={{ position: "fixed", left: x - 60, top: y - 60 - 48 }}>
            More
          </MenuTrigger>
          <MenuContent>
            <MenuItem onSelect={() => shows.push(showUndo())}>Delete</MenuItem>
          </MenuContent>
        </Menu>
        <Toast />
      </>,
    );
    await expect.element(menu()).toBeVisible();
    await settle();
    // The menu chooses its own place. This is as close to Undo as a press on the item gets.
    const { left, right, top, bottom } = item("Delete").element().getBoundingClientRect();
    const at: [number, number] = [
      Math.min(Math.max(x, left + 4), right - 4),
      Math.min(Math.max(y, top + 4), bottom - 4),
    ];
    // Without this the test would see nothing of what it is for.
    expect(Math.hypot(at[0] - x, at[1] - y)).toBeLessThan(40);
    await commands.pressAt(...at);
    await expect.poll(text).toBe("Deleted");
    await commands.pressAt(...at);
    await commands.pressAt(x, y);
    expect(shows).toHaveLength(1);
    expect(shows[0]!.onSelect).not.toHaveBeenCalled();
    await wait(550);
    await commands.pressAt(x, y);
    expect(shows[0]!.onSelect).toHaveBeenCalledTimes(1);
  });
});

describe("one that comes while a menu is open", () => {
  test("leaves the menu open with focus in it, and Undo runs with one press", async () => {
    render(
      <>
        <More />
        <Toast />
      </>,
    );
    await trigger().click();
    await expect.element(item("Delete")).toHaveFocus();
    const { onSelect, onClose } = showUndo();
    await expect.poll(text).toBe("Deleted");
    await settle();
    expect(isMenuOpen()).toBe(true);
    await expect.element(item("Delete")).toHaveFocus();
    await press(undo());
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onClose.mock.calls).toEqual([[{ reason: "select" }]]);
    // It is a press outside of the menu, as any other.
    await expect.poll(isMenuOpen).toBe(false);
    await expect.element(trigger()).toHaveFocus();
  });

  test("Undo twice does not open a menu whose button is behind it", async () => {
    render(<Toast />);
    showUndo();
    await expect.poll(text).toBe("Deleted");
    await settle();
    const [x, y] = middleOf(undo().element());
    render(
      <>
        <More style={{ position: "fixed", left: x - 60, top: y - 30, width: 120, height: 60 }} />
        <Toast />
      </>,
    );
    await expect.element(trigger()).toBeInTheDocument();
    await commands.pressAt(x, y);
    await expect.poll(shown).toBeNull();
    await wait(100);
    await commands.pressAt(x, y);
    await wait(100);
    expect(isMenuOpen()).toBe(false);
    await wait(550);
    await commands.pressAt(x, y);
    await expect.element(menu()).toBeVisible();
  });

  test("Escape closes the menu first, then the dialog, and never the toast", async () => {
    render(
      <>
        <Toast />
        <dialog aria-label="Edit">
          <More />
        </dialog>
      </>,
    );
    await expect.poll(() => document.querySelector("dialog")).not.toBeNull();
    const dialog = document.querySelector("dialog")!;
    dialog.showModal();
    await trigger().click();
    await expect.element(item("Delete")).toHaveFocus();
    showUndo();
    await expect.poll(() => dialog.contains(shown())).toBe(true);
    const now = () => [isMenuOpen(), dialog.open, text()];
    expect(now()).toEqual([true, true, "Deleted"]);
    await userEvent.keyboard("{Escape}");
    await expect.poll(now).toEqual([false, true, "Deleted"]);
    await expect.element(trigger()).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect.poll(now).toEqual([false, false, "Deleted"]);
    await expect.poll(() => shown()!.closest("dialog")).toBeNull();
  });

  test("F6 closes the menu, and Escape on the toast does nothing", async () => {
    render(
      <>
        <More />
        <Toast />
      </>,
    );
    await trigger().click();
    await expect.element(item("Delete")).toHaveFocus();
    showUndo();
    await expect.poll(text).toBe("Deleted");
    await userEvent.keyboard("{F6}");
    await expect.poll(() => document.activeElement).toBe(shown());
    await expect.poll(isMenuOpen).toBe(false);
    await userEvent.keyboard("{Escape}");
    expect(text()).toBe("Deleted");
    expect(document.activeElement).toBe(shown());
    await userEvent.keyboard("{F6}");
    await expect.element(trigger()).toHaveFocus();
  });
});

describe("fast presses on a menu", () => {
  test("its button opens and closes it each time, with a toast on the screen", async () => {
    render(
      <>
        <More />
        <Toast />
      </>,
    );
    await expect.element(trigger()).toBeVisible();
    showUndo();
    await expect.poll(text).toBe("Deleted");
    const seen: boolean[] = [];
    for (let times = 0; times < 6; times++) {
      await press(trigger());
      await wait(30);
      seen.push(isMenuOpen());
    }
    expect(seen).toEqual([true, false, true, false, true, false]);
  });

  test("an item that stays open counts each one, though each shows a toast", async () => {
    const changes = vi.fn(() => showUndo("Changed"));
    render(
      <>
        <Menu>
          <MenuTrigger style={TOP}>More</MenuTrigger>
          <MenuContent>
            <MenuCheckboxItem onCheckedChange={changes}>Hidden</MenuCheckboxItem>
          </MenuContent>
        </Menu>
        <Toast />
      </>,
    );
    await trigger().click();
    await expect.element(menu()).toBeVisible();
    await settle();
    const hidden = page.getByRole("menuitemcheckbox", { name: "Hidden" });
    for (let times = 1; times <= 6; times++) {
      await press(hidden);
      expect(changes).toHaveBeenCalledTimes(times);
    }
    for (let times = 7; times <= 10; times++) {
      await userEvent.keyboard(" ");
      expect(changes).toHaveBeenCalledTimes(times);
    }
  });

  test("open, choose, open, choose: every one of them counts", async () => {
    const deleted = vi.fn(() => showUndo());
    render(
      <>
        <More onDelete={deleted} />
        <Toast />
      </>,
    );
    await expect.element(trigger()).toBeVisible();
    for (let times = 1; times <= 4; times++) {
      await press(trigger());
      await expect.element(menu()).toBeVisible();
      await press(item("Delete"));
      expect(deleted).toHaveBeenCalledTimes(times);
      await expect.poll(isMenuOpen).toBe(false);
    }
    // And with the keyboard, where Enter opens it and chooses.
    for (let times = 5; times <= 7; times++) {
      await userEvent.keyboard("{Enter}");
      await expect.element(item("Delete")).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      expect(deleted).toHaveBeenCalledTimes(times);
      await expect.element(trigger()).toHaveFocus();
    }
  });
});
