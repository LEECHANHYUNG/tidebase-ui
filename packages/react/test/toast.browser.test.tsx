import {
  BottomTabs,
  BottomTabsItem,
  Button,
  koMessages,
  MessagesProvider,
  TextField,
} from "@tidebase-ui/react";
import {
  closeToast,
  showToast,
  Toast,
  type ToastCloseReason,
  type ToastOptions,
} from "@tidebase-ui/react/experimental";
import { List } from "lucide-react";
import {
  Activity,
  type ReactNode,
  Suspense,
  startTransition,
  use,
  useEffect,
  useLayoutEffect,
  useState,
} from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
// Where it breaks into lines depends on the font.
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import { expectAccessible, findViolations } from "./axe.ts";
import { SHIFT_TAB, TAB } from "./keys.ts";
import { container, hydrateFully, render, watchProblems } from "./render.tsx";

const button = (name: string) => page.getByRole("button", { name, exact: true });
const region = () => page.getByRole("region", { name: "Notification" });
/** The tag, or nothing. Does not wait. */
const shown = () => document.querySelector<HTMLElement>("section[popover]");
const text = () => shown()?.querySelector("p")?.textContent;
const boxOf = (element: Element) => element.getBoundingClientRect();
const frames = async (count = 2) => {
  for (let it = 0; it < count; it++) await new Promise((done) => requestAnimationFrame(done));
};
/** `expect.poll` moves a clock that stands still on by itself. This only waits for frames. */
async function until(look: () => unknown, wanted: unknown) {
  for (let it = 0; it < 120 && look() !== wanted; it++) await frames(1);
  expect(look()).toBe(wanted);
}
/** Everything that screen readers are told right now, and where. */
const said = () =>
  [...document.querySelectorAll("[data-tide-announcer] > *")].map((it) => it.textContent);
const saidIn = (parent: Element) =>
  [...parent.querySelectorAll(":scope > [data-tide-announcer] > *")].map((it) => it.textContent);

/** What a product does after it has deleted something. */
function showUndo(more: Partial<ToastOptions> = {}) {
  const [onSelect, onClose] = [vi.fn(), vi.fn()];
  showToast({ title: "Deleted", action: { label: "Undo", onSelect }, onClose, ...more });
  return { onSelect, onClose };
}
const reasonsOf = (onClose: ReturnType<typeof vi.fn>) =>
  onClose.mock.calls.map(([it]) => (it as { reason: ToastCloseReason }).reason);

afterEach(() => {
  vi.useRealTimers();
  closeToast();
  for (const it of document.querySelectorAll("[data-tide-announcer]")) it.remove();
  window.scrollTo(0, 0);
  // Any key ends the presses before it. A test is faster than two people, and its first press
  // would count as the second half of a double click at the end of the last test.
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "F9" }));
});

test("shows a title, a description, one button and one that closes it", async () => {
  render(<Toast />);
  expect(shown()).toBeNull();
  const { onSelect, onClose } = showUndo({ description: "Corner diner, 8,500 won" });
  await expect.element(region()).toBeVisible();
  await expect.element(region().getByText("Deleted")).toBeVisible();
  await expect.element(region().getByText("Corner diner, 8,500 won")).toBeVisible();
  await expect.element(button("Undo")).toBeVisible();
  // Halfway through, its colors are not there yet.
  await until(isSliding, false);
  await expectAccessible(document.body);
  await button("Close").click();
  await until(shown, null);
  expect(reasonsOf(onClose)).toEqual(["close-button"]);
  expect(onSelect).not.toHaveBeenCalled();
});

test.each(["light", "dark"])("in the %s theme nothing is hard to read or press", async (theme) => {
  document.documentElement.dataset.theme = theme;
  try {
    render(<Toast />);
    showUndo({ description: "Corner diner, 8,500 won" });
    await expect.element(button("Undo")).toBeVisible();
    // Halfway through, its colors are not there yet.
    await until(isSliding, false);
    expect(await findViolations(document.body)).toEqual([]);
  } finally {
    delete document.documentElement.dataset.theme;
  }
});

test("a word of the product or its language replaces each built-in one", async () => {
  render(
    <MessagesProvider messages={koMessages}>
      <Toast />
    </MessagesProvider>,
  );
  showToast({ title: "저장했어요" });
  await expect.element(page.getByRole("region", { name: "알림" })).toBeVisible();
  await expect.element(button("닫기")).toBeVisible();
  render(
    <MessagesProvider messages={koMessages}>
      <Toast label="새 소식" closeLabel="그만 보기" />
    </MessagesProvider>,
  );
  await expect.element(page.getByRole("region", { name: "새 소식" })).toBeVisible();
  await expect.element(button("그만 보기")).toBeVisible();
});

describe("the button", () => {
  test("runs once, after the toast has closed and the product was told", async () => {
    render(<Toast />);
    const seen: unknown[] = [];
    showToast({
      title: "Deleted",
      action: { label: "Undo", onSelect: () => seen.push(["onSelect", shown()]) },
      onClose: ({ reason }) => seen.push([reason, shown()]),
    });
    await expect.element(button("Undo")).toBeVisible();
    const undo = button("Undo").element() as HTMLElement;
    await button("Undo").click();
    undo.click();
    expect(seen).toEqual([
      ["select", null],
      ["onSelect", null],
    ]);
  });

  test("runs even if `onClose` fails, and it can show the next one", async () => {
    const failed = vi.fn((event: ErrorEvent) => event.preventDefault());
    window.addEventListener("error", failed);
    try {
      render(<Toast />);
      showToast({
        title: "Deleted",
        action: { label: "Undo", onSelect: () => showToast({ title: "It is back" }) },
        onClose: () => {
          throw new Error("mine");
        },
      });
      await button("Undo").click();
      await expect.element(region().getByText("It is back")).toBeVisible();
      expect(failed).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener("error", failed);
    }
  });
});

describe("a new one", () => {
  test("takes the place of the last one at once, with its button", async () => {
    render(<Toast />);
    const first = showUndo();
    await expect.element(button("Undo")).toBeVisible();
    showToast({ title: "Saved" });
    await expect.element(region().getByText("Saved")).toBeVisible();
    expect(document.querySelectorAll("section[popover]")).toHaveLength(1);
    expect(region().getByText("Deleted").query()).toBeNull();
    expect(button("Undo").query()).toBeNull();
    expect(reasonsOf(first.onClose)).toEqual(["replaced"]);
    expect(first.onSelect).not.toHaveBeenCalled();
  });

  test("is shown even if the last one fails to hear that it is over", async () => {
    const failed = vi.fn((event: ErrorEvent) => event.preventDefault());
    window.addEventListener("error", failed);
    try {
      render(<Toast />);
      showUndo({
        onClose: () => {
          throw new Error("mine");
        },
      });
      expect(() => showToast({ title: "Saved" })).not.toThrow();
      await until(text, "Saved");
      expect(failed).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener("error", failed);
    }
  });

  test("can come from `onClose` of the last one", async () => {
    render(<Toast />);
    showUndo({ onClose: () => showToast({ title: "From the first" }) });
    await until(text, "Deleted");
    const second = vi.fn();
    showToast({ title: "Second", onClose: second });
    await until(text, "From the first");
    expect(reasonsOf(second)).toEqual(["replaced"]);
  });

  test("does not get a press that began on the last one", async () => {
    render(<Toast />);
    const first = showUndo();
    await expect.element(button("Undo")).toBeVisible();
    await commands.holdMouse("section[popover] button:first-child", true);
    const second = showUndo({ title: "Deleted another" });
    await until(text, "Deleted another");
    await commands.releaseMouse();
    await frames();
    expect(first.onSelect).not.toHaveBeenCalled();
    expect(second.onSelect).not.toHaveBeenCalled();
    expect(text()).toBe("Deleted another");
  });
});

describe("its time", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
  });
  const pass = (ms: number) => vi.advanceTimersByTime(ms);

  test("is 5 seconds, and 10 with a button", async () => {
    render(<Toast />);
    const onClose = vi.fn();
    showToast({ title: "Saved", onClose });
    await until(text, "Saved");
    pass(4999);
    expect(text()).toBe("Saved");
    pass(1);
    expect(shown()).toBeNull();
    expect(reasonsOf(onClose)).toEqual(["timeout"]);

    const undo = showUndo();
    await until(text, "Deleted");
    pass(9999);
    expect(text()).toBe("Deleted");
    pass(1);
    expect(shown()).toBeNull();
    pass(60_000);
    expect(reasonsOf(undo.onClose)).toEqual(["timeout"]);
    expect(undo.onSelect).not.toHaveBeenCalled();
  });

  test("starts anew with a new one", async () => {
    render(<Toast />);
    showToast({ title: "First" });
    await until(text, "First");
    pass(4000);
    showToast({ title: "Second" });
    await until(text, "Second");
    pass(4999);
    expect(text()).toBe("Second");
    pass(1);
    expect(shown()).toBeNull();
  });

  test("stands still while a button has focus, and goes on from there", async () => {
    render(
      <>
        <button type="button">Page</button>
        <Toast />
      </>,
    );
    await expect.element(button("Page")).toBeVisible();
    showUndo();
    await until(text, "Deleted");
    pass(9000);
    (button("Page").element() as HTMLElement).focus();
    await userEvent.keyboard("{F6}");
    await userEvent.keyboard(TAB);
    await expect.element(button("Undo")).toHaveFocus();
    pass(60_000);
    expect(text()).toBe("Deleted");
    await userEvent.keyboard("{F6}");
    await expect.element(button("Page")).toHaveFocus();
    pass(999);
    expect(text()).toBe("Deleted");
    pass(1);
    expect(shown()).toBeNull();
  });

  test("stands still under a mouse, also for the next one, and goes on when it leaves", async () => {
    render(<Toast />);
    showToast({ title: "Saved" });
    await until(text, "Saved");
    pass(3000);
    await commands.holdMouse("section[popover]", false);
    pass(60_000);
    expect(text()).toBe("Saved");
    showToast({ title: "Saved again" });
    await until(text, "Saved again");
    pass(60_000);
    expect(text()).toBe("Saved again");
    await commands.releaseMouse();
    pass(4999);
    expect(text()).toBe("Saved again");
    pass(1);
    expect(shown()).toBeNull();
  });

  // What a finger does in a real browser is in the tests of the trial app.
  test("stands still under a finger, wherever that lets go", async () => {
    render(<Toast />);
    showToast({ title: "Saved" });
    await until(text, "Saved");
    const send = (type: string, target: Element, pointerId: number) =>
      target.dispatchEvent(
        new PointerEvent(type, { pointerType: "touch", pointerId, bubbles: true, composed: true }),
      );
    const words = shown()!.querySelector("p")!;
    pass(3000);
    for (const id of [1, 2]) for (const it of ["over", "down"]) send(`pointer${it}`, words, id);
    pass(60_000);
    send("pointerup", document.body, 1);
    pass(60_000);
    expect(text()).toBe("Saved");
    send("pointercancel", document.body, 2);
    pass(1999);
    expect(text()).toBe("Saved");
    pass(1);
    expect(shown()).toBeNull();
  });
});

describe("outside of React", () => {
  test("`closeToast()` closes it, and does nothing without one", async () => {
    render(<Toast />);
    const { onClose } = showUndo();
    await until(text, "Deleted");
    closeToast();
    closeToast();
    await until(shown, null);
    expect(reasonsOf(onClose)).toEqual(["program"]);
  });

  test("before there is a <Toast /> the last one waits, and its time starts when it shows", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
    const [first, second] = [vi.fn(), vi.fn()];
    showToast({ title: "First", onClose: first });
    showToast({ title: "Second", onClose: second });
    vi.advanceTimersByTime(9999);
    render(<Toast />);
    await until(text, "Second");
    expect(reasonsOf(first)).toEqual(["replaced"]);
    vi.advanceTimersByTime(4999);
    expect(text()).toBe("Second");
    vi.advanceTimersByTime(1);
    expect(shown()).toBeNull();
    expect(reasonsOf(second)).toEqual(["timeout"]);
  });

  test("without a <Toast /> it is given up after 10 seconds, and the console says why", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
    const problems = watchProblems();
    const { onClose } = showUndo();
    vi.advanceTimersByTime(9999);
    expect([onClose.mock.calls, problems]).toEqual([[], []]);
    vi.advanceTimersByTime(1);
    expect(reasonsOf(onClose)).toEqual(["unmount"]);
    expect(String(problems)).toContain("there is no <Toast /> on the page");
    render(<Toast />);
    await frames(4);
    expect(shown()).toBeNull();
    expect(problems).toHaveLength(1);
  });

  test("the console says so if it has no words", () => {
    const problems = watchProblems();
    showToast({ title: "", action: { label: "", onSelect() {} } });
    expect(String(problems)).toContain("no `title`");
    expect(String(problems)).toContain("no `label`");
  });

  test("works from an effect, and from a transition that is not over", async () => {
    const problems = watchProblems();
    function Effects() {
      useLayoutEffect(() => showToast({ title: "From a layout effect" }), []);
      useEffect(() => showToast({ title: "From an effect" }), []);
      return <Toast />;
    }
    render(<Effects />);
    await until(text, "From an effect");

    let finish = () => {};
    const waiting = new Promise<void>((done) => {
      finish = done;
    });
    function Save() {
      const [isSaved, setSaved] = useState(false);
      return (
        <button
          type="button"
          onClick={() =>
            startTransition(async () => {
              setSaved(true);
              showToast({ title: "From a transition" });
              await waiting;
            })
          }
        >
          {isSaved ? "Saved" : "Save"}
        </button>
      );
    }
    render(
      <>
        <Effects />
        <Save />
      </>,
    );
    await button("Save").click();
    await until(text, "From a transition");
    expect(button("Save").query()).not.toBeNull();
    finish();
    await expect.element(button("Saved")).toBeVisible();
    expect(problems).toEqual([]);
  });
});

/** Opens on `showModal()`, as every dialog of tidebase does. */
const dialog = (name: string) => document.querySelector<HTMLDialogElement>(`dialog#${name}`)!;
/** Slides in, or did it stop? The place of the words does not say, as that is the same soon. */
const isSliding = () =>
  shown()!
    .querySelector("div")!
    .getAnimations()
    .some((it) => it.playState === "running");

describe("with a modal dialog", () => {
  const draw = (more?: ReactNode) =>
    render(
      <>
        <button type="button">Page</button>
        <Toast />
        <dialog id="second" aria-label="Second">
          <p>Second</p>
        </dialog>
        <dialog id="first" aria-label="First">
          <TextField aria-label="Shop" />
          {more}
        </dialog>
      </>,
    );

  test("that is open already, it shows on top and can be pressed", async () => {
    draw();
    await expect.poll(() => dialog("first")).not.toBeNull();
    dialog("first").showModal();
    const { onSelect } = showUndo();
    await expect.element(button("Undo")).toBeVisible();
    await until(isSliding, false);
    await expectAccessible(document.body);
    await button("Undo").click();
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(dialog("first").open).toBe(true);
  });

  test("that opens later, it goes there, and back when that closes, without sliding in again", async () => {
    draw();
    const { onSelect, onClose } = showUndo();
    await until(text, "Deleted");
    await expect.poll(isSliding).toBe(false);
    const before = boxOf(shown()!);
    for (const change of [() => dialog("first").showModal(), () => dialog("first").close()]) {
      change();
      await frames(1);
      expect(isSliding()).toBe(false);
      expect(boxOf(shown()!)).toEqual(before);
      expect(shown()!.closest("dialog:modal") !== null).toBe(dialog("first").open);
    }
    dialog("first").showModal();
    await frames(1);
    await button("Undo").click();
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(reasonsOf(onClose)).toEqual(["select"]);
  });

  test("that goes away with it inside, it comes back", async () => {
    draw();
    await expect.poll(() => dialog("first")).not.toBeNull();
    dialog("first").showModal();
    const { onSelect, onClose } = showUndo();
    await until(text, "Deleted");
    render(
      <>
        <button type="button">Page</button>
        <Toast />
      </>,
    );
    await expect.poll(() => dialog("first")).toBeNull();
    await frames(1);
    expect(onClose).not.toHaveBeenCalled();
    await button("Undo").click();
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  test.each([
    ["first", "second"],
    ["second", "first"],
  ])("of two, with %s below %s, it goes to the top one", async (below, above) => {
    draw();
    await expect.poll(() => dialog("first")).not.toBeNull();
    dialog(below).showModal();
    dialog(above).showModal();
    const { onSelect } = showUndo();
    await until(text, "Deleted");
    expect(shown()!.closest("dialog")?.id).toBe(above);
    dialog(above).close();
    await frames(1);
    expect(shown()!.closest("dialog")?.id).toBe(below);
    dialog(above).showModal();
    await frames(1);
    await button("Undo").click();
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  test("inside of another one it goes to the inner one, and one that is no modal changes nothing", async () => {
    draw(
      <dialog id="inner" aria-label="Inner">
        <p>Inner</p>
      </dialog>,
    );
    await expect.poll(() => dialog("first")).not.toBeNull();
    dialog("second").show();
    showUndo();
    await until(text, "Deleted");
    expect(shown()!.closest("dialog")).toBeNull();
    dialog("first").showModal();
    dialog("inner").showModal();
    await frames(1);
    expect(shown()!.closest("dialog")?.id).toBe("inner");
    await button("Close").click();
    await until(shown, null);
  });

  test("the look of the dialog does not change where it is, or how it looks", async () => {
    draw();
    showUndo();
    await until(text, "Deleted");
    await expect.poll(isSliding).toBe(false);
    const look = () => {
      const words = shown()!.querySelector("p")!;
      const { color, fontSize, textAlign, textTransform, letterSpacing } = getComputedStyle(words);
      return [boxOf(shown()!).toJSON(), color, fontSize, textAlign, textTransform, letterSpacing];
    };
    const before = look();
    dialog("first").style.cssText =
      "transform: scale(0.5); overflow: hidden; width: 80px; color: red; font: 40px serif; text-align: right; text-transform: uppercase; letter-spacing: 1em; visibility: hidden";
    dialog("first").showModal();
    await frames(1);
    expect(shown()!.closest("dialog")?.id).toBe("first");
    expect(look()).toEqual(before);
    await button("Undo").click();
  });

  test("a press on it is no press on the dialog", async () => {
    const pressed = vi.fn();
    render(
      <>
        <Toast />
        <dialog id="first" aria-label="First" onPointerDown={pressed}>
          <p>First</p>
        </dialog>
      </>,
    );
    await expect.poll(() => dialog("first")).not.toBeNull();
    dialog("first").addEventListener("click", pressed);
    dialog("first").showModal();
    showUndo();
    await until(text, "Deleted");
    await button("Undo").click();
    expect(pressed).not.toHaveBeenCalled();
  });

  test("the keys reach it from inside, and focus goes back there", async () => {
    draw();
    await expect.poll(() => dialog("first")).not.toBeNull();
    dialog("first").showModal();
    await page.getByRole("textbox", { name: "Shop" }).click();
    const { onSelect } = showUndo();
    await until(text, "Deleted");
    await userEvent.keyboard("{F6}");
    await userEvent.keyboard(TAB);
    await userEvent.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledTimes(1);
    await expect.element(page.getByRole("textbox", { name: "Shop" })).toHaveFocus();
    expect(dialog("first").open).toBe(true);
  });

  test("when that goes away while the button has focus, the button keeps it", async () => {
    draw();
    await expect.poll(() => dialog("first")).not.toBeNull();
    dialog("first").showModal();
    showUndo();
    await until(text, "Deleted");
    await userEvent.keyboard("{F6}");
    await userEvent.keyboard(TAB);
    await expect.element(button("Undo")).toHaveFocus();
    render(
      <>
        <button type="button">Page</button>
        <Toast />
      </>,
    );
    await expect.poll(() => dialog("first")).toBeNull();
    await frames(1);
    await expect.element(button("Undo")).toHaveFocus();
  });
});

describe("screen readers", () => {
  test("hear the title, the description and the button, and nothing on the screen is live", async () => {
    render(<Toast />);
    showUndo({ description: "Corner diner." });
    await expect.poll(said).toEqual(["Deleted. Corner diner. Undo."]);
    expect(shown()!.closest("[aria-live], [role=status], [role=alert]")).toBeNull();
    expect(shown()!.querySelector("[aria-live], [role=status], [role=alert]")).toBeNull();
    showToast({ title: "Saved!" });
    await expect.poll(said).toEqual(["Saved!"]);
    closeToast();
    await expect.poll(said).toEqual([]);
  });

  test("a button that is pending and a toast do not take away each other's words", async () => {
    const draw = (pending: boolean) =>
      render(
        <>
          <Button pending={pending}>Save</Button>
          <Toast />
        </>,
      );
    draw(true);
    await expect.poll(said).toEqual(["In progress"]);
    showToast({ title: "Deleted" });
    await expect.poll(said).toEqual(["In progress", "Deleted."]);
    draw(false);
    await expect.poll(said).toEqual(["Deleted."]);
    draw(true);
    await expect.poll(said).toEqual(["Deleted.", "In progress"]);
    closeToast();
    await expect.poll(said).toEqual(["In progress"]);
  });

  test.each([
    ["shows it and then closes the dialog", 0],
    ["closes the dialog and then shows it", undefined],
    ["shows it, and the dialog takes a moment to close", 400],
  ])("saving %s: they hear it once, where they are then", async (_name, wait) => {
    render(
      <>
        <Toast />
        <dialog id="first" aria-label="First">
          <Button pending>Save</Button>
        </dialog>
      </>,
    );
    await expect.poll(() => dialog("first")).not.toBeNull();
    dialog("first").showModal();
    if (wait === undefined) dialog("first").close();
    showToast({ title: "Saved" });
    if (wait) await new Promise((done) => setTimeout(done, wait));
    if (wait !== undefined) dialog("first").close();
    await expect.poll(() => saidIn(document.body).filter((it) => it === "Saved.")).toHaveLength(1);
    await new Promise((done) => setTimeout(done, 300));
    expect(said().filter((it) => it === "Saved.")).toHaveLength(1);
    expect(saidIn(document.body)).toContain("Saved.");
  });

  test("a dialog that opens over it says it inside, and one that comes much later does not", async () => {
    render(
      <>
        <Toast />
        <dialog id="first" aria-label="First">
          <p>First</p>
        </dialog>
      </>,
    );
    await expect.poll(() => dialog("first")).not.toBeNull();
    showUndo();
    await expect.poll(said).toEqual(["Deleted. Undo."]);
    dialog("first").showModal();
    await expect.poll(() => saidIn(dialog("first"))).toEqual(["Deleted. Undo."]);
    expect(said()).toHaveLength(1);
    await new Promise((done) => setTimeout(done, 1100));
    dialog("first").close();
    await frames();
    await new Promise((done) => setTimeout(done, 300));
    expect(saidIn(document.body)).toEqual([]);
  });
});

describe("focus", () => {
  const draw = () =>
    render(
      <>
        <button type="button">Before</button>
        <TextField aria-label="Shop" />
        <Toast />
      </>,
    );
  const shop = () => page.getByRole("textbox", { name: "Shop" });

  test("stays where it is when one comes, is replaced and goes", async () => {
    draw();
    await shop().click();
    showUndo();
    await until(text, "Deleted");
    await expect.element(shop()).toHaveFocus();
    showToast({ title: "Saved" });
    await until(text, "Saved");
    closeToast();
    await until(shown, null);
    await expect.element(shop()).toHaveFocus();
  });

  test("F6 goes there and back, and belongs to the browser without a toast", async () => {
    draw();
    await shop().click();
    const pressed: boolean[] = [];
    const listen = (event: KeyboardEvent) => pressed.push(event.defaultPrevented);
    window.addEventListener("keydown", listen);
    try {
      const press = () =>
        document.activeElement!.dispatchEvent(
          new KeyboardEvent("keydown", { key: "F6", bubbles: true, cancelable: true }),
        );
      press();
      showUndo();
      await until(text, "Deleted");
      press();
      await expect.element(region()).toHaveFocus();
      press();
      await expect.element(shop()).toHaveFocus();
      closeToast();
      await until(shown, null);
      press();
      expect(pressed).toEqual([false, true, true, false]);
    } finally {
      window.removeEventListener("keydown", listen);
    }
  });

  test("F6 while a character is put together, held down, or with another key does nothing", async () => {
    draw();
    await shop().click();
    showUndo();
    await until(text, "Deleted");
    const others = [{ isComposing: true }, { repeat: true }, { shiftKey: true }, { ctrlKey: true }];
    for (const more of others) {
      document.activeElement!.dispatchEvent(
        new KeyboardEvent("keydown", { key: "F6", bubbles: true, cancelable: true, ...more }),
      );
      await expect.element(shop()).toHaveFocus();
    }
  });

  test("F6 shows where focus is, and Tab goes on to the buttons", async () => {
    draw();
    await shop().click();
    showUndo();
    await until(text, "Deleted");
    await userEvent.keyboard("{F6}");
    await expect.element(region()).toHaveFocus();
    expect(getComputedStyle(shown()!)).toMatchObject({
      outlineStyle: "solid",
      outlineWidth: "3px",
    });
    await userEvent.keyboard(TAB);
    await expect.element(button("Undo")).toHaveFocus();
    await userEvent.keyboard(TAB);
    await expect.element(button("Close")).toHaveFocus();
    await userEvent.keyboard(SHIFT_TAB);
    await expect.element(button("Undo")).toHaveFocus();
    await userEvent.keyboard("{F6}");
    await expect.element(shop()).toHaveFocus();
  });

  test("a press with the mouse leaves it in the field, on words and on buttons", async () => {
    draw();
    await shop().click();
    const { onSelect } = showUndo();
    await until(text, "Deleted");
    await region().getByText("Deleted").click();
    await expect.element(shop()).toHaveFocus();
    await button("Undo").click();
    expect(onSelect).toHaveBeenCalledTimes(1);
    await expect.element(shop()).toHaveFocus();
  });

  test.each([
    ["Undo", "Enter"],
    ["Undo", " "],
    ["Close", "Enter"],
    ["Close", " "],
  ])("%s with the key %j sends it back, and that writes and scrolls nothing", async (name, key) => {
    const value = "One line";
    render(
      <>
        <textarea aria-label="Memo" defaultValue={value} />
        <div style={{ height: 3000 }} />
        <Toast />
      </>,
    );
    const memo = page.getByRole("textbox", { name: "Memo" });
    await memo.click();
    window.scrollTo(0, 1500);
    showUndo();
    await until(text, "Deleted");
    await userEvent.keyboard("{F6}");
    await expect.element(region()).toHaveFocus();
    await userEvent.keyboard(TAB);
    if (name === "Close") await userEvent.keyboard(TAB);
    await expect.element(button(name)).toHaveFocus();
    // Tab itself never scrolls to something that is always on the screen.
    expect(window.scrollY).toBe(1500);
    await userEvent.keyboard(key === " " ? " " : "{Enter}");
    await until(shown, null);
    await expect.element(memo).toHaveFocus();
    await expect.element(memo).toHaveValue(value);
    expect(window.scrollY).toBe(1500);
  });

  test("a key that is held down does not press what gets focus back", async () => {
    const pressed = vi.fn();
    render(
      <>
        <button type="button" onClick={pressed}>
          Delete
        </button>
        <Toast />
      </>,
    );
    await expect.element(button("Delete")).toBeVisible();
    (button("Delete").element() as HTMLElement).focus();
    const { onSelect } = showUndo();
    await until(text, "Deleted");
    await userEvent.keyboard("{F6}");
    await userEvent.keyboard(TAB);
    // The second press without letting go in between is one that repeats.
    await userEvent.keyboard("{Enter>3/}");
    expect(onSelect).toHaveBeenCalledTimes(1);
    await expect.element(button("Delete")).toHaveFocus();
    expect(pressed).not.toHaveBeenCalled();
    // Any sooner it would count as the second of two fast ones.
    await new Promise((done) => setTimeout(done, 550));
    await userEvent.keyboard("{Enter}");
    expect(pressed).toHaveBeenCalledTimes(1);
  });

  test("a new one takes it from the old button to the whole, and closing still sends it back", async () => {
    draw();
    await shop().click();
    showUndo();
    await until(text, "Deleted");
    await userEvent.keyboard("{F6}");
    await userEvent.keyboard(TAB);
    await expect.element(button("Undo")).toHaveFocus();
    const second = showUndo({ title: "Deleted another" });
    await until(text, "Deleted another");
    await expect.element(region()).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(second.onSelect).not.toHaveBeenCalled();
    closeToast();
    await until(shown, null);
    await expect.element(shop()).toHaveFocus();
  });

  test("`onSelect` can move it somewhere else", async () => {
    draw();
    await shop().click();
    showToast({
      title: "Deleted",
      action: {
        label: "Undo",
        onSelect: () => (button("Before").element() as HTMLElement).focus(),
      },
    });
    await until(text, "Deleted");
    await userEvent.keyboard("{F6}");
    await userEvent.keyboard(TAB);
    await userEvent.keyboard("{Enter}");
    await frames();
    await expect.element(button("Before")).toHaveFocus();
  });

  test("if there is no way back, F6 at least lets go, and its time goes on", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
    render(<Toast />);
    showToast({ title: "Saved" });
    await until(text, "Saved");
    await userEvent.keyboard("{F6}");
    await expect.element(region()).toHaveFocus();
    vi.advanceTimersByTime(60_000);
    expect(text()).toBe("Saved");
    await userEvent.keyboard("{F6}");
    expect(document.activeElement).toBe(document.body);
    vi.advanceTimersByTime(5000);
    expect(shown()).toBeNull();
  });
});

describe("where it is", () => {
  const tabs = (names: string[], props: object = {}) => (
    <BottomTabs {...props}>
      {names.map((name) => (
        <BottomTabsItem key={name} icon={<List />} render={<a href={`#${name}`} />}>
          {name}
        </BottomTabsItem>
      ))}
    </BottomTabs>
  );
  /** As the article about the tabs at the bottom says. */
  const draw = (bar: ReactNode) =>
    render(
      <div style={{ display: "flex", flexDirection: "column", minHeight: "100dvh", margin: -8 }}>
        <main>Page</main>
        {bar}
        <Toast />
      </div>,
    );
  /** From the toast down to the bar, or to the end of the screen. */
  const gap = () => {
    const bar = document.querySelector("nav:not([hidden]) > ul");
    const end = bar ? boxOf(bar).top : document.documentElement.clientHeight;
    return Math.round(end - boxOf(shown()!).bottom);
  };

  test("without tabs it is at the end of the screen", async () => {
    draw(null);
    showUndo();
    await until(text, "Deleted");
    expect(gap()).toBe(16);
    const { left, right } = boxOf(shown()!);
    expect([left, document.documentElement.clientWidth - right]).toEqual([16, 16]);
  });

  test("right above the tabs, also when their names need two lines or they come and go", async () => {
    draw(tabs(["Summary", "List"]));
    showUndo();
    await until(text, "Deleted");
    expect(gap()).toBe(8);
    const low = boxOf(shown()!).bottom;

    draw(tabs(["What was spent in every single category of this month", "List"]));
    await expect.poll(() => boxOf(shown()!).bottom).toBeLessThan(low - 10);
    expect(gap()).toBe(8);

    draw(tabs(["Summary", "List"], { hidden: true }));
    await expect.poll(gap).toBe(16);
    // Still takes up its place, as one that fades out while the page scrolls.
    for (const style of [{ visibility: "hidden" }, { opacity: 0 }]) {
      draw(tabs(["Summary", "List"], { style }));
      await frames(4);
      expect(getComputedStyle(document.querySelector("nav")!)).toMatchObject(
        "opacity" in style ? { opacity: "0" } : style,
      );
      expect(document.documentElement.clientHeight - boxOf(shown()!).bottom).toBe(16);
    }
    draw(
      <Activity mode="hidden">
        <div>{tabs(["Summary", "List"])}</div>
      </Activity>,
    );
    await frames();
    expect(Math.round(document.documentElement.clientHeight - boxOf(shown()!).bottom)).toBe(16);
    draw(tabs(["Summary", "List"]));
    await expect.poll(gap).toBe(8);
    expect(boxOf(shown()!).bottom).toBe(low);
  });

  test("tabs that are somewhere else on the page do not move it", async () => {
    render(
      <>
        {tabs(["Summary", "List"], { style: { position: "static" } })}
        <div style={{ height: 2000 }} />
        <Toast />
      </>,
    );
    showUndo();
    await until(text, "Deleted");
    expect(document.documentElement.clientHeight - boxOf(shown()!).bottom).toBe(16);
  });

  test("a keyboard on the screen pushes it up, and it comes down with it", async () => {
    draw(tabs(["Summary", "List"]));
    showUndo();
    await until(text, "Deleted");
    const before = boxOf(shown()!).bottom;
    const real = window.visualViewport!;
    const spy = vi.spyOn(window, "visualViewport", "get").mockReturnValue({
      pageLeft: real.pageLeft,
      pageTop: real.pageTop,
      width: real.width,
      height: 300,
    } as VisualViewport);
    await expect.poll(() => boxOf(shown()!).bottom).toBe(284);
    spy.mockRestore();
    await expect.poll(() => boxOf(shown()!).bottom).toBe(before);
  });

  test("what is long breaks into lines on a narrow screen, and nothing sticks out", async () => {
    await page.viewport(320, 664);
    try {
      draw(tabs(["Summary", "List"]));
      showUndo({
        title: "모퉁이 식당 세 번째 골목 안쪽 지점의 내역을 지웠어요",
        description: "가나다라마바사아자차카타파하가나다라마바사아자차카타파하",
        action: { label: "지운 내역 모두 되돌리기", onSelect() {} },
      });
      await expect.element(button("지운 내역 모두 되돌리기")).toBeVisible();
      const box = boxOf(shown()!);
      expect([box.left, box.right]).toEqual([16, 304]);
      for (const it of shown()!.querySelectorAll("p, button")) {
        expect(boxOf(it).left).toBeGreaterThanOrEqual(box.left);
        expect(boxOf(it).right).toBeLessThanOrEqual(box.right);
      }
      // The buttons are below. The words are as far from one side as from the other.
      const words = shown()!.querySelector("p")!;
      expect(boxOf(button("Close").element()).top).toBeGreaterThan(boxOf(words).bottom);
      expect(boxOf(words).left - box.left).toBe(box.right - boxOf(words).right);
      await until(isSliding, false);
      await expectAccessible(document.body);
    } finally {
      await page.viewport(390, 664);
    }
  });
});

describe("a <Toast /> that goes and comes back", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
  });

  test.each([
    ["on another page", (key: string) => <Toast key={key} />, null],
    [
      "in an <Activity>",
      () => (
        <Activity mode="visible">
          <Toast />
        </Activity>
      ),
      <Activity key="same" mode="hidden">
        <Toast />
      </Activity>,
    ],
  ])("%s goes on with the same one, once", async (_name, visible, hidden) => {
    render(<div>{visible("one")}</div>);
    const { onClose } = showUndo();
    await until(text, "Deleted");
    vi.advanceTimersByTime(9000);
    render(<div>{hidden}</div>);
    await until(shown, null);
    expect(said()).toEqual([]);
    vi.advanceTimersByTime(9000);
    expect(onClose).not.toHaveBeenCalled();

    render(<div>{visible("two")}</div>);
    await until(text, "Deleted");
    expect(document.querySelectorAll("section[popover]")).toHaveLength(1);
    expect(isSliding()).toBe(false);
    vi.advanceTimersByTime(500);
    // They have heard it.
    expect(said()).toEqual([]);
    vi.advanceTimersByTime(499);
    expect(text()).toBe("Deleted");
    vi.advanceTimersByTime(1);
    expect(shown()).toBeNull();
    expect(reasonsOf(onClose)).toEqual(["timeout"]);
  });

  test("one that takes over at once from another hides nothing", async () => {
    render(<Toast key="one" />);
    const { onClose } = showUndo();
    await until(text, "Deleted");
    vi.advanceTimersByTime(4000);
    render(<Toast key="two" />);
    await frames(4);
    expect(text()).toBe("Deleted");
    expect(document.querySelectorAll("section[popover]")).toHaveLength(1);
    vi.advanceTimersByTime(5999);
    expect(text()).toBe("Deleted");
    vi.advanceTimersByTime(1);
    expect(shown()).toBeNull();
    expect(reasonsOf(onClose)).toEqual(["timeout"]);
  });

  test("hidden for longer than it waits, it does not show what is over", async () => {
    // Always the same element, so that React does not draw it again when it comes back.
    const toast = <Toast />;
    const draw = (mode: "visible" | "hidden") => render(<Activity mode={mode}>{toast}</Activity>);
    vi.spyOn(console, "error").mockImplementation(() => {});
    draw("visible");
    const { onClose } = showUndo();
    await until(text, "Deleted");
    draw("hidden");
    await until(shown, null);
    vi.advanceTimersByTime(10_000);
    expect(reasonsOf(onClose)).toEqual(["unmount"]);

    let wasThere = false;
    const watch = new MutationObserver(() => {
      wasThere ||= shown() !== null;
    });
    watch.observe(document.body, { childList: true, subtree: true });
    draw("visible");
    await frames(4);
    watch.disconnect();
    expect(wasThere).toBe(false);

    draw("hidden");
    await frames();
    showToast({ title: "Saved meanwhile" });
    draw("visible");
    await until(text, "Saved meanwhile");
  });

  test("while the page around it waits, as with `loading.tsx`, it stays", async () => {
    let finish = () => {};
    const loading = new Promise<void>((done) => {
      finish = done;
    });
    function Slow() {
      use(loading);
      return <p>Ready</p>;
    }
    const draw = (content: ReactNode) =>
      render(
        <>
          <Suspense fallback={<p>Loading</p>}>{content}</Suspense>
          <Toast />
        </>,
      );
    draw(<p>First page</p>);
    showUndo();
    await until(text, "Deleted");
    const tag = shown();
    draw(<Slow />);
    await expect.element(page.getByText("Loading")).toBeVisible();
    expect(shown()).toBe(tag);
    finish();
    await expect.element(page.getByText("Ready")).toBeVisible();
    expect(shown()).toBe(tag);
  });
});

test("only the first of two shows anything, and the console says so", async () => {
  const problems = watchProblems();
  render(
    <>
      <Toast />
      <Toast />
    </>,
  );
  showUndo();
  await until(text, "Deleted");
  expect(document.querySelectorAll("section[popover]")).toHaveLength(1);
  await expect.poll(() => String(problems)).toContain("more than one on the page");
});

test("it has the theme of the place where <Toast /> is", async () => {
  const colorIn = () => getComputedStyle(shown()!.querySelector("div")!).backgroundColor;
  const draw = (theme: string) =>
    render(
      <div data-theme={theme}>
        <Toast />
      </div>,
    );
  draw("light");
  showUndo();
  await until(text, "Deleted");
  await frames();
  const light = colorIn();
  draw("dark");
  await expect.poll(colorIn).not.toBe(light);
});

test("with less motion it fades in, but does not slide", async () => {
  const slides = () => {
    const [animation] = shown()!.querySelector("div")!.getAnimations();
    const [first] = (animation!.effect as KeyframeEffect).getKeyframes();
    return first !== undefined && "translate" in first;
  };
  render(<Toast />);
  showUndo();
  await until(text, "Deleted");
  expect(slides()).toBe(true);
  await commands.emulateMedia({ reducedMotion: "reduce" });
  try {
    showUndo({ title: "Deleted another" });
    await until(text, "Deleted another");
    expect(slides()).toBe(false);
  } finally {
    await commands.emulateMedia({ reducedMotion: "no-preference" });
  }
});

test("the server draws nothing of it, and the browser takes over without a warning", async () => {
  const html = await commands.renderOnServer("toast");
  expect(html).not.toMatch(/<[^>]+\sstyle=|<style|<section/);
  showToast({ title: "Before React was there" });
  const styles = document.querySelectorAll("style").length;
  const problems = await hydrateFully(html, <Toast />);
  await until(text, "Before React was there");
  expect(container.contains(shown())).toBe(false);
  expect(problems).toEqual([]);
  expect(document.querySelectorAll("style").length).toBe(styles);
});
