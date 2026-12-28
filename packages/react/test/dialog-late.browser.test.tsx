import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
} from "@tidebase-ui/react/experimental";
import { type CSSProperties, useEffect, useState } from "react";
import { describe, expect, test, vi } from "vitest";
import { commands, page, server, userEvent } from "vitest/browser";
import type { Input } from "./commands.ts";
import { container, render } from "./render.tsx";
import "@tidebase-ui/react/styles.css";

/**
 * The page stands still while a dialog opens, and whoever has pressed something meanwhile has
 * not seen it yet. The browser keeps those presses, and hands them over once it is there.
 */

const button = (name: string) => page.getByRole("button", { name, exact: true });
const settle = (ms = 100) => new Promise((done) => setTimeout(done, ms));
const isShown = () => container.querySelector("dialog")?.matches(":modal") === true;

const place = (top: number): CSSProperties => ({
  position: "fixed",
  left: 0,
  top,
  width: 100,
  height: 60,
  margin: 0,
});
/** The middle of what lies there. */
const OPENER: [number, number] = [50, 30];
const OTHER: [number, number] = [50, 230];
const NOTHING: [number, number] = [50, 430];

/** When the page went on, and when the last press or key began. */
let wentOnAt = 0;
let beganAt = 0;
for (const type of ["pointerdown", "keydown"] as const)
  window.addEventListener(type, (event) => (beganAt = event.timeStamp), { capture: true });

function standStill(ms: number) {
  const end = performance.now() + ms;
  while (performance.now() < end);
  wentOnAt = performance.now();
}

interface LateProps {
  still?: number;
  /**
   * Before the dialog opens, or when it has but the screen does not show it yet: at once, or in
   * the first frame, while the browser is about to draw it.
   */
  when?: "before" | "after" | "in a frame" | "in a resize observer";
  /** Where the button is that must not be pressed. */
  yes?: [number, number];
  onYes?: () => void;
  onOther?: () => void;
  hasField?: boolean;
  /** As before something is deleted: pressing beside it does not close it. */
  isAlert?: boolean;
}

function Late({
  still = 0,
  when = "before",
  yes = OTHER,
  onYes,
  onOther,
  hasField,
  isAlert,
}: LateProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        id="opener"
        style={place(0)}
        onClick={() => {
          if (when === "before") standStill(still);
          setOpen(true);
        }}
      >
        Open
      </button>
      <button style={place(200)} onClick={onOther}>
        Other
      </button>
      <Dialog role={isAlert ? "alertdialog" : "dialog"} open={open} onOpenChange={setOpen}>
        <DialogContent aria-label="Sure?" style={{ minHeight: 100 }}>
          {hasField && <input aria-label="Shop" />}
          {isAlert && <DialogDescription>It is gone for good.</DialogDescription>}
          {isAlert && <DialogClose render={<button>No</button>} />}
          <button style={place(yes[1] - 30)} onClick={onYes}>
            Yes
          </button>
          {when === "after" && open && <Slow still={still} />}
          {when.startsWith("in ") && open && <SlowFrame still={still} when={when} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function Slow({ still }: { still: number }) {
  useEffect(() => standStill(still), [still]);
  return null;
}

/** Ends once the first frame has stood still. */
let stood: Promise<void> | undefined;
let endStill = () => {};

function SlowFrame({ still, when }: { still: number; when: string }) {
  useEffect(() => {
    const run = () => {
      observer.disconnect();
      standStill(still);
      endStill();
    };
    const observer = new ResizeObserver(run);
    if (when === "in a resize observer") observer.observe(document.body);
    const frame = when === "in a frame" ? requestAnimationFrame(run) : 0;
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [still, when]);
  return null;
}

/**
 * The same in a browser that Playwright cannot do it in: it has no finger outside of Chromium,
 * and in Firefox it waits with every input until the page is free. The page gets the events
 * that a person would cause, in one go once it is free, and each says when it began.
 */
async function replay(inputs: Input[]) {
  const start = performance.now();
  for (const { after, at, to = at, by, hold = 0 } of inputs) {
    const send = (event: Event, time: number, target: Element) => {
      Object.defineProperty(event, "timeStamp", { value: start + time });
      target.dispatchEvent(event);
      return !event.defaultPrevented;
    };
    const always = { bubbles: true, cancelable: true, composed: true };
    if (at && to) {
      const [down, up] = [at, to].map(([clientX, clientY]) => ({ ...always, clientX, clientY }));
      const pointer = { isPrimary: true, pointerType: by };
      const target = () => document.elementFromPoint(...at) ?? document.body;
      send(new PointerEvent("pointerdown", { ...down, ...pointer }), after, target());
      send(new PointerEvent("pointerup", { ...up, ...pointer }), after + hold, target());
      send(new MouseEvent("mousedown", { ...down, detail: 1 }), after, target());
      send(new MouseEvent("mouseup", { ...up, detail: 1 }), after + hold, target());
      send(new MouseEvent("click", { ...up, detail: 1 }), after + hold, target());
    } else {
      const key = { ...always, code: by, key: { Space: " ", KeyA: "a" }[by as string] ?? by };
      const target = () => document.activeElement as HTMLElement;
      const isDown = send(new KeyboardEvent("keydown", key), after, target());
      if (by === "Enter" && isDown) target().click();
      if (key.key.length === 1 && isDown) document.execCommand("insertText", false, key.key);
      // Firefox does not mind what became of the key while it went down.
      const isUp = send(new KeyboardEvent("keyup", key), after + hold, target());
      if (by === "Space" && isUp) target().click();
    }
    // React draws what comes of it. The screen does not.
    for (let turn = 0; turn < 20; turn++) await Promise.resolve();
    await stood;
  }
}

/** Real input wherever there is a way to send it. */
function press(inputs: Input[]) {
  const isTouch = inputs.some(({ by }) => by === "touch");
  const isReal = isTouch ? server.browser === "chromium" : server.browser !== "firefox";
  return isReal ? commands.pressOnTime(inputs) : replay(inputs);
}

async function renderLate(props: LateProps) {
  stood = undefined;
  if (props.when?.startsWith("in ")) {
    stood = new Promise((done) => {
      endStill = done;
    });
  }
  render(<Late {...props} />);
  await expect.element(button("Open")).toBeVisible();
  container.querySelector<HTMLElement>("#opener")?.focus();
}

describe.each([
  [300, "before"],
  [900, "before"],
  [300, "after"],
  [900, "after"],
  [300, "in a frame"],
  [300, "in a resize observer"],
] as const)("the page stands still for %i ms, %s it opens", (still, when) => {
  const pointers = (["mouse", "touch"] as const).flatMap<[string, [number, number], Input[]]>(
    (by) => [
      [
        `${by}: another button, and Yes comes there`,
        OTHER,
        [
          { after: 0, by, at: OPENER },
          { after: 100, by, at: OTHER },
        ],
      ],
      [
        `${by}: nothing, and then what opens it again`,
        OPENER,
        [
          { after: 0, by, at: OPENER },
          { after: 80, by, at: NOTHING },
          { after: 160, by, at: OPENER },
        ],
      ],
      [
        `${by}: after Enter has opened it`,
        OTHER,
        [
          { after: 0, by: "Enter" },
          { after: 100, by, at: OTHER },
        ],
      ],
      [
        `${by}: begun before it, and let go long after it`,
        OTHER,
        [
          { after: 0, by, at: OPENER },
          { after: 100, by, at: OTHER, hold: still + 200 },
        ],
      ],
    ],
  );
  const keys = (["Enter", "Space"] as const).flatMap((first) =>
    (["Enter", "Space"] as const).map<[string, [number, number], Input[]]>((second) => [
      `${first}, and then ${second}`,
      OTHER,
      [
        { after: 0, by: first, hold: 30 },
        { after: 100, by: second, hold: 30 },
      ],
    ]),
  );
  test.each([
    ...pointers,
    [
      "mouse: let go at the other end of the button",
      OTHER,
      [
        { after: 0, by: "mouse", at: OPENER },
        { after: 100, by: "mouse", at: [10, 230], to: [90, 230], hold: still + 200 },
      ],
    ] satisfies [string, [number, number], Input[]],
    ...keys,
  ])("%s: nothing says yes", async (_name, yes, inputs) => {
    const isAlert = inputs.some(({ at }) => at);
    // On a busy machine an input can come too late. Then it is a new press, which says yes.
    for (let tries = 0; tries < 3; tries++) {
      const [onYes, onOther] = [vi.fn(), vi.fn()];
      await renderLate({ still, when, yes, onYes, onOther, isAlert });
      await press(inputs);
      await expect.poll(isShown).toBe(true);
      await settle(200);
      if (beganAt > wentOnAt - 50) {
        render(null);
        await settle(600);
        continue;
      }
      expect(onYes).not.toHaveBeenCalled();
      expect(onOther).not.toHaveBeenCalled();
      expect(isShown()).toBe(true);
      return;
    }
    throw new Error("The inputs came after the page stood still, three times.");
  });

  test.each<[string, Input]>([
    ["the mouse", { after: 0, by: "mouse", at: OTHER }],
    ["a finger", { after: 0, by: "touch", at: OTHER }],
    ["Enter", { after: 0, by: "Enter" }],
    ["Space", { after: 0, by: "Space" }],
  ])("%s, once it is there: says yes", async (_name, input) => {
    const onYes = vi.fn();
    await renderLate({ still, when, onYes });
    await press([
      { after: 0, by: "mouse", at: OPENER },
      // It has to wait, and what comes after it does not.
      { after: 100, by: "mouse", at: NOTHING },
    ]);
    await expect.poll(isShown).toBe(true);
    await expect.element(button("Yes")).toHaveFocus();
    await press([input]);
    await expect.poll(() => onYes.mock.calls.length).toBe(1);
  });
});

test("a text that someone types while the page stands still keeps its spaces", async () => {
  await renderLate({ still: 300, hasField: true });
  await press([
    { after: 0, by: "Enter" },
    { after: 60, by: "KeyA" },
    { after: 120, by: "Space" },
    { after: 180, by: "KeyA" },
  ]);
  await expect.element(page.getByLabelText("Shop")).toHaveValue("a a");
});

describe("what is no late press", () => {
  test("a script, and a screen reader that only sends a click", async () => {
    const onYes = vi.fn();
    await renderLate({ onYes });
    await userEvent.keyboard("{Enter}");
    await expect.poll(isShown, { interval: 5 }).toBe(true);
    const yes = button("Yes").element() as HTMLElement;
    yes.click();
    expect(onYes).toHaveBeenCalledTimes(1);
    // Without a mouse or a finger before it, but it says that it is a first click.
    yes.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
    expect(onYes).toHaveBeenCalledTimes(2);
  });

  test("a screen reader that presses in the middle of it, without a pause", async () => {
    const onYes = vi.fn();
    await renderLate({ onYes });
    await replay([{ after: 0, by: "touch", at: OPENER }]);
    await expect.poll(isShown, { interval: 5 }).toBe(true);
    await replay([{ after: 0, by: "touch", at: OTHER }]);
    expect(onYes).toHaveBeenCalledTimes(1);
  });

  test.each(["mouse", "touch"] as const)(
    "%s, often and fast, on a button that has to do with no dialog",
    async (by) => {
      const onOther = vi.fn();
      await renderLate({ onOther });
      await press([0, 60, 120, 180, 240].map((after) => ({ after, by, at: OTHER })));
      await expect.poll(() => onOther.mock.calls.length).toBe(5);
    },
  );

  test.each(["mouse", "touch"] as const)(
    "%s, for 1.7 s where Yes comes: only one that begins after a pause says yes",
    async (by) => {
      const onYes = vi.fn();
      await renderLate({ onYes, yes: OPENER });
      for (let times = 0; times < 15; times++) {
        await press([{ after: 0, by, at: OPENER }]);
        await settle(110);
      }
      expect(isShown()).toBe(true);
      expect(onYes).not.toHaveBeenCalled();
      await settle(550);
      await press([{ after: 0, by, at: OPENER }]);
      await expect.poll(() => onYes.mock.calls.length).toBe(1);
    },
  );

  test.each(["mouse", "touch"] as const)(
    "%s, on another button right after it closes",
    async (by) => {
      const onOther = vi.fn();
      await renderLate({ onOther });
      await userEvent.keyboard("{Enter}");
      await expect.poll(isShown).toBe(true);
      await userEvent.keyboard("{Escape}");
      await expect.poll(isShown, { interval: 5 }).toBe(false);
      await press([0, 60, 120].map((after) => ({ after, by, at: OTHER })));
      await expect.poll(() => onOther.mock.calls.length).toBe(3);
    },
  );
});
