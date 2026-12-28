import {
  closeToast,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  showToast,
  Toast,
} from "@tidebase-ui/react/experimental";
import { type CSSProperties, type ReactNode, useEffect, useRef } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { TAB } from "./keys.ts";
import { render } from "./render.tsx";

const shown = () => document.querySelector<HTMLElement>("section[popover]");
const text = () => shown()?.querySelector("p")?.textContent;
const inToast = (name: string) =>
  [...(shown()?.querySelectorAll("button") ?? [])].find(
    (it) => (it.getAttribute("aria-label") ?? it.textContent) === name,
  )!;
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const frames = async (count = 2) => {
  for (let it = 0; it < count; it++) await new Promise((done) => requestAnimationFrame(done));
};
async function until(look: () => unknown, wanted: unknown) {
  for (let it = 0; it < 120 && look() !== wanted; it++) await frames(1);
  expect(look()).toBe(wanted);
}
/** Longer than what counts as one gesture. */
const pause = () => wait(550);

type Point = [x: number, y: number];
function middleOf(element: Element): Point {
  const { left, top, width, height } = element.getBoundingClientRect();
  return [Math.round(left + width / 2), Math.round(top + height / 2)];
}
/** Something of the page around that point, much larger than a button. */
const around = ([x, y]: Point): CSSProperties => ({
  position: "fixed",
  left: x - 60,
  top: y - 30,
  width: 120,
  height: 60,
});

function showUndo(title = "Deleted", more?: () => void) {
  const onSelect = vi.fn(more);
  const onClose = vi.fn();
  showToast({ title, action: { label: "Undo", onSelect }, onClose });
  return { onSelect, onClose };
}

/** Where the buttons of a toast are, which has the same words later. */
async function findPlaces() {
  render(<Toast />);
  showUndo();
  await until(text, "Deleted");
  // It slides in.
  await wait(300);
  const places = { undo: middleOf(inToast("Undo")), close: middleOf(inToast("Close")) };
  closeToast();
  await until(shown, null);
  return places;
}

afterEach(async () => {
  closeToast();
  // The next test begins with someone else.
  await pause();
});

describe("a press on what comes under the mouse", () => {
  test.each([60, 200])("twice on a button, %i ms apart, does not undo it", async (ms) => {
    const { undo } = await findPlaces();
    const shows: ReturnType<typeof showUndo>[] = [];
    render(
      <>
        <button type="button" style={around(undo)} onClick={() => shows.push(showUndo())}>
          Delete
        </button>
        <Toast />
      </>,
    );
    await expect.element(page.getByRole("button", { name: "Delete" })).toBeVisible();
    await commands.pressAt(...undo);
    await until(text, "Deleted");
    for (let times = 0; times < 3; times++) {
      await wait(ms);
      await commands.pressAt(...undo);
    }
    await frames();
    expect(shows).toHaveLength(1);
    expect(shows[0]!.onSelect).not.toHaveBeenCalled();
    expect(text()).toBe("Deleted");

    // Whoever means it needs only one press.
    await pause();
    await commands.pressAt(...undo);
    expect(shows[0]!.onSelect).toHaveBeenCalledTimes(1);
  });

  test("somewhere else right after it came runs at once", async () => {
    const { undo } = await findPlaces();
    const shows: ReturnType<typeof showUndo>[] = [];
    render(
      <>
        <button
          type="button"
          style={{ position: "fixed", left: 20, top: 20, width: 100, height: 60 }}
          onClick={() => shows.push(showUndo())}
        >
          Delete
        </button>
        <Toast />
      </>,
    );
    await expect.element(page.getByRole("button", { name: "Delete" })).toBeVisible();
    await commands.pressAt(60, 50);
    await until(text, "Deleted");
    await commands.pressAt(...undo);
    expect(shows[0]!.onSelect).toHaveBeenCalledTimes(1);
  });

  test("fast on a button beside it, which shows one each time, loses none", async () => {
    const pressed = vi.fn(() => showUndo());
    render(
      <>
        <button
          type="button"
          style={{ position: "fixed", left: 20, top: 20, width: 100, height: 60 }}
          onClick={pressed}
        >
          Delete
        </button>
        <Toast />
      </>,
    );
    await expect.element(page.getByRole("button", { name: "Delete" })).toBeVisible();
    for (let times = 1; times <= 4; times++) {
      await commands.pressAt(60, 50);
      expect(pressed).toHaveBeenCalledTimes(times);
    }
  });

  test("after a key it is a new one, also at the same place", async () => {
    const { undo } = await findPlaces();
    render(<Toast />);
    await commands.pressAt(...undo);
    const { onSelect } = showUndo();
    await until(text, "Deleted");
    await userEvent.keyboard("{F6}");
    await commands.pressAt(...undo);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  test("a click without any pointer, as from a screen reader, runs at once", async () => {
    const { undo } = await findPlaces();
    for (const detail of [0, 1]) {
      // Without a count it is no press, wherever the last one was. Else that has to be far away.
      const before: Point = detail === 0 ? undo : [60, 50];
      await commands.pressAt(...before);
      const { onSelect } = showUndo();
      await until(text, "Deleted");
      const [clientX, clientY] = undo;
      inToast("Undo").dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true, detail, clientX, clientY }),
      );
      expect(onSelect).toHaveBeenCalledTimes(1);
      await until(shown, null);
    }
  });
});

describe("a press on what was behind it", () => {
  test.each([
    ["Undo", 80],
    ["Undo", 300],
    ["Close", 80],
    ["Close", 300],
  ] as const)("%s twice, %i ms apart, presses nothing there", async (name, ms) => {
    const places = await findPlaces();
    const place = name === "Undo" ? places.undo : places.close;
    const heard: string[] = [];
    const hear = ({ type }: { type: string }) => void heard.push(type);
    render(
      <>
        <button
          type="button"
          style={around(place)}
          onPointerDown={hear}
          onMouseDown={hear}
          onPointerUp={hear}
          onClick={hear}
        >
          Row
        </button>
        <Toast />
      </>,
    );
    const { onSelect, onClose } = showUndo();
    await until(text, "Deleted");
    await commands.pressAt(...place);
    await until(shown, null);
    for (let times = 0; times < 2; times++) {
      await wait(ms);
      await commands.pressAt(...place);
    }
    expect(heard).toEqual([]);
    expect(onSelect).toHaveBeenCalledTimes(name === "Undo" ? 1 : 0);
    expect(onClose).toHaveBeenCalledTimes(1);

    await pause();
    await commands.pressAt(...place);
    expect(heard).toEqual(["pointerdown", "mousedown", "pointerup", "click"]);
  });

  test("Undo twice does not press the button of the next one", async () => {
    const { undo } = await findPlaces();
    const next = vi.fn();
    showUndo("Deleted", () =>
      showToast({ title: "It is back", action: { label: "Undo", onSelect: next } }),
    );
    await until(text, "Deleted");
    await commands.pressAt(...undo);
    await until(text, "It is back");
    await commands.pressAt(...undo);
    await frames();
    expect(next).not.toHaveBeenCalled();
    expect(text()).toBe("It is back");
    await pause();
    await commands.pressAt(...undo);
    expect(next).toHaveBeenCalledTimes(1);
  });

  test("Undo twice does not close the dialog that it is above", async () => {
    const { undo } = await findPlaces();
    render(
      <>
        <Toast />
        <dialog
          aria-label="Edit"
          ref={(dialog) =>
            dialog?.addEventListener("click", ({ target }) => target === dialog && dialog.close())
          }
        >
          Edit
        </dialog>
      </>,
    );
    await expect.poll(() => document.querySelector("dialog")).not.toBeNull();
    const dialog = document.querySelector("dialog")!;
    dialog.showModal();
    const { onSelect } = showUndo();
    await until(() => dialog.contains(shown()), true);
    await commands.pressAt(...undo);
    await commands.pressAt(...undo);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(dialog.open).toBe(true);
    await pause();
    await commands.pressAt(...undo);
    await expect.poll(() => dialog.open).toBe(false);
  });

  test("a press elsewhere right after it is one", async () => {
    const { undo } = await findPlaces();
    const pressed = vi.fn();
    render(
      <>
        <button
          type="button"
          style={{ position: "fixed", left: 20, top: 20, width: 100, height: 60 }}
          onClick={pressed}
        >
          Other
        </button>
        <Toast />
      </>,
    );
    const { onSelect } = showUndo();
    await until(text, "Deleted");
    await commands.pressAt(...undo);
    await commands.pressAt(60, 50);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(pressed).toHaveBeenCalledTimes(1);
  });

  test("one that goes away by itself takes nothing from fast presses elsewhere", async () => {
    const pressed = vi.fn(closeToast);
    render(
      <>
        <button
          type="button"
          style={{ position: "fixed", left: 20, top: 20, width: 100, height: 60 }}
          onClick={pressed}
        >
          Other
        </button>
        <Toast />
      </>,
    );
    showUndo();
    await until(text, "Deleted");
    for (let times = 0; times < 3; times++) await commands.pressAt(60, 50);
    expect(pressed).toHaveBeenCalledTimes(3);
  });

  test.each([
    ["Enter", "Undo"],
    [" ", "Undo"],
    ["Enter", "Close"],
    [" ", "Close"],
  ])("the key %j twice on %s does not press what gets focus back", async (key, name) => {
    const pressed = vi.fn();
    render(
      <>
        <button type="button" onClick={pressed}>
          Delete
        </button>
        <Toast />
      </>,
    );
    const remove = page.getByRole("button", { name: "Delete" });
    await expect.element(remove).toBeVisible();
    (remove.element() as HTMLElement).focus();
    const { onSelect, onClose } = showUndo();
    await until(text, "Deleted");
    await userEvent.keyboard("{F6}");
    await userEvent.keyboard(TAB);
    if (name === "Close") await userEvent.keyboard(TAB);
    await until(() => document.activeElement, inToast(name));
    const press = () => userEvent.keyboard(key === " " ? " " : "{Enter}");
    await press();
    await wait(80);
    await press();
    await wait(300);
    await press();
    expect(onSelect).toHaveBeenCalledTimes(name === "Undo" ? 1 : 0);
    expect(onClose).toHaveBeenCalledTimes(1);
    await expect.element(remove).toHaveFocus();
    expect(pressed).not.toHaveBeenCalled();
    await pause();
    await press();
    expect(pressed).toHaveBeenCalledTimes(1);
  });

  test("another key in between, or the other of the two, is a new press", async () => {
    render(
      <>
        <textarea aria-label="Memo" />
        <Toast />
      </>,
    );
    const memo = page.getByRole("textbox", { name: "Memo" });
    await memo.click();
    showUndo();
    await until(text, "Deleted");
    await userEvent.keyboard("{F6}");
    await userEvent.keyboard(TAB);
    await userEvent.keyboard("{Enter}");
    await expect.element(memo).toHaveFocus();
    await userEvent.keyboard(" a{Enter}b");
    await expect.element(memo).toHaveValue(" a\nb");
  });
});

/**
 * What a finger does, in the order in which browsers tell it. Real touches are in the tests of
 * the trial app, in Chromium: nothing else can hold a finger down there.
 */
const finger = ([clientX, clientY]: Point, pointerId = 7) => {
  const options = { bubbles: true, cancelable: true, composed: true, clientX, clientY };
  const touch = { ...options, pointerId, pointerType: "touch", isPrimary: true };
  const at = () => document.elementFromPoint(clientX, clientY)!;
  const target = at();
  return {
    down() {
      target.dispatchEvent(new PointerEvent("pointerover", touch));
      target.dispatchEvent(new PointerEvent("pointerdown", touch));
    },
    /** It ends where it began, even if that is gone, and the click goes to what is there now. */
    up() {
      target.dispatchEvent(new PointerEvent("pointerup", touch));
      target.dispatchEvent(new PointerEvent("pointerout", touch));
      const now = at();
      now.dispatchEvent(new MouseEvent("mousedown", { ...options, detail: 1 }));
      now.dispatchEvent(new MouseEvent("mouseup", { ...options, detail: 1 }));
      now.dispatchEvent(new MouseEvent("click", { ...options, detail: 1 }));
    },
  };
};

describe("a finger that is down", () => {
  test.each([0, 700])("while a new one comes, for %i ms, undoes neither", async (ms) => {
    const { undo } = await findPlaces();
    const first = showUndo("Deleted a");
    await until(text, "Deleted a");
    await wait(300);
    const it = finger(undo);
    it.down();
    const second = showUndo("Deleted b");
    await until(text, "Deleted b");
    await wait(ms);
    it.up();
    expect(first.onSelect).not.toHaveBeenCalled();
    expect(second.onSelect).not.toHaveBeenCalled();
    expect(text()).toBe("Deleted b");
    await pause();
    const again = finger(undo);
    again.down();
    again.up();
    expect(second.onSelect).toHaveBeenCalledTimes(1);
  });

  test("on the page while one comes does not undo it", async () => {
    const { undo } = await findPlaces();
    const it = finger(undo);
    it.down();
    const { onSelect } = showUndo();
    await until(text, "Deleted");
    it.up();
    expect(onSelect).not.toHaveBeenCalled();
    expect(text()).toBe("Deleted");
  });

  test("while it is closed presses nothing behind it", async () => {
    const { undo } = await findPlaces();
    const pressed = vi.fn();
    render(
      <>
        <button type="button" style={around(undo)} onClick={pressed}>
          Row
        </button>
        <Toast />
      </>,
    );
    showUndo();
    await until(text, "Deleted");
    const it = finger(undo);
    it.down();
    closeToast();
    await until(shown, null);
    it.up();
    expect(pressed).not.toHaveBeenCalled();
  });

  test.each(["the words", "the button"])(
    "on %s while a new one comes does not keep that and the next one forever",
    async (place) => {
      const { undo } = await findPlaces();
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
      try {
        showUndo("Deleted a");
        await until(text, "Deleted a");
        const it = finger(place === "the words" ? middleOf(shown()!.querySelector("p")!) : undo);
        it.down();
        const { onClose } = showUndo("Deleted b");
        await until(text, "Deleted b");
        vi.advanceTimersByTime(60_000);
        expect(text()).toBe("Deleted b");
        it.up();
        vi.advanceTimersByTime(9999);
        expect(text()).toBe("Deleted b");
        vi.advanceTimersByTime(1);
        expect(shown()).toBeNull();
        expect(onClose.mock.calls).toEqual([[{ reason: "timeout" }]]);
        showToast({ title: "Saved" });
        await until(text, "Saved");
        vi.advanceTimersByTime(5000);
        expect(shown()).toBeNull();
      } finally {
        vi.useRealTimers();
      }
    },
  );
});

/** As a mouse does it, with the count of clicks that the system has made of it. */
function mouse([clientX, clientY]: Point, detail = 1) {
  const options = { bubbles: true, cancelable: true, composed: true, clientX, clientY };
  const send = (type: "down" | "up") => {
    const target = document.elementFromPoint(clientX, clientY)!;
    target.dispatchEvent(
      new PointerEvent(`pointer${type}`, { ...options, pointerId: 1, pointerType: "mouse" }),
    );
    target.dispatchEvent(new MouseEvent(`mouse${type}`, { ...options, detail }));
    return target;
  };
  return {
    down: () => send("down"),
    up: () => send("up"),
    press() {
      send("down");
      send("up").dispatchEvent(new MouseEvent("click", { ...options, detail }));
    },
  };
}

describe("someone who goes on pressing", () => {
  const press = (at: Point, detail: (times: number) => number, times: number) =>
    mouse(at, detail(times)).press();

  test.each([
    ["each a click of its own", () => 1],
    ["counted by the system", (times: number) => times],
  ])("where a toast was presses what is there after a second, %s", async (_, detail) => {
    const { undo } = await findPlaces();
    const heard: number[] = [];
    render(
      <>
        <button
          type="button"
          style={around(undo)}
          onClick={() => heard.push(performance.now() - closedAt)}
        >
          More
        </button>
        <Toast />
      </>,
    );
    showUndo();
    await until(text, "Deleted");
    press(undo, detail, 1);
    const closedAt = performance.now();
    for (let times = 2; times <= 14; times++) {
      await wait(120);
      press(undo, detail, times);
    }
    expect(heard.length).toBeGreaterThan(1);
    expect(heard[0]).toBeGreaterThan(900);
  });

  test("for long before a toast comes there does not press its button", async () => {
    const { undo } = await findPlaces();
    const pressed = vi.fn();
    render(
      <>
        <button type="button" style={around(undo)} onClick={pressed}>
          Delete
        </button>
        <Toast />
      </>,
    );
    await expect.element(page.getByRole("button", { name: "Delete" })).toBeVisible();
    for (let times = 0; times < 8; times++) {
      mouse(undo).press();
      await wait(180);
    }
    expect(pressed).toHaveBeenCalledTimes(8);
    const { onSelect } = showUndo();
    await until(text, "Deleted");
    for (let times = 0; times < 3; times++) {
      mouse(undo).press();
      await wait(100);
    }
    expect(onSelect).not.toHaveBeenCalled();
  });

  test("after a long press on its button does not press what is behind it", async () => {
    const { undo } = await findPlaces();
    const pressed = vi.fn();
    render(
      <>
        <button type="button" style={around(undo)} onClick={pressed}>
          Row
        </button>
        <Toast />
      </>,
    );
    const { onSelect } = showUndo();
    await until(text, "Deleted");
    const it = finger(undo);
    it.down();
    await wait(1200);
    it.up();
    expect(onSelect).toHaveBeenCalledTimes(1);
    await until(shown, null);
    await wait(100);
    const again = finger(undo);
    again.down();
    again.up();
    expect(pressed).not.toHaveBeenCalled();
  });

  test.each(["{Enter}", " "])("the key %j presses what has focus after a second", async (key) => {
    const pressed = vi.fn();
    render(
      <>
        <button type="button" onClick={pressed}>
          More
        </button>
        <Toast />
      </>,
    );
    const more = page.getByRole("button", { name: "More" });
    await expect.element(more).toBeVisible();
    (more.element() as HTMLElement).focus();
    showUndo();
    await until(text, "Deleted");
    await userEvent.keyboard("{F6}");
    await userEvent.keyboard(TAB);
    await userEvent.keyboard(key);
    await userEvent.keyboard(key);
    await expect.element(more).toHaveFocus();
    expect(pressed).not.toHaveBeenCalled();
    for (let times = 0; times < 12; times++) {
      await wait(110);
      await userEvent.keyboard(key);
    }
    expect(pressed).toHaveBeenCalled();
  });
});

describe('a dialog with `closedby="any"`', () => {
  async function openDialog() {
    render(
      <>
        <Toast />
        <dialog aria-label="Edit">Edit</dialog>
      </>,
    );
    await expect.poll(() => document.querySelector("dialog")).not.toBeNull();
    const dialog = document.querySelector("dialog")!;
    dialog.setAttribute("closedby", "any");
    const heard: string[] = [];
    for (const type of ["cancel", "close"]) dialog.addEventListener(type, () => heard.push(type));
    dialog.showModal();
    return { dialog, heard };
  }

  test.each(["Undo", "Close"] as const)("stays open when %s is pressed twice", async (name) => {
    const { undo, close } = await findPlaces();
    const at = name === "Undo" ? undo : close;
    const { dialog, heard } = await openDialog();
    const { onSelect } = showUndo();
    await until(() => dialog.contains(shown()), true);
    await commands.pressAt(...at);
    await until(shown, null);
    for (let times = 0; times < 2; times++) {
      await wait(120);
      await commands.pressAt(...at);
    }
    await frames();
    expect(onSelect).toHaveBeenCalledTimes(name === "Undo" ? 1 : 0);
    expect([dialog.open, heard]).toEqual([true, []]);
    // Whoever means it needs only one press.
    await pause();
    await commands.pressAt(...at);
    await expect.poll(() => dialog.open).toBe(false);
    expect(heard).toEqual(["cancel", "close"]);
  });

  test("closes at once with a press elsewhere, with Escape, or if the page asks it to", async () => {
    const { undo } = await findPlaces();
    const { dialog } = await openDialog();
    for (const close of [
      () => commands.pressAt(20, 20),
      () => userEvent.keyboard("{Escape}"),
      // Safari does not know it in every version.
      async () => (dialog.requestClose ?? dialog.close).call(dialog),
    ]) {
      if (!dialog.open) dialog.showModal();
      showUndo();
      await until(() => dialog.contains(shown()), true);
      await commands.pressAt(...undo);
      await until(shown, null);
      await commands.pressAt(...undo);
      expect(dialog.open).toBe(true);
      await close();
      await expect.poll(() => dialog.open).toBe(false);
    }
  });
});

test("a double click that the system lets be slower is still one", async () => {
  const { undo } = await findPlaces();
  const pressed = vi.fn();
  render(
    <>
      <button type="button" style={around(undo)} onClick={pressed}>
        Row
      </button>
      <Toast />
    </>,
  );
  const { onSelect } = showUndo();
  await until(text, "Deleted");
  mouse(undo).press();
  await until(shown, null);
  await wait(700);
  mouse(undo, 2).press();
  expect(pressed).not.toHaveBeenCalled();
  // But a third one is not, also if the system goes on to count.
  await wait(700);
  mouse(undo, 3).press();
  expect(pressed).toHaveBeenCalledTimes(1);
  expect(onSelect).toHaveBeenCalledTimes(1);
});

test("who has heard a press begin on the page also hears it end on a toast", async () => {
  const { undo } = await findPlaces();
  const ends: string[] = [];
  const hear = ({ type }: Event) => void ends.push(type);
  document.addEventListener("pointerup", hear);
  document.addEventListener("mouseup", hear);
  try {
    mouse(undo).down();
    showUndo();
    await until(text, "Deleted");
    mouse(undo).up();
    expect(ends).toEqual(["pointerup", "mouseup"]);
  } finally {
    document.removeEventListener("pointerup", hear);
    document.removeEventListener("mouseup", hear);
  }
});

test("Space that is let go after the toast has closed does not press what gets focus back", async () => {
  const pressed = vi.fn();
  render(
    <>
      <button type="button" onClick={pressed}>
        Delete
      </button>
      <Toast />
    </>,
  );
  const remove = page.getByRole("button", { name: "Delete" });
  await expect.element(remove).toBeVisible();
  (remove.element() as HTMLElement).focus();
  const { onSelect } = showUndo();
  await until(text, "Deleted");
  await userEvent.keyboard("{F6}");
  await userEvent.keyboard(TAB);
  await userEvent.keyboard("[Space>]");
  closeToast();
  await expect.element(remove).toHaveFocus();
  await userEvent.keyboard("[/Space]");
  await frames();
  expect(pressed).not.toHaveBeenCalled();
  expect(onSelect).not.toHaveBeenCalled();
});

describe("a dialog that closes and opens again at once", () => {
  function Sheet({ row, children }: { row: number; children?: ReactNode }) {
    const dialog = useRef<HTMLDialogElement>(null);
    // biome-ignore lint/correctness/useExhaustiveDependencies: anew for each row, as a product does.
    useEffect(() => {
      const it = dialog.current!;
      it.showModal();
      return () => it.close();
    }, [row]);
    return (
      <dialog ref={dialog} aria-label="Row" style={{ width: "100%", height: "100%" }}>
        {children}
      </dialog>
    );
  }

  test.each(["before", "after"])("has it on top, shown %s that", async (order) => {
    const draw = (row: number) =>
      render(
        <>
          <Toast />
          <Sheet row={row}>
            <input aria-label="Shop" />
          </Sheet>
        </>,
      );
    draw(1);
    await expect.poll(() => document.querySelector("dialog")?.open).toBe(true);
    let { onSelect } = showUndo();
    await until(() => document.querySelector("dialog")!.contains(shown()), true);
    await wait(300);
    if (order === "after") draw(2);
    ({ onSelect } = showUndo("Saved"));
    if (order === "before") draw(2);
    await until(text, "Saved");
    await frames(4);
    const undo = middleOf(inToast("Undo"));
    expect(shown()!.contains(document.elementFromPoint(...undo))).toBe(true);
    await commands.pressAt(...undo);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });
});

test("a dialog that opens again does not give focus to the toast in it", async () => {
  render(
    <>
      <Toast />
      <dialog aria-label="Done">Done</dialog>
    </>,
  );
  await expect.poll(() => document.querySelector("dialog")).not.toBeNull();
  const dialog = document.querySelector("dialog")!;
  dialog.showModal();
  showUndo();
  await until(() => dialog.contains(shown()), true);
  dialog.close();
  dialog.showModal();
  await frames();
  expect(shown()!.contains(document.activeElement)).toBe(false);
  await userEvent.keyboard("{F6}");
  await until(() => document.activeElement, shown());
});

describe("the way back for focus", () => {
  test.each(["F6 again", "Close"])("to an open menu that has closed by then: %s", async (how) => {
    render(
      <>
        <Menu>
          <MenuTrigger>More</MenuTrigger>
          <MenuContent>
            <MenuItem onSelect={() => {}}>Edit</MenuItem>
          </MenuContent>
        </Menu>
        <Toast />
      </>,
    );
    const more = page.getByRole("button", { name: "More" });
    await more.click();
    await expect.element(page.getByRole("menu")).toBeVisible();
    await userEvent.keyboard("{ArrowDown}");
    showUndo();
    await until(text, "Deleted");
    await userEvent.keyboard("{F6}");
    await until(() => document.activeElement, shown());
    if (how === "Close") closeToast();
    else await userEvent.keyboard("{F6}");
    await expect.element(more).toHaveFocus();
  });

  test.each(["is still there", "is gone", "was replaced"])(
    "after a dialog took it and closed, the toast %s",
    async (state) => {
      render(
        <>
          <input aria-label="Shop" />
          <Toast />
          <dialog aria-label="Question">
            <button type="button">Yes</button>
          </dialog>
        </>,
      );
      const shop = page.getByRole("textbox", { name: "Shop" });
      await shop.click();
      showUndo();
      await until(text, "Deleted");
      await userEvent.keyboard("{F6}");
      await userEvent.keyboard(TAB);
      await until(() => document.activeElement, inToast("Undo"));
      const dialog = document.querySelector("dialog")!;
      dialog.showModal();
      await until(() => dialog.contains(shown()), true);
      await expect.element(page.getByRole("button", { name: "Yes" })).toHaveFocus();
      if (state === "is gone") closeToast();
      if (state === "was replaced") showToast({ title: "Saved" });
      await frames();
      dialog.close();
      await frames(4);
      if (state !== "is gone") {
        const wanted = state === "was replaced" ? shown() : inToast("Undo");
        await until(() => document.activeElement, wanted);
        await userEvent.keyboard("{F6}");
      }
      await expect.element(shop).toHaveFocus();
    },
  );

  test.each([
    ["itself", "that shows it", false],
    ["another one that is hidden as well", "that shows it", false],
    ["itself", "nothing", true],
    ["another one that is hidden as well", "nothing", true],
  ])("from a popover with a button for %s, to %s", async (controlled, _, isLost) => {
    const other = controlled === "itself" ? "own" : "other";
    render(
      <>
        <div id="own" popover="manual">
          <button type="button" aria-controls={other}>
            Inside
          </button>
        </div>
        <div id="other" popover="manual">
          <button type="button" aria-controls="own">
            In the other
          </button>
        </div>
        {!isLost && (
          <button type="button" aria-controls="own">
            Outside
          </button>
        )}
        <Toast />
      </>,
    );
    await expect.poll(() => document.querySelector("#own")).not.toBeNull();
    const own = document.querySelector<HTMLElement>("#own")!;
    if (controlled === "itself") document.querySelector("#other")!.replaceChildren();
    else if (!isLost) own.after(document.querySelector("#other")!);
    own.showPopover();
    own.querySelector("button")!.focus();
    showUndo();
    await until(text, "Deleted");
    await userEvent.keyboard("{F6}");
    await until(() => document.activeElement, shown());
    own.hidePopover();
    // One that never ends would take the whole tab with it, and this test could not say so.
    let looks = 0;
    const look = Element.prototype.checkVisibility;
    vi.spyOn(Element.prototype, "checkVisibility").mockImplementation(function (this: Element, it) {
      if (++looks > 1000) throw new Error("It never stops to look for the way back.");
      return look.call(this, it);
    });
    try {
      closeToast();
      await until(shown, null);
      await frames();
    } finally {
      vi.restoreAllMocks();
    }
    expect(looks).toBeLessThan(100);
    const wanted = isLost ? document.body : page.getByText("Outside").element();
    expect(document.activeElement).toBe(wanted);
  });

  test("after two dialogs, one from the other, have taken it", async () => {
    render(
      <>
        <input aria-label="Shop" />
        <Toast />
        {["Lower", "Upper"].map((name) => (
          <dialog key={name} aria-label={name}>
            <button type="button">{name}</button>
          </dialog>
        ))}
      </>,
    );
    const shop = page.getByRole("textbox", { name: "Shop" });
    await shop.click();
    showUndo();
    await until(text, "Deleted");
    await userEvent.keyboard("{F6}");
    await until(() => document.activeElement, shown());
    const [lower, upper] = [...document.querySelectorAll("dialog")] as [
      HTMLDialogElement,
      HTMLDialogElement,
    ];
    for (const dialog of [lower, upper]) {
      dialog.showModal();
      await until(() => dialog.contains(shown()), true);
      await userEvent.keyboard("{F6}");
      await until(() => document.activeElement, shown());
    }
    upper.close();
    await until(() => lower.contains(shown()), true);
    await frames();
    expect(document.activeElement).toBe(shown());
    lower.close();
    await until(() => lower.contains(shown()), false);
    await frames();
    expect(document.activeElement).toBe(shown());
    await userEvent.keyboard("{F6}");
    await expect.element(shop).toHaveFocus();
  });

  test("does not take it from an element that draws no box around its shadow root", async () => {
    render(
      <>
        <div data-host="" style={{ display: "contents" }} />
        <input aria-label="Shop" />
        <Toast />
        <dialog aria-label="Question">
          <button type="button">Yes</button>
        </dialog>
      </>,
    );
    await expect.element(page.getByRole("textbox", { name: "Shop" })).toBeVisible();
    const root = document.querySelector("[data-host]")!.attachShadow({ mode: "open" });
    const inner = document.createElement("button");
    inner.textContent = "Inner";
    root.append(inner);
    await page.getByRole("textbox", { name: "Shop" }).click();
    showUndo();
    await until(text, "Deleted");
    await userEvent.keyboard("{F6}");
    const dialog = document.querySelector("dialog")!;
    dialog.showModal();
    await until(() => dialog.contains(shown()), true);
    dialog.close();
    inner.focus();
    await frames(4);
    expect(root.activeElement).toBe(inner);
  });

  test("to a shape of an SVG", async () => {
    render(
      <>
        <svg width="50" height="50" role="img" aria-label="Chart">
          <circle cx="25" cy="25" r="20" tabIndex={0} />
        </svg>
        <Toast />
      </>,
    );
    await expect.poll(() => document.querySelector("circle")).not.toBeNull();
    const circle = document.querySelector("circle")!;
    circle.focus();
    showUndo();
    await until(text, "Deleted");
    await userEvent.keyboard("{F6}");
    await until(() => document.activeElement, shown());
    closeToast();
    await until(() => document.activeElement, circle);
  });
});

test("Enter on its button is no key for the dialog around it, but Escape is", async () => {
  render(
    <>
      <Toast />
      <dialog aria-label="Edit">Edit</dialog>
    </>,
  );
  await expect.poll(() => document.querySelector("dialog")).not.toBeNull();
  const dialog = document.querySelector("dialog")!;
  const keys: string[] = [];
  dialog.addEventListener("keydown", ({ key }) => keys.push(key));
  dialog.showModal();
  const { onSelect } = showUndo();
  await until(() => dialog.contains(shown()), true);
  inToast("Undo").focus();
  await userEvent.keyboard("{Escape}");
  expect(dialog.open).toBe(false);
  dialog.showModal();
  await until(() => dialog.contains(shown()), true);
  await frames();
  inToast("Undo").focus();
  await userEvent.keyboard("{Enter}");
  expect(onSelect).toHaveBeenCalledTimes(1);
  expect(keys).toEqual(["Escape"]);
});

test("once it is gone it draws no more frames, and listens to nothing", async () => {
  const signals: AbortSignal[] = [];
  for (const target of [document, window]) {
    const listen = target.addEventListener.bind(target);
    vi.spyOn(target, "addEventListener").mockImplementation((type, listener, options) => {
      const signal = typeof options === "object" ? options.signal : undefined;
      // What stays for good would add up with every toast.
      if (new Error().stack?.includes("toast-view"))
        signals.push(signal ?? new AbortController().signal);
      listen(type, listener, options);
    });
  }
  render(<Toast />);
  showUndo();
  await until(text, "Deleted");
  await userEvent.keyboard("{F6}");
  expect(signals.length).toBeGreaterThan(0);
  const draw = vi.spyOn(window, "requestAnimationFrame");
  await wait(100);
  expect(draw.mock.calls.length).toBeGreaterThan(1);
  closeToast();
  await expect.poll(shown).toBeNull();
  await wait(50);
  draw.mockClear();
  await wait(200);
  expect(draw).not.toHaveBeenCalled();
  expect(signals.filter(({ aborted }) => !aborted)).toEqual([]);
});

test("if `onClose` and `onSelect` both fail, both are heard of", async () => {
  const failed: string[] = [];
  const hear = (event: ErrorEvent) => {
    event.preventDefault();
    failed.push((event.error as Error).message);
  };
  window.addEventListener("error", hear);
  try {
    render(<Toast />);
    const fail = (message: string) => () => {
      throw new Error(message);
    };
    showToast({
      title: "Deleted",
      action: { label: "Undo", onSelect: fail("select") },
      onClose: fail("close"),
    });
    await until(text, "Deleted");
    inToast("Undo").click();
    expect(failed).toEqual(["close", "select"]);
  } finally {
    window.removeEventListener("error", hear);
  }
});

test("what a page draws behind its dialogs is not behind a toast, and its theme is set once", async () => {
  const style = document.createElement("style");
  style.textContent = "::backdrop { background: rgb(0 0 0 / 0.5) }";
  document.head.append(style);
  try {
    render(
      <div data-theme="dark">
        <Toast />
      </div>,
    );
    showUndo();
    await until(text, "Deleted");
    expect(getComputedStyle(shown()!, "::backdrop").display).toBe("none");
    const slot = shown()!.parentElement!;
    expect(slot.dataset.theme).toBe("dark");
    const changes: MutationRecord[] = [];
    const observer = new MutationObserver((records) => changes.push(...records));
    observer.observe(slot, { attributes: true });
    await frames(5);
    observer.disconnect();
    expect(changes).toEqual([]);
  } finally {
    style.remove();
  }
});
