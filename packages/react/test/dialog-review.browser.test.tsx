import { Button, Field, TextField } from "@tidebase-ui/react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from "@tidebase-ui/react/experimental";
import { type CSSProperties, type ReactNode, StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, test, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import { TAB } from "./keys.ts";
import { container, render } from "./render.tsx";
import "@tidebase-ui/react/styles.css";

/** What a dialog must never do: press something for the user, or leave the page out of order. */

const button = (name: string) => page.getByRole("button", { name, exact: true });
const settle = (ms = 100) => new Promise((done) => setTimeout(done, ms));
const label = (it: Element | null) => it?.getAttribute("aria-label") ?? it?.textContent;
const focused = () => {
  const it = document.activeElement;
  return it === document.body ? "nothing" : label(it);
};
const shown = () =>
  [...container.querySelectorAll("dialog")].filter((it) => it.matches(":modal")).map(label);
const isLocked = () => getComputedStyle(document.body).overflowY === "hidden";
const CORNER: CSSProperties = { position: "fixed", left: 0, top: 0, width: 80, height: 40 };

let set: (value: unknown) => void;
function Held<Value>({
  initial,
  children,
}: {
  initial: Value;
  children: (value: Value) => ReactNode;
}) {
  const [value, change] = useState(initial);
  set = change as typeof set;
  return children(value);
}

/**
 * A finger at one place: what it presses is whatever is there by then. `began` is for a press
 * that had to wait until the page was free, and still says when it was.
 */
async function tapOften(x: number, y: number, times: number, delay = 60, began?: number) {
  for (let count = 0; count < times; count++) {
    const at = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y };
    const touch = { ...at, isPrimary: true, pointerType: "touch", button: 0 };
    const send = (event: Event, to = document.elementFromPoint(x, y)!) => {
      if (began !== undefined) Object.defineProperty(event, "timeStamp", { value: began });
      to.dispatchEvent(event);
    };
    send(new PointerEvent("pointerdown", touch));
    send(new PointerEvent("pointerup", touch));
    // The browser looks again what is there.
    const target = document.elementFromPoint(x, y)!;
    send(new MouseEvent("mousedown", { ...at, detail: 1 }), target);
    send(new MouseEvent("mouseup", { ...at, detail: 1 }), target);
    send(new MouseEvent("click", { ...at, detail: 1 }), target);
    await settle(delay);
  }
}

describe("pressing often and fast", () => {
  const Remove = ({ onDelete, behind }: { onDelete: () => void; behind?: () => void }) => (
    <>
      {behind && (
        <button style={CORNER} onClick={behind}>
          Behind
        </button>
      )}
      <Dialog role="alertdialog">
        <DialogTrigger
          render={
            <button data-delete="" style={behind ? { marginTop: 200 } : CORNER}>
              Delete
            </button>
          }
        />
        <DialogContent>
          <DialogTitle>Delete it?</DialogTitle>
          <DialogDescription>It is gone for good.</DialogDescription>
          <DialogClose render={<button>Cancel</button>} />
          <DialogClose
            render={
              <button id="yes" style={CORNER}>
                Yes
              </button>
            }
            onClick={onDelete}
          />
        </DialogContent>
      </Dialog>
    </>
  );

  test.each([
    ["the mouse", 2],
    ["the mouse", 3],
    ["the mouse", 6],
    ["a mouse that moves a little", 2],
    ["a mouse that moves a little", 6],
    ["a finger", 2],
    ["a finger", 3],
    ["a finger", 6],
  ])("with %s, %i times: it opens and nothing is deleted", async (by, times) => {
    const onDelete = vi.fn();
    render(<Remove onDelete={onDelete} />);
    await expect.element(button("Delete")).toBeVisible();
    const isMouse = by.includes("mouse");
    if (isMouse) await commands.pressOften("[data-delete]", times, by !== "the mouse");
    else await tapOften(20, 20, times);
    expect(shown()).toHaveLength(1);
    expect(onDelete).not.toHaveBeenCalled();
    // Nor is it what the next Enter presses.
    await expect.element(button("Cancel")).toHaveFocus();
    // After a pause it is a press of its own.
    await settle(550);
    if (isMouse) await commands.pressOften("#yes", 1);
    else await tapOften(20, 20, 1);
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  test("Shift between two presses does not make the second one count", async () => {
    const onDelete = vi.fn();
    render(<Remove onDelete={onDelete} />);
    await expect.element(button("Delete")).toBeVisible();
    await tapOften(20, 20, 1, 0);
    await expect.poll(() => shown().length).toBe(1);
    await userEvent.keyboard("{Shift}");
    await tapOften(20, 20, 1, 0);
    expect(onDelete).not.toHaveBeenCalled();
  });

  test("a press after one that scrolled or did nothing counts, also a quick one", async () => {
    const pressed = vi.fn();
    render(
      <Dialog defaultOpen>
        <DialogContent aria-label="Text">
          <button style={CORNER} onClick={pressed}>
            Go
          </button>
        </DialogContent>
      </Dialog>,
    );
    await expect.poll(shown).toEqual(["Text"]);
    // StrictMode shows it twice, and a press in between began before the second time.
    await settle();
    // It presses nothing, such as a finger that scrolls.
    const touch = { bubbles: true, clientX: 20, clientY: 20, pointerType: "touch" };
    button("Go").element().dispatchEvent(new PointerEvent("pointerdown", touch));
    button("Go").element().dispatchEvent(new PointerEvent("pointercancel", touch));
    await settle(150);
    await tapOften(20, 20, 1);
    expect(pressed).toHaveBeenCalledTimes(1);
  });

  test("a double click that closes it is none on what lies behind", async () => {
    const opened = vi.fn();
    render(
      <>
        <button style={CORNER} onDoubleClick={opened}>
          Row
        </button>
        <Dialog defaultOpen>
          <DialogContent aria-label="Text">
            <DialogClose
              render={
                <button data-close-it="" style={CORNER}>
                  Close
                </button>
              }
            />
          </DialogContent>
        </Dialog>
      </>,
    );
    await expect.poll(shown).toEqual(["Text"]);
    await settle();
    await commands.pressOften("[data-close-it]", 2);
    expect(shown()).toEqual([]);
    expect(opened).not.toHaveBeenCalled();
    await settle(550);
    await button("Row").dblClick();
    expect(opened).toHaveBeenCalledTimes(1);
  });

  test.each(["the mouse", "a finger"])("on the way out, with %s: nothing behind", async (by) => {
    const [onDelete, behind] = [vi.fn(), vi.fn()];
    render(<Remove onDelete={onDelete} behind={behind} />);
    // Somewhere else, so it does not have to wait.
    await button("Delete").click();
    await expect.poll(() => shown().length).toBe(1);
    await settle(550);
    if (by === "the mouse") await commands.pressOften("#yes", 4);
    else await tapOften(20, 20, 4);
    expect(shown()).toEqual([]);
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(behind).not.toHaveBeenCalled();
  });

  test("the dialog comes a little later, and only with the press: the same", async () => {
    const onDelete = vi.fn();
    render(
      <Held initial={false}>
        {(isThere) => (
          <>
            <button style={CORNER} onClick={() => setTimeout(() => set(true), 100)}>
              Delete
            </button>
            {isThere && (
              <Dialog open>
                <DialogContent aria-label="Delete it?">
                  <button style={CORNER} onClick={onDelete}>
                    Yes
                  </button>
                </DialogContent>
              </Dialog>
            )}
          </>
        )}
      </Held>,
    );
    await expect.element(button("Delete")).toBeVisible();
    await tapOften(20, 20, 6);
    expect(shown()).toEqual(["Delete it?"]);
    expect(onDelete).not.toHaveBeenCalled();
  });

  test("it opens long after the press, and right under the next one: nothing is deleted", async () => {
    const onDelete = vi.fn();
    render(
      <Held initial={false}>
        {(open) => (
          <>
            <button style={CORNER} onClick={() => setTimeout(() => set(true), 600)}>
              Delete
            </button>
            <Dialog open={open}>
              <DialogContent aria-label="Delete it?">
                <button style={CORNER} onClick={onDelete}>
                  Yes
                </button>
              </DialogContent>
            </Dialog>
          </>
        )}
      </Held>,
    );
    await expect.element(button("Delete")).toBeVisible();
    await tapOften(20, 20, 1);
    await expect.poll(shown, { interval: 10 }).toEqual(["Delete it?"]);
    // Whoever was tired of waiting has not seen it yet.
    await tapOften(20, 20, 2);
    expect(onDelete).not.toHaveBeenCalled();
    await settle(550);
    await tapOften(20, 20, 1);
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  test("the page stood still while it opened, with a press waiting: the next one deletes nothing", async () => {
    const onDelete = vi.fn();
    render(<Remove onDelete={onDelete} />);
    await expect.element(button("Delete")).toBeVisible();
    await tapOften(20, 20, 1, 0);
    await expect.poll(shown, { interval: 10 }).toHaveLength(1);
    await settle();
    // Pressed long before it opened, and it only arrives now.
    await tapOften(20, 20, 1, 60, performance.now() - 600);
    await tapOften(20, 20, 1);
    expect(onDelete).not.toHaveBeenCalled();
    expect(shown()).toHaveLength(1);
    await settle(550);
    await tapOften(20, 20, 1);
    expect(shown()).toEqual([]);
  });

  test("a press that began before it opened does not end in it", async () => {
    const onDelete = vi.fn();
    render(
      <Held initial={false}>
        {(open) => (
          <>
            <button style={CORNER} onPointerDown={() => set(true)}>
              Delete
            </button>
            <Dialog open={open}>
              <DialogContent aria-label="Delete it?">
                <button style={CORNER} onClick={onDelete}>
                  Yes
                </button>
              </DialogContent>
            </Dialog>
          </>
        )}
      </Held>,
    );
    await expect.element(button("Delete")).toBeVisible();
    const at = { bubbles: true, clientX: 20, clientY: 20, isPrimary: true, pointerType: "touch" };
    button("Delete").element().dispatchEvent(new PointerEvent("pointerdown", at));
    await expect.poll(shown).toEqual(["Delete it?"]);
    // Held down for longer than any double click.
    await settle(700);
    const yes = button("Yes").element();
    yes.dispatchEvent(new PointerEvent("pointerup", at));
    yes.dispatchEvent(new MouseEvent("click", { ...at, detail: 1 }));
    expect(onDelete).not.toHaveBeenCalled();
  });

  test("a quick press at another place counts, and so does one after a key", async () => {
    const pressed = vi.fn();
    render(
      <Dialog>
        <DialogTrigger render={<button style={CORNER}>Open</button>} />
        <DialogContent aria-label="Text">
          <button style={{ ...CORNER, top: 200 }} onClick={pressed}>
            Other
          </button>
        </DialogContent>
      </Dialog>,
    );
    await expect.element(button("Open")).toBeVisible();
    await tapOften(20, 20, 1, 0);
    await expect.poll(shown).toEqual(["Text"]);
    await tapOften(20, 220, 1, 0);
    expect(pressed).toHaveBeenCalledTimes(1);
    await userEvent.keyboard("{Escape}");
    await tapOften(20, 20, 1, 0);
    await expect.poll(shown).toEqual(["Text"]);
  });

  test("what it shows is still loading: a double click does not close it again", async () => {
    render(
      <Held initial={false}>
        {(isLoaded) => (
          <Dialog onOpenChange={(open) => open && setTimeout(() => set(true), 250)}>
            <DialogTrigger render={<button data-open-it="">Open</button>} />
            {isLoaded && <DialogContent aria-label="Late">Text</DialogContent>}
          </Dialog>
        )}
      </Held>,
    );
    await expect.element(button("Open")).toBeVisible();
    await commands.pressOften("[data-open-it]", 2);
    await expect.poll(shown).toEqual(["Late"]);
  });

  test.each(["{Enter}", " "])(
    "opened in keydown by %j: the same key presses nothing in it",
    async (key) => {
      const onDelete = vi.fn();
      render(
        <Held initial={false}>
          {(open) => (
            <>
              <button onKeyDown={() => set(true)}>Delete</button>
              <Dialog open={open}>
                <DialogContent aria-label="Delete it?">
                  <button onClick={onDelete}>Yes</button>
                </DialogContent>
              </Dialog>
            </>
          )}
        </Held>,
      );
      await expect.element(button("Delete")).toBeVisible();
      (button("Delete").element() as HTMLElement).focus();
      await userEvent.keyboard(key);
      await expect.element(button("Yes")).toHaveFocus();
      await settle();
      expect(onDelete).not.toHaveBeenCalled();
      await userEvent.keyboard("{Enter}");
      expect(onDelete).toHaveBeenCalledTimes(1);
    },
  );
});

describe("after deleting a row, the next Enter", () => {
  const pressed = vi.fn();
  /** The rest of a row can be anything. */
  const Rows = ({ extra, foot }: { extra: (name: string) => ReactNode; foot?: ReactNode }) => (
    <Held initial={{ rows: ["Rent", "Bus"], asking: "" }}>
      {({ rows, asking }) => (
        <table>
          <tbody aria-label="Entries">
            {rows.map((name) => (
              <tr key={name}>
                <td>{extra(name)}</td>
              </tr>
            ))}
            {foot && (
              <tr>
                <td>{foot}</td>
              </tr>
            )}
          </tbody>
          <caption>
            <Dialog open={asking !== ""}>
              <DialogContent aria-label="Delete it?">
                <button
                  onClick={() => set({ rows: rows.filter((it) => it !== asking), asking: "" })}
                >
                  Yes
                </button>
              </DialogContent>
            </Dialog>
          </caption>
        </table>
      )}
    </Held>
  );
  const ask = (asking: string) => set({ rows: ["Rent", "Bus"], asking });

  test.each<[string, ReactNode, (name: string) => ReactNode]>([
    [
      "'Approve' of the next row, which only that one has",
      undefined,
      (name) => (
        <>
          {name === "Bus" && <button onClick={pressed}>Approve</button>}
          <button onClick={() => ask(name)}>{`Delete ${name}`}</button>
        </>
      ),
    ],
    [
      "'Delete all' of the sum",
      <button key="all" onClick={pressed}>
        Delete all
      </button>,
      (name) => name === "Rent" && <button onClick={() => ask(name)}>{`Delete ${name}`}</button>,
    ],
    [
      "a link of the next row",
      undefined,
      (name) =>
        name === "Rent" ? (
          <button onClick={() => ask(name)}>Delete Rent</button>
        ) : (
          <a href="#bus" onClick={pressed}>
            Bus
          </a>
        ),
    ],
  ])("does not press %s", async (_name, foot, extra) => {
    pressed.mockClear();
    render(<Rows extra={extra} foot={foot} />);
    await expect.element(button("Delete Rent")).toBeVisible();
    (button("Delete Rent").element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(button("Yes")).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect.poll(shown).toEqual([]);
    await settle();
    // Not lost either: Tab goes on from the list.
    expect(focused()).toBe("Entries");
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    expect(pressed).not.toHaveBeenCalled();
    expect(shown()).toEqual([]);
    await userEvent.keyboard(TAB);
    expect(document.activeElement!.closest("tbody")).not.toBeNull();
    // Nothing is left behind on what the product has written.
    expect(container.querySelector("tbody")!.hasAttribute("tabindex")).toBe(false);
  });
});

test.each([0, 150])("a dialog in each row, which goes %i ms after the press", async (delay) => {
  const Row = ({ name, onDelete }: { name: string; onDelete: () => void }) => (
    <li>
      <a href={`#${name}`}>{name}</a>
      <Dialog role="alertdialog">
        <DialogTrigger>{`Delete ${name}`}</DialogTrigger>
        <DialogContent>
          <DialogTitle>Delete it?</DialogTitle>
          <DialogDescription>It is gone for good.</DialogDescription>
          <DialogClose render={<button>Cancel</button>} />
          <DialogClose
            render={<button>Yes</button>}
            onClick={() => (delay === 0 ? onDelete() : setTimeout(onDelete, delay))}
          />
        </DialogContent>
      </Dialog>
    </li>
  );
  render(
    <Held initial={["Rent", "Lunch", "Bus"]}>
      {(names) => (
        <ul>
          {names.map((name) => (
            <Row
              key={name}
              name={name}
              onDelete={() => set((all: string[]) => all.filter((it) => it !== name))}
            />
          ))}
        </ul>
      )}
    </Held>,
  );
  await expect.element(button("Delete Lunch")).toBeVisible();
  (button("Delete Lunch").element() as HTMLElement).focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(button("Cancel")).toHaveFocus();
  await userEvent.keyboard(`${TAB}{Enter}`);
  await expect.poll(() => container.querySelectorAll("li").length).toBe(2);
  await expect.element(button("Delete Bus")).toHaveFocus();
});

describe("a list that shows only the latest three, and fills up", () => {
  type Kind = "a menu" | "a dialog" | "a dialog, in a <div>";
  const Latest = ({ kind, delay }: { kind: Kind; delay: number }) => {
    const [rows, setRows] = useState(["One", "Two", "Three", "Four", "Five"]);
    const [asking, ask] = useState("");
    const remove = (name: string) => {
      const go = () => setRows((all) => all.filter((it) => it !== name));
      if (delay === 0) go();
      else setTimeout(go, delay);
    };
    const [List, Row] = kind.endsWith("<div>")
      ? (["div", "div"] as const)
      : (["ul", "li"] as const);
    return (
      <>
        <List>
          {rows.slice(0, 3).map((name) => (
            <Row key={name} data-row="">
              {kind === "a menu" ? (
                <Menu>
                  <MenuTrigger>{`More ${name}`}</MenuTrigger>
                  <MenuContent>
                    <MenuItem onSelect={() => ask(name)}>Delete</MenuItem>
                  </MenuContent>
                </Menu>
              ) : (
                <Dialog>
                  <DialogTrigger>{`More ${name}`}</DialogTrigger>
                  <DialogContent aria-label="Delete it?">
                    <DialogClose render={<button>Yes</button>} onClick={() => remove(name)} />
                  </DialogContent>
                </Dialog>
              )}
            </Row>
          ))}
        </List>
        <Dialog open={asking !== ""} onOpenChange={() => ask("")}>
          <DialogContent aria-label="Delete it?">
            <DialogClose render={<button>Yes</button>} onClick={() => remove(asking)} />
          </DialogContent>
        </Dialog>
      </>
    );
  };

  test.each<[Kind, number]>([
    ["a menu", 0],
    ["a menu", 300],
    ["a dialog", 0],
    ["a dialog", 300],
    ["a dialog, in a <div>", 0],
  ])(
    "each row has %s, and the last one goes after %i ms: on to the one before",
    async (kind, delay) => {
      render(<Latest kind={kind} delay={delay} />);
      await expect.element(button("More Three")).toBeVisible();
      (button("More Three").element() as HTMLElement).focus();
      await userEvent.keyboard(kind === "a menu" ? "{Enter}{Enter}" : "{Enter}");
      await expect.poll(shown).toEqual(["Delete it?"]);
      (
        page.getByRole("dialog").getByRole("button", { name: "Yes" }).element() as HTMLElement
      ).focus();
      await userEvent.keyboard("{Enter}");
      // The fourth has come to where the third was.
      await expect.element(button("More Four")).toBeVisible();
      await expect.element(button("More Two")).toHaveFocus();
    },
  );
});

test("the next page has a button of the same kind: it does not get focus", async () => {
  const Page = ({ name, onDelete }: { name: string; onDelete?: () => void }) => (
    <section>
      <Dialog>
        <DialogTrigger>{`More ${name}`}</DialogTrigger>
        <DialogContent aria-label="Delete it?">
          <DialogClose render={<button>Yes</button>} {...(onDelete && { onClick: onDelete })} />
        </DialogContent>
      </Dialog>
    </section>
  );
  render(
    <Held initial={1}>
      {(step) => (
        <>
          {step === 1 ? (
            <Page key="1" name="Entry" onDelete={() => set(2)} />
          ) : (
            <Page key="2" name="List" />
          )}
          <section>Foot</section>
        </>
      )}
    </Held>,
  );
  await expect.element(button("More Entry")).toBeVisible();
  (button("More Entry").element() as HTMLElement).focus();
  await userEvent.keyboard("{Enter}");
  await expect.poll(shown).toEqual(["Delete it?"]);
  (button("Yes").element() as HTMLElement).focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(button("More List")).toBeVisible();
  await settle();
  expect(focused()).toBe("nothing");
});

test.each([
  ["its own attribute", "[hidden] { display: none }"],
  ["a class around it", ".second .panel { display: none }"],
])(
  "the tab that it was opened from is hidden by %s: the page stays at the top",
  async (by, css) => {
    const focusedAgain = vi.fn();
    render(
      <Held initial={{ open: false, isSecond: false }}>
        {({ open, isSecond }) => (
          <main className={isSecond ? "second" : ""} style={{ minHeight: 5000 }}>
            <style>{css}</style>
            <p style={{ height: 2500 }}>What both tabs have</p>
            <div className="panel" hidden={isSecond && by === "its own attribute"}>
              <button onClick={() => set({ open: true, isSecond })} onFocus={focusedAgain}>
                Move
              </button>
            </div>
            <Dialog open={open}>
              <DialogContent aria-label="Move it?">
                <button
                  onClick={() => {
                    set({ open: false, isSecond: true });
                    window.scrollTo(0, 0);
                  }}
                >
                  Yes
                </button>
              </DialogContent>
            </Dialog>
          </main>
        )}
      </Held>,
    );
    await button("Move").click();
    await expect.element(button("Yes")).toHaveFocus();
    focusedAgain.mockClear();
    await userEvent.keyboard("{Enter}");
    await expect.poll(shown).toEqual([]);
    await settle();
    expect(window.scrollY).toBe(0);
    if (by === "its own attribute") expect(focusedAgain).not.toHaveBeenCalled();
  },
);

test.each([
  ["the mouse", ".row:hover .act"],
  ["focus", ".row:focus-within .act"],
])(
  "buttons that show with %s, and the row gets a class as it opens: it stays open",
  async (by, on) => {
    const changed = vi.fn();
    const Row = () => {
      const [open, setOpen] = useState(false);
      const [isActive, setActive] = useState(false);
      return (
        <div className={isActive ? "row active" : "row"} style={{ padding: 20 }}>
          <a href="#rent">Rent</a>
          <div className="act">
            <Dialog
              open={open}
              onOpenChange={(next) => {
                setOpen(next);
                // As with whatever the product does in an effect.
                setTimeout(() => setActive(next));
                changed(next);
              }}
            >
              <DialogTrigger>Edit</DialogTrigger>
              <DialogContent aria-label="Edit it">Text</DialogContent>
            </Dialog>
          </div>
        </div>
      );
    };
    render(
      <>
        <style>{`.act { display: none } ${on} { display: flex }`}</style>
        <Row />
      </>,
    );
    if (by === "the mouse") {
      await page.getByText("Rent").hover();
      await button("Edit").click();
    } else {
      await expect.element(page.getByRole("link")).toBeVisible();
      (page.getByRole("link").element() as HTMLElement).focus();
      await userEvent.keyboard(`${TAB}{Enter}`);
    }
    await expect.poll(shown).toEqual(["Edit it"]);
    await commands.glideMouse([20, 20], [300, 300], 50);
    await settle(200);
    expect(shown()).toEqual(["Edit it"]);
    expect(changed.mock.calls).toEqual([[true]]);
    await userEvent.keyboard("{Escape}");
    await expect.poll(shown).toEqual([]);
    expect(isLocked()).toBe(false);
  },
);

test("two that lead to each other: Escape goes back to what opened the first one", async () => {
  const Steps = () => {
    const [one, setOne] = useState(false);
    const [two, setTwo] = useState(false);
    return (
      <>
        <button onClick={() => setOne(true)}>Start</button>
        <Dialog open={one} onOpenChange={setOne}>
          <DialogContent aria-label="One">
            <DialogClose render={<button>Next</button>} onClick={() => setTwo(true)} />
          </DialogContent>
        </Dialog>
        <Dialog open={two} onOpenChange={setTwo}>
          <DialogContent aria-label="Two">
            <DialogClose render={<button>Back</button>} onClick={() => setOne(true)} />
          </DialogContent>
        </Dialog>
      </>
    );
  };
  render(<Steps />);
  for (const rounds of [0, 1, 3]) {
    await expect.element(button("Start")).toBeVisible();
    (button("Start").element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    await expect.poll(shown).toEqual(["One"]);
    for (let round = 0; round < rounds; round++) {
      (button("Next").element() as HTMLElement).focus();
      await userEvent.keyboard("{Enter}");
      await expect.poll(shown).toEqual(["Two"]);
      (button("Back").element() as HTMLElement).focus();
      await userEvent.keyboard("{Enter}");
      await expect.poll(shown).toEqual(["One"]);
    }
    await userEvent.keyboard("{Escape}");
    await expect.poll(shown).toEqual([]);
    await expect.element(button("Start")).toHaveFocus();
    expect(isLocked()).toBe(false);
  }
});

describe.each(["display: none", "visibility: hidden"])(
  "buttons with %s until focus is in their row",
  (hidden) => {
    const style = `
    .act { ${hidden} }
    .row:hover .act, .row:focus-within .act { display: block; visibility: visible }
  `;

    test.each([
      ["in there", true],
      ["elsewhere", false],
    ])("a dialog %s opens, and focus goes back", async (_name, isInside) => {
      const dialog = (open: boolean) => (
        <Dialog open={open} onOpenChange={set}>
          <DialogContent aria-label="Edit it">
            <button>One</button>
            <button>Two</button>
          </DialogContent>
        </Dialog>
      );
      render(
        <Held initial={false}>
          {(open) => (
            <>
              <style>{style}</style>
              <div className="row">
                <a href="#rent">Rent</a>
                <div className="act">
                  <button onClick={() => set(true)}>Edit</button>
                  {isInside && dialog(open)}
                </div>
              </div>
              {!isInside && dialog(open)}
            </>
          )}
        </Held>,
      );
      await expect.element(page.getByRole("link")).toBeVisible();
      (page.getByRole("link").element() as HTMLElement).focus();
      await userEvent.keyboard(`${TAB}{Enter}`);
      await expect.element(button("One")).toHaveFocus();
      await settle();
      expect(shown()).toEqual(["Edit it"]);
      await userEvent.keyboard(TAB);
      await expect.element(button("Two")).toHaveFocus();
      await userEvent.keyboard("{Escape}");
      await expect.poll(shown).toEqual([]);
      await expect.element(button("Edit")).toHaveFocus();
      expect(isLocked()).toBe(false);
      expect(container.querySelector("[style]:not(dialog)")).toBeNull();
    });
  },
);

test("buttons that show while the mouse is on their row: a dialog in there stays open", async () => {
  render(
    <>
      <style>{".act { display: none } .row:hover .act { display: flex }"}</style>
      <div className="row" style={{ padding: 20 }}>
        <span>Rent</span>
        <div className="act">
          <Dialog>
            <DialogTrigger>Edit</DialogTrigger>
            <DialogContent aria-label="Edit it">Text</DialogContent>
          </Dialog>
        </div>
      </div>
    </>,
  );
  await page.getByText("Rent").hover();
  await button("Edit").click();
  await expect.poll(shown).toEqual(["Edit it"]);
  await commands.glideMouse([20, 20], [300, 300], 50);
  await settle(200);
  expect(shown()).toEqual(["Edit it"]);
  await userEvent.keyboard("{Escape}");
  await expect.poll(shown).toEqual([]);
  expect(isLocked()).toBe(false);
  expect(container.querySelector("[style]:not(.row, dialog)")).toBeNull();
  // The button cannot be seen any more, but what it is in can.
  await expect.poll(() => document.activeElement?.className).toBe("row");
  await userEvent.keyboard("{Enter}");
  expect(shown()).toEqual([]);
});

test("the product hides what shows only with the mouse: the dialog does not stay", async () => {
  const changed = vi.fn();
  render(
    <Held initial={false}>
      {(isHidden) => (
        <>
          <style>{".act { display: none } .row:hover .act:not([hidden]) { display: flex }"}</style>
          <div className="row" style={{ padding: 20 }}>
            <span>Rent</span>
            <div className="act" hidden={isHidden}>
              <Dialog onOpenChange={changed}>
                <DialogTrigger>Edit</DialogTrigger>
                <DialogContent aria-label="Edit it">Text</DialogContent>
              </Dialog>
            </div>
          </div>
        </>
      )}
    </Held>,
  );
  await page.getByText("Rent").hover();
  await button("Edit").click();
  await expect.poll(shown).toEqual(["Edit it"]);
  await commands.glideMouse([20, 20], [300, 300], 50);
  await settle();
  expect(shown()).toEqual(["Edit it"]);
  set(true);
  await expect.poll(shown).toEqual([]);
  expect(isLocked()).toBe(false);
  expect(changed).toHaveBeenLastCalledWith(false, expect.anything());
});

test("a step that hides while another dialog is above leaves nothing on the page", async () => {
  render(
    <Held initial={{ isHidden: false, open: false }}>
      {({ isHidden, open }) => (
        <main>
          <Dialog defaultOpen>
            <DialogContent aria-label="Lower">
              <div hidden={isHidden}>
                <button onClick={() => set({ isHidden: false, open: true })}>More</button>
              </div>
            </DialogContent>
          </Dialog>
          <Dialog open={open}>
            <DialogContent aria-label="Upper">
              <button onClick={() => set({ isHidden: true, open: false })}>Done</button>
            </DialogContent>
          </Dialog>
        </main>
      )}
    </Held>,
  );
  await button("More").click();
  await settle(550);
  await button("Done").click();
  await expect.poll(shown).toEqual(["Lower"]);
  await settle();
  expect(container.querySelector("dialog")!.contains(document.activeElement)).toBe(true);
  await userEvent.keyboard("{Escape}");
  await expect.poll(shown).toEqual([]);
  await settle();
  expect(container.querySelector("main")!.hasAttribute("tabindex")).toBe(false);
});

test.each([false, true])(
  "without a trigger, another key for its content: it stays open",
  async (isStrict) => {
    const changed = vi.fn();
    const ui = (
      <Held initial={1}>
        {(step) => (
          <Dialog defaultOpen onOpenChange={changed}>
            <DialogContent key={step} aria-label={`Step ${step}`}>
              <button onClick={() => set(step + 1)}>{`Next ${step}`}</button>
            </DialogContent>
          </Dialog>
        )}
      </Held>
    );
    render(isStrict ? <StrictMode>{ui}</StrictMode> : ui);
    await button("Next 1").click();
    await settle();
    expect(shown()).toEqual(["Step 2"]);
    await expect.element(button("Next 2")).toHaveFocus();
    expect(changed).not.toHaveBeenCalled();
  },
);

describe("a menu in a <dialog> of the product", () => {
  const menu = (open?: boolean) => (
    <Menu defaultOpen={open}>
      <MenuTrigger>More</MenuTrigger>
      <MenuContent>
        <MenuItem onSelect={() => {}}>Edit</MenuItem>
      </MenuContent>
    </Menu>
  );
  const isMenuShown = () => container.querySelector('[role="menu"]')!.matches(":popover-open");

  test("that is a popover: it opens", async () => {
    render(<dialog popover="auto">{menu()}</dialog>);
    await expect.poll(() => container.querySelector("dialog")).toBeTruthy();
    container.querySelector("dialog")!.showPopover();
    await button("More").click();
    await expect.poll(isMenuShown).toBe(true);
  });

  test("that CSS shows while it is closed: the page stays, and the menu is open", async () => {
    render(<dialog style={{ display: "block", opacity: 0.5 }}>{menu(true)}</dialog>);
    await expect.poll(() => container.querySelector("dialog")).toBeTruthy();
    await expect.poll(isMenuShown).toBe(true);
  });
});

test("an error of the server is said while the label is hidden", async () => {
  document.querySelector("[data-tide-announcer]")?.remove();
  render(
    <>
      <style>{"label { display: none }"}</style>
      <Field label="Name" error="Taken">
        <TextField />
      </Field>
    </>,
  );
  await expect
    .poll(() => document.querySelector("[data-tide-announcer]")?.textContent)
    .toBe("Name: Taken");
});

test.each([
  ["has no box of its own", "display: none", "display: contents"],
  [
    "stays as large as it was",
    "content-visibility: hidden; height: 60px",
    "content-visibility: visible; height: 60px",
  ],
])("a busy button is said once it shows, in what %s", async (_name, before, after) => {
  document.querySelector("[data-tide-announcer]")?.remove();
  render(
    <Held initial={false}>
      {(isShown) => (
        <div className={isShown ? "on" : undefined}>
          <style>{`.box { ${before} } .on .box { ${after} }`}</style>
          <div className="box">
            <Button pending>Save</Button>
          </div>
        </div>
      )}
    </Held>,
  );
  await settle(200);
  const said = () => document.querySelector("[data-tide-announcer]")?.textContent;
  expect(said()).toBeUndefined();
  set(true);
  await expect.poll(said).toBe("In progress");
});

describe("Escape, with something of the product in a shadow root on top", () => {
  const inShadow = (html: string) => (
    <div
      id="host"
      ref={(host) => {
        if (host && !host.shadowRoot) host.attachShadow({ mode: "open" }).innerHTML = html;
      }}
    />
  );
  const inner = (selector: string) =>
    container.querySelector("#host")!.shadowRoot!.querySelector<HTMLElement>(selector)!;

  test.each([
    ["a popover", '<div popover="auto"><button>In</button></div>', ":popover-open"],
    ["a dialog", "<dialog><button>In</button></dialog>", ":modal"],
  ])("closes %s first", async (_name, html, isOpen) => {
    render(
      <Dialog>
        <DialogTrigger>Open</DialogTrigger>
        <DialogContent aria-label="Lower">
          <button
            onClick={() => {
              const it = inner("[popover], dialog");
              if (it instanceof HTMLDialogElement) it.showModal();
              else it.showPopover();
              inner("button").focus();
            }}
          >
            Show
          </button>
          {inShadow(html)}
        </DialogContent>
      </Dialog>,
    );
    await button("Open").click();
    await button("Show").click();
    const it = inner("[popover], dialog");
    await expect.poll(() => it.matches(isOpen)).toBe(true);
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => it.matches(isOpen)).toBe(false);
    expect(shown()).toEqual(["Lower"]);
  });

  test("closes a menu in the shadow root of the product's <dialog>", async () => {
    const host = container.appendChild(document.createElement("dialog"));
    const shadow = host.appendChild(document.createElement("div")).attachShadow({ mode: "open" });
    const root = createRoot(shadow.appendChild(document.createElement("div")));
    root.render(
      <Menu>
        <MenuTrigger>More</MenuTrigger>
        <MenuContent>
          <MenuItem onSelect={() => {}}>Edit</MenuItem>
        </MenuContent>
      </Menu>,
    );
    host.append(document.createElement("input"));
    host.showModal();
    await expect.poll(() => shadow.querySelector("button")).toBeTruthy();
    // A tap leaves focus, and the keyboard, where it was.
    host.querySelector("input")!.focus();
    const touch = { bubbles: true, isPrimary: true, pointerType: "touch" };
    shadow.querySelector("button")!.dispatchEvent(new PointerEvent("pointerdown", touch));
    shadow.querySelector("button")!.click();
    const isMenuShown = () => shadow.querySelector('[role="menu"]')!.matches(":popover-open");
    await expect.poll(isMenuShown).toBe(true);
    await userEvent.keyboard("{Escape}");
    await expect.poll(isMenuShown).toBe(false);
    expect(host.open).toBe(true);
    root.unmount();
    host.remove();
  });
});

function Drawing({ label }: { label: string }) {
  const focusable = { tabIndex: 0, role: "img", "aria-label": label };
  return <svg {...focusable} width="20" height="20" />;
}

test("Tab stops at a drawing at both ends", async () => {
  render(
    <Dialog defaultOpen>
      <DialogContent aria-label="Spending">
        <Drawing label="First" />
        <button>Middle</button>
        <Drawing label="Last" />
      </DialogContent>
    </Dialog>,
  );
  const seen: unknown[] = [];
  await expect.poll(focused).toBe("First");
  for (let times = 0; times < 3; times++) {
    await userEvent.keyboard(TAB);
    await settle(20);
    seen.push(focused());
  }
  expect(seen).toEqual(["Middle", "Last", "First"]);
});
