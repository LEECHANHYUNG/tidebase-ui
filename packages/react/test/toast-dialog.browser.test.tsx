import { Button } from "@tidebase-ui/react";
import {
  closeToast,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  showToast,
  Toast,
} from "@tidebase-ui/react/experimental";
import { type CSSProperties, type ReactNode, useRef, useState } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { commands, page, server, userEvent } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { expectAccessible } from "./axe.ts";
import { TAB } from "./keys.ts";
import { render, watchProblems } from "./render.tsx";

// What only goes wrong when one of our dialogs and a toast are on the screen together.

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const button = (name: string) => page.getByRole("button", { name, exact: true });
const shown = () => document.querySelector<HTMLElement>("section[popover]");
const text = () => shown()?.querySelector("p")?.textContent;
const opened = () => [...document.querySelectorAll("dialog:modal")].length;
/** Both slide or fade in, and what moves cannot be pressed at a place that was read before. */
const settle = async () => {
  await wait(50);
  // One of them is cancelled when the toast moves into a dialog.
  await Promise.allSettled(document.getAnimations().map((it) => it.finished));
};
type Point = [x: number, y: number];
const middleOf = (element: Element): Point => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return [Math.round(left + width / 2), Math.round(top + height / 2)];
};
const inToast = (name: string) =>
  [...(shown()?.querySelectorAll("button") ?? [])].find(
    (it) => (it.getAttribute("aria-label") ?? it.textContent) === name,
  )!;

function showUndo(title = "Deleted") {
  const [onSelect, onClose] = [vi.fn(), vi.fn()];
  showToast({ title, action: { label: "Undo", onSelect }, onClose });
  return { onSelect, onClose };
}

/** Something around that point, much larger than a button. */
const around = ([x, y]: Point): CSSProperties => ({
  position: "fixed",
  left: x - 60,
  top: y - 30,
  width: 120,
  height: 60,
});

/** Where the buttons of a toast are, which has the same words later. */
async function findPlaces() {
  render(<Toast />);
  showUndo();
  await expect.poll(text).toBe("Deleted");
  await settle();
  const places = { Undo: middleOf(inToast("Undo")), Close: middleOf(inToast("Close")) };
  closeToast();
  await expect.poll(shown).toBeNull();
  await wait(550);
  return places;
}

const Edit = ({ children, onSave }: { children?: ReactNode; onSave?: () => void }) => (
  <Dialog>
    <DialogTrigger render={<Button>Edit</Button>} />
    <DialogContent>
      <DialogTitle>Edit the entry</DialogTitle>
      {children}
      <DialogActions>
        <DialogClose render={<Button variant="subtle">Cancel</Button>} />
        <Button onClick={onSave}>Save</Button>
      </DialogActions>
    </DialogContent>
  </Dialog>
);

interface AskProps {
  yes?: CSSProperties;
  onYes: () => void;
  isGone?: boolean;
}

/** A list with one entry, which asks before it is deleted. */
function Ask({ yes, onYes, isGone = false }: AskProps) {
  const [open, setOpen] = useState(false);
  const [has, setHas] = useState(true);
  const title = useRef<HTMLHeadingElement>(null);
  return (
    <>
      <h1 ref={title} tabIndex={-1}>
        Entries
      </h1>
      {has && <button onClick={() => setOpen(true)}>Delete</button>}
      <Dialog role="alertdialog" open={open} onOpenChange={setOpen} returnFocus={title}>
        <DialogContent>
          <DialogTitle>Delete the entry?</DialogTitle>
          <DialogDescription>It is gone for good.</DialogDescription>
          <DialogActions>
            <DialogClose render={<Button variant="subtle">Cancel</Button>} />
            <button
              style={yes}
              onClick={() => {
                setOpen(false);
                if (isGone) setHas(false);
                onYes();
              }}
            >
              Yes
            </button>
          </DialogActions>
        </DialogContent>
      </Dialog>
      <Toast />
    </>
  );
}

let problems: ReturnType<typeof watchProblems>;
beforeEach(() => {
  problems = watchProblems();
});
afterEach(async () => {
  closeToast();
  expect(problems).toEqual([]);
  // The next test begins with someone else.
  await wait(550);
});

describe("a toast while a dialog is open", () => {
  test.each(["before", "after"])(
    "that is shown %s it opens lies in it, can be read, and runs with one press",
    async (when) => {
      render(
        <>
          <Edit />
          <Toast />
        </>,
      );
      let toast: ReturnType<typeof showUndo> | undefined;
      if (when === "before") {
        toast = showUndo();
        await expect.poll(text).toBe("Deleted");
      }
      await button("Edit").click();
      await expect.poll(opened).toBe(1);
      toast ??= showUndo();
      await expect.poll(() => shown()?.closest("dialog:modal") != null).toBe(true);
      await settle();
      const undo = inToast("Undo");
      expect(document.elementFromPoint(...middleOf(undo))?.closest("button")).toBe(undo);
      await expectAccessible(document.querySelector("dialog:modal")!);
      await wait(550);
      await commands.pressAt(...middleOf(undo));
      expect(toast.onSelect).toHaveBeenCalledTimes(1);
      await expect.poll(shown).toBeNull();
      expect(opened()).toBe(1);
    },
  );

  test("can be reached with Tab, and focus goes back into the dialog", async () => {
    render(
      <>
        <Edit />
        <Toast />
      </>,
    );
    await button("Edit").click();
    await expect.poll(opened).toBe(1);
    const { onSelect } = showUndo();
    await expect.poll(() => shown()?.closest("dialog:modal") != null).toBe(true);
    (button("Save").element() as HTMLElement).focus();
    await userEvent.keyboard(TAB);
    await expect.poll(() => shown()?.contains(document.activeElement)).toBe(true);
    for (let it = 0; it < 3 && document.activeElement !== inToast("Undo"); it++)
      await userEvent.keyboard(TAB);
    await userEvent.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledTimes(1);
    await expect.poll(shown).toBeNull();
    await expect.element(button("Save")).toHaveFocus();
    expect(opened()).toBe(1);
  });

  const pointers =
    server.browser === "chromium" ? (["mouse", "touch"] as const) : ["mouse" as const];
  test.each(
    pointers.flatMap((by) =>
      (["Undo", "Close"] as const).flatMap((name) =>
        (["the backdrop", "a button"] as const).map((behind) => ({ by, name, behind })),
      ),
    ),
  )("$by: $name twice, with $behind of the dialog behind it, does only that", async (it) => {
    const { by, name, behind } = it;
    const places = await findPlaces();
    const onSave = vi.fn();
    render(
      <>
        <Edit>
          {behind === "a button" && (
            <button style={around(places[name])} onClick={onSave}>
              Behind
            </button>
          )}
        </Edit>
        <Toast />
      </>,
    );
    await button("Edit").click();
    await expect.poll(opened).toBe(1);
    const { onSelect, onClose } = showUndo();
    await expect.poll(() => shown()?.closest("dialog:modal") != null).toBe(true);
    await settle();
    await wait(550);
    const at = middleOf(inToast(name));
    // What is there once it is gone.
    const below = document.elementsFromPoint(...at).find((el) => !shown()!.contains(el));
    expect(below?.tagName).toBe(behind === "a button" ? "BUTTON" : "DIALOG");
    await commands.pressOnTime([0, 90, 180].map((after) => ({ after, by, at })));
    await expect.poll(shown).toBeNull();
    await wait(100);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledTimes(name === "Undo" ? 1 : 0);
    expect(onSave).not.toHaveBeenCalled();
    expect(opened()).toBe(1);

    // Whoever means it needs only one press.
    await wait(550);
    await commands.pressOnTime([{ after: 0, by, at }]);
    if (behind === "a button") await expect.poll(() => onSave.mock.calls.length).toBe(1);
    else await expect.poll(opened).toBe(0);
  });
});

describe("Yes, which deletes and shows a toast", () => {
  const pointers =
    server.browser === "chromium" ? (["mouse", "touch"] as const) : ["mouse" as const];
  test.each(pointers.flatMap((by) => [1, 14].map((more) => ({ by, more }))))(
    "$by: $more more fast presses there do not undo it",
    async ({ by, more }) => {
      const { Undo: at } = await findPlaces();
      const toasts: ReturnType<typeof showUndo>[] = [];
      render(<Ask yes={around(at)} onYes={() => toasts.push(showUndo())} />);
      await button("Delete").click();
      await expect.poll(opened).toBe(1);
      await settle();
      await wait(550);
      // The last of them comes 1.7 s after the first. A toast alone would take it by then.
      const presses = Array.from({ length: more + 1 }, (_, it) => ({ after: it * 120, by, at }));
      await commands.pressOnTime(presses);
      await expect.poll(text).toBe("Deleted");
      await wait(100);
      expect(toasts).toHaveLength(1);
      expect(toasts[0]!.onSelect).not.toHaveBeenCalled();
      expect(opened()).toBe(0);
      // It was under the presses all the time.
      await settle();
      expect(document.elementFromPoint(...at)?.closest("button")).toBe(inToast("Undo"));

      await wait(550);
      await commands.pressOnTime([{ after: 0, by, at }]);
      await expect.poll(() => toasts[0]!.onSelect.mock.calls.length).toBe(1);
    },
  );

  // Playwright's Firefox waits with every press until the page is free.
  test.runIf(server.browser !== "firefox")(
    "a press where Undo will be, while the page stands still, does not undo it",
    async () => {
      const { Undo: at } = await findPlaces();
      const toasts: ReturnType<typeof showUndo>[] = [];
      const yes: Point = [at[0], 60];
      const onYes = () => {
        toasts.push(showUndo());
        const end = performance.now() + 400;
        while (performance.now() < end);
      };
      render(<Ask yes={around(yes)} onYes={onYes} />);
      await button("Delete").click();
      await expect.poll(opened).toBe(1);
      await settle();
      await wait(550);
      await commands.pressOnTime([
        { after: 0, by: "mouse", at: yes },
        { after: 150, by: "mouse", at },
      ]);
      await expect.poll(text).toBe("Deleted");
      await wait(100);
      expect(toasts[0]!.onSelect).not.toHaveBeenCalled();
      expect(opened()).toBe(0);
    },
  );

  test("Enter that is held down on it neither opens the question again nor undoes it", async () => {
    const toasts: ReturnType<typeof showUndo>[] = [];
    render(<Ask onYes={() => toasts.push(showUndo())} />);
    await button("Delete").click();
    await expect.poll(opened).toBe(1);
    (button("Yes").element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter>8/}");
    await expect.poll(text).toBe("Deleted");
    await wait(100);
    expect(toasts).toHaveLength(1);
    expect(toasts[0]!.onSelect).not.toHaveBeenCalled();
    expect(opened()).toBe(0);
  });

  test.each([false, true])(
    "focus goes where the dialog says, and from there to the toast and back (row gone: %s)",
    async (isGone) => {
      const toasts: ReturnType<typeof showUndo>[] = [];
      render(<Ask isGone={isGone} onYes={() => toasts.push(showUndo())} />);
      await userEvent.click(button("Delete"));
      await expect.poll(opened).toBe(1);
      (button("Yes").element() as HTMLElement).focus();
      await userEvent.keyboard("{Enter}");
      await expect.poll(text).toBe("Deleted");
      const heading = page.getByRole("heading", { name: "Entries" });
      await expect.element(heading).toHaveFocus();
      expect(shown()?.closest("dialog")).toBeNull();
      await userEvent.keyboard("{F6}");
      await expect.poll(() => document.activeElement).toBe(shown());
      inToast("Undo").focus();
      await userEvent.keyboard("{Enter}");
      expect(toasts[0]!.onSelect).toHaveBeenCalledTimes(1);
      await expect.element(heading).toHaveFocus();
    },
  );
});

describe("Escape", () => {
  test("closes a menu, the dialog on top and the one below, one each, and never the toast", async () => {
    render(
      <>
        <Edit>
          <Dialog>
            <DialogTrigger>Next</DialogTrigger>
            <DialogContent aria-label="Next one">
              <Menu>
                <MenuTrigger>More</MenuTrigger>
                <MenuContent>
                  <MenuItem onSelect={() => {}}>First</MenuItem>
                </MenuContent>
              </Menu>
            </DialogContent>
          </Dialog>
        </Edit>
        <Toast />
      </>,
    );
    await button("Edit").click();
    await expect.poll(opened).toBe(1);
    // They lie at about the same place, and nobody means the next one that fast.
    await wait(550);
    await button("Next").click();
    await expect.poll(opened).toBe(2);
    await wait(550);
    await button("More").click();
    await expect.element(page.getByRole("menuitem", { name: "First" })).toHaveFocus();
    showUndo();
    const around = () => shown()?.closest("dialog:modal")?.getAttribute("aria-label");
    await expect.poll(around).toBe("Next one");
    const now = () => [page.getByRole("menu").query() !== null, opened(), text()];
    expect(now()).toEqual([true, 2, "Deleted"]);
    await userEvent.keyboard("{Escape}");
    await expect.poll(now).toEqual([false, 2, "Deleted"]);
    await expect.element(button("More")).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect.poll(now).toEqual([false, 1, "Deleted"]);
    await expect.element(button("Next")).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect.poll(now).toEqual([false, 0, "Deleted"]);
    await expect.element(button("Edit")).toHaveFocus();
    await expect.poll(() => shown()?.closest("dialog") ?? null).toBeNull();
  });

  test("on the toast closes the dialog around it, and focus goes back to what opened that", async () => {
    render(
      <>
        <Edit />
        <Toast />
      </>,
    );
    await button("Edit").click();
    await expect.poll(opened).toBe(1);
    showUndo();
    await expect.poll(() => shown()?.closest("dialog:modal") != null).toBe(true);
    await userEvent.keyboard("{F6}");
    await expect.poll(() => document.activeElement).toBe(shown());
    await userEvent.keyboard("{Escape}");
    await expect.poll(opened).toBe(0);
    expect(text()).toBe("Deleted");
    // The dialog gives it back to what has opened it, as without a toast.
    await expect.element(button("Edit")).toHaveFocus();
    await expect.poll(() => shown()?.closest("dialog") ?? null).toBeNull();
    expect(text()).toBe("Deleted");
  });
});
