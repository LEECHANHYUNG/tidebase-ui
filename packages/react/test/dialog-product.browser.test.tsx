import { Button } from "@tidebase-ui/react";
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  type DialogProps,
  DialogTitle,
  DialogTrigger,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from "@tidebase-ui/react/experimental";
import { Activity, type ReactElement, type ReactNode, useState } from "react";
import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { TAB } from "./keys.ts";
import { container, render, watchProblems } from "./render.tsx";
import "@tidebase-ui/react/styles.css";

/** Dialogs in a product: opened from a menu, one on top of another, and with a state of its own. */

const button = (name: string) => page.getByRole("button", { name, exact: true });
const buttonNow = (name: string) =>
  [...container.querySelectorAll<HTMLElement>("button")].find(
    (it) => (it.getAttribute("aria-label") ?? it.textContent) === name,
  )!;
const settle = (ms = 60) => new Promise((done) => setTimeout(done, ms));
const focused = () => {
  const it = document.activeElement;
  return it === document.body ? "nothing" : (it?.getAttribute("aria-label") ?? it?.textContent);
};
const shown = () =>
  [...container.querySelectorAll("dialog")]
    .filter((it) => it.matches(":modal"))
    .map((it) => it.getAttribute("aria-label") ?? it.querySelector("h2")?.textContent);

/** What the test does to the product from outside. */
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

describe("deleting a row from its menu", () => {
  /** How the product can be put together. In all of them the user must get the same. */
  type Kind = "kept" | "only while open" | "one in each row";

  function Rows({ kind, delay, names }: { kind: Kind; delay: number; names: string[] }) {
    const [rows, setRows] = useState(names);
    const [asking, ask] = useState<string>();
    const remove = () => {
      const without = () => setRows((all) => all.filter((it) => it !== asking));
      if (delay === 0) without();
      else setTimeout(without, delay);
      ask(undefined);
    };
    const question = (
      <Dialog role="alertdialog" open={asking !== undefined} onOpenChange={() => ask(undefined)}>
        <DialogContent>
          <DialogTitle>Delete {asking}?</DialogTitle>
          <DialogDescription>It is gone for good.</DialogDescription>
          <DialogActions>
            <DialogClose render={<Button variant="subtle">Cancel</Button>} />
            <Button tone="danger" onClick={remove}>
              Delete it
            </Button>
          </DialogActions>
        </DialogContent>
      </Dialog>
    );
    return (
      <>
        <h1>Entries</h1>
        <ul>
          {rows.map((name) => (
            <li key={name}>
              <a href={`#${name}`}>{name}</a>
              <Menu>
                <MenuTrigger aria-label={`More about ${name}`}>…</MenuTrigger>
                <MenuContent>
                  <MenuItem onSelect={() => {}}>Edit</MenuItem>
                  <MenuItem onSelect={() => ask(name)}>Delete</MenuItem>
                </MenuContent>
              </Menu>
              {kind === "one in each row" && asking === name && question}
            </li>
          ))}
        </ul>
        {kind === "kept" && question}
        {kind === "only while open" && asking && question}
        <button>Add</button>
      </>
    );
  }

  async function askFor(name: string) {
    await expect.element(button(`More about ${name}`)).toBeVisible();
    buttonNow(`More about ${name}`).focus();
    await userEvent.keyboard("{Enter}{ArrowDown}{Enter}");
    await expect.poll(shown).toEqual([`Delete ${name}?`]);
    await expect.element(button("Cancel")).toHaveFocus();
  }

  describe.each<Kind>(["kept", "only while open", "one in each row"])("a dialog, %s", (kind) => {
    test.each(["{Escape}", "{Enter}"])("%s goes back to the menu button", async (key) => {
      render(<Rows kind={kind} delay={0} names={["Rent", "Lunch"]} />);
      await askFor("Rent");
      await userEvent.keyboard(key);
      await expect.poll(shown).toEqual([]);
      await expect.element(button("More about Rent")).toHaveFocus();
    });

    test.each([
      ["at once", 0],
      ["a little later", 150],
    ])(
      "the row is gone %s: on to the next one, and at the end to the one before",
      async (_n, delay) => {
        render(<Rows kind={kind} delay={delay} names={["Rent", "Lunch", "Bus"]} />);
        await askFor("Lunch");
        await userEvent.keyboard(`${TAB}{Enter}`);
        await expect.poll(() => container.querySelectorAll("li").length).toBe(2);
        await expect.element(button("More about Bus")).toHaveFocus();
        await askFor("Bus");
        await userEvent.keyboard(`${TAB}{Enter}`);
        await expect.poll(() => container.querySelectorAll("li").length).toBe(1);
        await expect.element(button("More about Rent")).toHaveFocus();
      },
    );
  });

  test("the last row is gone: focus is on the list, and Tab goes on from there", async () => {
    render(<Rows kind="kept" delay={0} names={["Rent"]} />);
    await askFor("Rent");
    await userEvent.keyboard(`${TAB}{Enter}`);
    await expect.poll(() => document.activeElement?.localName).toBe("ul");
    await userEvent.keyboard(TAB);
    await expect.element(button("Add")).toHaveFocus();
  });

  test("a row that goes later does not take focus from where the user is by then", async () => {
    render(<Rows kind="kept" delay={300} names={["Rent", "Lunch"]} />);
    await askFor("Rent");
    await userEvent.keyboard(`${TAB}{Enter}`);
    await expect.element(button("More about Rent")).toHaveFocus();
    buttonNow("Add").focus();
    await expect.poll(() => container.querySelectorAll("li").length).toBe(1);
    await settle();
    expect(focused()).toBe("Add");
    // Nor does it bring focus back that a press has put nowhere.
    await askFor("Lunch");
    await userEvent.keyboard(`${TAB}{Enter}`);
    await expect.element(button("More about Lunch")).toHaveFocus();
    await userEvent.click(page.getByRole("heading", { name: "Entries" }));
    (document.activeElement as HTMLElement).blur();
    await expect.poll(() => container.querySelectorAll("li").length).toBe(0);
    await settle();
    expect(focused()).toBe("nothing");
  });

  test("the page does not move", async () => {
    render(
      <div style={{ paddingBlock: 1500 }}>
        <Rows kind="kept" delay={0} names={["Rent", "Lunch", "Bus"]} />
      </div>,
    );
    await expect.element(button("More about Rent")).toBeInTheDocument();
    // Half of it is above the edge.
    window.scrollTo(0, window.scrollY + buttonNow("More about Rent").getBoundingClientRect().y + 8);
    buttonNow("More about Rent").focus({ preventScroll: true });
    await userEvent.keyboard("{Enter}{ArrowDown}{Enter}");
    await expect.poll(shown).toEqual(["Delete Rent?"]);
    // The menu may have moved it. Now a part of it is out of sight again.
    window.scrollBy(0, 8);
    const at = window.scrollY;
    await userEvent.keyboard("{Escape}");
    await expect.element(button("More about Rent")).toHaveFocus();
    expect(window.scrollY).toBe(at);
  });
});

describe("a key that is held down", () => {
  const Counted = ({ pressed }: { pressed: () => void }) => (
    <Dialog role="alertdialog">
      <DialogTrigger>Delete</DialogTrigger>
      <DialogContent>
        <DialogTitle>Delete it?</DialogTitle>
        <DialogDescription>It is gone for good.</DialogDescription>
        <DialogClose render={<button onClick={pressed}>Cancel</button>} />
      </DialogContent>
    </Dialog>
  );

  test.each(["{Enter>6/}", "[Space>6/]"])(
    "%s on the trigger opens it, and no more",
    async (keys) => {
      const pressed = vi.fn();
      render(<Counted pressed={pressed} />);
      await expect.element(button("Delete")).toBeVisible();
      buttonNow("Delete").focus();
      await userEvent.keyboard(keys);
      await settle();
      expect(pressed).not.toHaveBeenCalled();
      expect(shown()).toEqual(["Delete it?"]);
      // The next press is one of its own.
      await userEvent.keyboard("{Enter}");
      await expect.poll(shown).toEqual([]);
      expect(pressed).toHaveBeenCalledTimes(1);
    },
  );

  test.each(["{Enter>6/}", "[Space>6/]"])("%s on a menu item, the same", async (keys) => {
    const pressed = vi.fn();
    render(
      <Held initial={false}>
        {(open) => (
          <>
            <Menu>
              <MenuTrigger>More</MenuTrigger>
              <MenuContent>
                <MenuItem onSelect={() => set(true)}>Delete</MenuItem>
              </MenuContent>
            </Menu>
            <Dialog open={open} onOpenChange={set}>
              <DialogContent aria-label="Question">
                <button onClick={pressed}>Delete it</button>
              </DialogContent>
            </Dialog>
          </>
        )}
      </Held>,
    );
    await expect.element(button("More")).toBeVisible();
    buttonNow("More").focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByRole("menuitem")).toHaveFocus();
    await userEvent.keyboard(keys);
    await settle();
    expect(shown()).toEqual(["Question"]);
    await expect.element(button("Delete it")).toHaveFocus();
    expect(pressed).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}");
    expect(pressed).toHaveBeenCalledTimes(1);
  });

  test("Enter on a button of the product, and on the one that closes it", async () => {
    const opened = vi.fn();
    render(
      <Held initial={false}>
        {(open) => (
          <>
            <button
              onClick={() => {
                opened();
                set(true);
              }}
            >
              Ask
            </button>
            <Dialog open={open} onOpenChange={set}>
              <DialogContent aria-label="Question">
                <DialogClose render={<button>Cancel</button>} />
                <button>Other</button>
              </DialogContent>
            </Dialog>
          </>
        )}
      </Held>,
    );
    await expect.element(button("Ask")).toBeVisible();
    buttonNow("Ask").focus();
    await userEvent.keyboard("{Enter>6/}");
    await settle();
    expect(shown()).toEqual(["Question"]);
    expect(opened).toHaveBeenCalledTimes(1);
    buttonNow("Cancel").focus();
    // It would open again, from the button that gets focus back.
    await userEvent.keyboard("{Enter>8/}");
    await settle();
    expect(shown()).toEqual([]);
    expect(opened).toHaveBeenCalledTimes(1);
  });
});

describe("one on top of another", () => {
  const changes: string[] = [];
  const note =
    (name: string) =>
    (_open: boolean, { reason }: { reason: string }) =>
      void changes.push(`${name}: ${reason}`);

  const Stack = ({ inner }: { inner?: Partial<DialogProps> }) => (
    <Dialog onOpenChange={note("lower")}>
      <DialogTrigger>Open</DialogTrigger>
      <DialogContent aria-label="Lower">
        <input aria-label="Name" />
        <Menu onOpenChange={note("menu")}>
          <MenuTrigger>More</MenuTrigger>
          <MenuContent>
            <MenuItem onSelect={() => {}}>First</MenuItem>
            <MenuItem onSelect={() => {}}>Second</MenuItem>
          </MenuContent>
        </Menu>
        <Dialog onOpenChange={note("upper")} {...(inner as object)}>
          <DialogTrigger>Next</DialogTrigger>
          <DialogContent aria-label="Upper">
            <DialogClose render={<button>Back</button>} />
          </DialogContent>
        </Dialog>
      </DialogContent>
    </Dialog>
  );

  async function build() {
    changes.length = 0;
    render(<Stack />);
    await button("Open").click();
    await expect.poll(shown).toEqual(["Lower"]);
    changes.length = 0;
  }

  test("Escape closes one at a time, also when it is held down", async () => {
    await build();
    await button("Next").click();
    await expect.poll(shown).toEqual(["Lower", "Upper"]);
    await userEvent.keyboard("{Escape>5/}");
    await settle();
    expect(shown()).toEqual(["Lower"]);
    await expect.element(button("Next")).toHaveFocus();
    await button("More").click();
    await expect.element(page.getByRole("menu")).toBeVisible();
    await userEvent.keyboard("{Escape>5/}");
    await settle();
    expect(shown()).toEqual(["Lower"]);
    await expect.element(button("More")).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(shown()).toEqual([]);
    await expect.element(button("Open")).toHaveFocus();
    expect(changes).toEqual([
      "upper: trigger",
      "upper: escape",
      "menu: trigger",
      "menu: escape",
      "lower: escape",
    ]);
  });

  test("a press on the backdrop closes the menu first, and then the dialog", async () => {
    await build();
    await button("More").click();
    await expect.element(page.getByRole("menu")).toBeVisible();
    const corner = { position: { x: 4, y: 4 } };
    await page.elementLocator(document.documentElement).click(corner);
    await settle();
    expect(changes).toEqual(["menu: trigger", "menu: outside-press"]);
    expect(shown()).toEqual(["Lower"]);
    await page.elementLocator(document.documentElement).click(corner);
    await expect.poll(shown).toEqual([]);
  });

  test("Tab leaves the menu and stays in the dialog", async () => {
    changes.length = 0;
    render(
      <Dialog defaultOpen>
        <DialogContent aria-label="Only">
          <button>First</button>
          <Menu>
            <MenuTrigger>More</MenuTrigger>
            <MenuContent>
              <MenuItem onSelect={() => {}}>Item</MenuItem>
            </MenuContent>
          </Menu>
        </DialogContent>
      </Dialog>,
    );
    await button("More").click();
    await expect.element(page.getByRole("menuitem")).toHaveFocus();
    await userEvent.keyboard(TAB);
    await expect.element(button("First")).toHaveFocus();
    await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
  });

  test("an arrow key leads into a menu that was opened by touch, from a text field", async () => {
    await build();
    await expect.element(page.getByRole("textbox")).toHaveFocus();
    const more = buttonNow("More");
    more.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
    more.click();
    await expect.element(page.getByRole("menu")).toBeVisible();
    await expect.element(page.getByRole("textbox")).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(page.getByRole("menuitem", { name: "First" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(page.getByRole("menuitem", { name: "Second" })).toHaveFocus();
  });

  test("when the one below is closed, what lies in it closes as well", async () => {
    const problems = watchProblems();
    render(
      <Held initial={true}>
        {(open) => (
          <>
            <button>Behind</button>
            <Dialog open={open} onOpenChange={note("lower")}>
              <DialogContent aria-label="Lower">
                <Menu onOpenChange={note("menu")}>
                  <MenuTrigger>More</MenuTrigger>
                  <MenuContent>
                    <MenuItem onSelect={() => {}}>First</MenuItem>
                  </MenuContent>
                </Menu>
                <Dialog onOpenChange={note("upper")}>
                  <DialogTrigger>Next</DialogTrigger>
                  <DialogContent aria-label="Upper">Text</DialogContent>
                </Dialog>
              </DialogContent>
            </Dialog>
          </>
        )}
      </Held>,
    );
    for (const name of ["Next", "More"]) {
      await button(name).click();
      await settle();
      changes.length = 0;
      set(false);
      await expect.poll(shown).toEqual([]);
      expect(changes).toEqual([`${name === "Next" ? "upper" : "menu"}: content-hidden`]);
      // Nothing is left that takes the keys, or keeps the page still.
      expect(getComputedStyle(document.body).overflowY).toBe("visible");
      await button("Behind").click();
      set(true);
      await expect.poll(shown).toEqual(["Lower"]);
      await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
    }
    expect(problems).toEqual([]);
  });

  test("one inside of another that both start open: the inner one waits, and is on top", async () => {
    render(<Stack inner={{ defaultOpen: true }} />);
    await expect.element(button("Open")).toBeVisible();
    await settle();
    // Nobody could see it, so it must not block the page.
    expect(shown()).toEqual([]);
    await button("Open").click();
    await expect.poll(shown).toEqual(["Lower", "Upper"]);
    expect(focused()).toBe("Upper");
    await userEvent.keyboard("{Escape}");
    expect(shown()).toEqual(["Lower"]);
    await userEvent.keyboard("{Escape}");
    expect(shown()).toEqual([]);
    await expect.element(button("Open")).toHaveFocus();
  });

  test("both close, whoever closes them: focus goes all the way back", async () => {
    render(
      <Held initial={{ lower: false, upper: false }}>
        {(open) => (
          <>
            <button onClick={() => set({ lower: true, upper: false })}>Start</button>
            <Dialog open={open.lower}>
              <DialogContent aria-label="Lower">
                <button onClick={() => set({ lower: true, upper: true })}>Next</button>
              </DialogContent>
            </Dialog>
            <Dialog open={open.upper}>
              <DialogContent aria-label="Upper">
                <button>In front</button>
              </DialogContent>
            </Dialog>
          </>
        )}
      </Held>,
    );
    for (const last of [
      { lower: false, upper: false },
      { lower: false, upper: true },
    ]) {
      await expect.element(button("Start")).toBeVisible();
      buttonNow("Start").focus();
      await userEvent.keyboard("{Enter}");
      await expect.poll(shown).toEqual(["Lower"]);
      await userEvent.keyboard("{Enter}");
      await expect.poll(shown).toEqual(["Lower", "Upper"]);
      set(last);
      await expect.poll(shown).toEqual(last.upper ? ["Upper"] : []);
      if (last.upper) expect(focused()).toBe("In front");
      set({ lower: false, upper: false });
      await expect.poll(shown).toEqual([]);
      await expect.element(button("Start")).toHaveFocus();
    }
  });
});

describe.each([
  ["before it", ["first", "second"]],
  ["after it", ["second", "first"]],
])("one that takes the place of another, which is %s in the document", (_name, order) => {
  test("focus goes back to what opened the first one", async () => {
    render(
      <Held initial="">
        {(open) => (
          <>
            <button onClick={() => set("first")}>Start</button>
            {order.map((name) => (
              <Dialog key={name} open={open === name} onOpenChange={() => set("")}>
                <DialogContent aria-label={name}>
                  <button onClick={() => set("second")}>{`In ${name}`}</button>
                </DialogContent>
              </Dialog>
            ))}
          </>
        )}
      </Held>,
    );
    await expect.element(button("Start")).toBeVisible();
    buttonNow("Start").focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(button("In first")).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect.element(button("In second")).toHaveFocus();
    expect(shown()).toEqual(["second"]);
    await userEvent.keyboard("{Escape}");
    expect(shown()).toEqual([]);
    await expect.element(button("Start")).toHaveFocus();
    expect(getComputedStyle(document.body).overflowY).toBe("visible");
  });
});

describe("a product that keeps `open`", () => {
  const Slow = ({
    delay,
    refuses,
    onAsk,
    children,
  }: {
    delay: number;
    refuses?: boolean;
    onAsk?: (text: string) => void;
    children?: ReactNode;
  }) => {
    const [open, setOpen] = useState(false);
    return (
      <Dialog
        open={open}
        onOpenChange={(next, { reason }) => {
          onAsk?.(`${next} ${reason}`);
          if (!next && refuses) return;
          if (delay === 0) setOpen(next);
          else setTimeout(() => setOpen(next), delay);
        }}
      >
        <DialogTrigger>Open</DialogTrigger>
        <DialogContent aria-label="Slow">
          <button>Inside</button>
          {children}
        </DialogContent>
      </Dialog>
    );
  };

  test("nothing happens before it says so, and each press is told once", async () => {
    const asked: string[] = [];
    render(<Slow delay={120} onAsk={(it) => asked.push(it)} />);
    await button("Open").click();
    expect(shown()).toEqual([]);
    await expect.poll(shown).toEqual(["Slow"]);
    await userEvent.keyboard("{Escape}");
    expect(shown()).toEqual(["Slow"]);
    await expect.element(button("Inside")).toHaveFocus();
    await expect.poll(shown).toEqual([]);
    await expect.element(button("Open")).toHaveFocus();
    expect(asked).toEqual(["true trigger", "false escape"]);
  });

  test("opened and taken back at once, it never shows, and the page is free", async () => {
    render(
      <Held initial={false}>
        {(open) => (
          <>
            <Dialog open={open}>
              <DialogContent aria-label="Slow">Text</DialogContent>
            </Dialog>
            <button>Behind</button>
          </>
        )}
      </Held>,
    );
    await expect.element(button("Behind")).toBeVisible();
    buttonNow("Behind").focus();
    for (const value of [true, false, true, false]) {
      set(value);
      await Promise.resolve();
    }
    await settle();
    expect(shown()).toEqual([]);
    expect(focused()).toBe("Behind");
    expect(getComputedStyle(document.body).overflowY).toBe("visible");
    set(true);
    await expect.poll(shown).toEqual(["Slow"]);
  });

  test("it can stay open, however often Escape is pressed", async () => {
    const asked: string[] = [];
    render(<Slow delay={0} refuses onAsk={(it) => asked.push(it)} />);
    await button("Open").click();
    await expect.poll(shown).toEqual(["Slow"]);
    // From the third one on some browsers close it by themselves.
    await userEvent.keyboard("{Escape}{Escape}{Escape}{Escape}{Escape}");
    await settle();
    expect(shown()).toEqual(["Slow"]);
    await expect.element(button("Inside")).toHaveFocus();
    expect(asked).toEqual(["true trigger", ...Array(5).fill("false escape")]);
  });

  /** What the browser does for the back gesture of Android. */
  const cancel = (cancelable: boolean) => {
    const it = container.querySelector("dialog")!;
    const goesOn = it.dispatchEvent(new Event("cancel", { cancelable }));
    if (goesOn) it.close();
  };

  test.each([
    ["can be stopped", true],
    ["cannot be stopped", false],
  ])("the back gesture that %s is an Escape, told once", async (_name, cancelable) => {
    const asked: string[] = [];
    render(<Slow delay={0} onAsk={(it) => asked.push(it)} />);
    await button("Open").click();
    await expect.poll(shown).toEqual(["Slow"]);
    cancel(cancelable);
    await settle();
    expect(shown()).toEqual([]);
    expect(asked).toEqual(["true trigger", "false escape"]);
    await expect.element(button("Open")).toHaveFocus();
  });

  test("the back gesture closes only what is on top", async () => {
    render(
      <Slow delay={0}>
        <Menu>
          <MenuTrigger>More</MenuTrigger>
          <MenuContent>
            <MenuItem onSelect={() => {}}>Item</MenuItem>
          </MenuContent>
        </Menu>
      </Slow>,
    );
    await button("Open").click();
    await button("More").click();
    await expect.element(page.getByRole("menu")).toBeVisible();
    cancel(true);
    await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
    expect(shown()).toEqual(["Slow"]);
  });

  test("shows again when only the browser has closed it", async () => {
    const asked: string[] = [];
    render(<Slow delay={0} refuses onAsk={(it) => asked.push(it)} />);
    await button("Open").click();
    await expect.poll(shown).toEqual(["Slow"]);
    container.querySelector("dialog")!.close();
    await settle();
    expect(shown()).toEqual(["Slow"]);
    await expect.element(button("Inside")).toHaveFocus();
    expect(asked).toEqual(["true trigger", "false content-hidden"]);
    await userEvent.keyboard("{Escape}");
    expect(asked).toHaveLength(3);
  });

  test("a form that closes its dialog is told, and the page scrolls again", async () => {
    const asked: string[] = [];
    render(
      <Dialog onOpenChange={(open, { reason }) => asked.push(`${open} ${reason}`)}>
        <DialogTrigger>Open</DialogTrigger>
        <DialogContent aria-label="Form">
          <form method="dialog">
            <button>Send</button>
          </form>
        </DialogContent>
      </Dialog>,
    );
    await button("Open").click();
    await button("Send").click();
    await expect.poll(() => asked).toEqual(["true trigger", "false content-hidden"]);
    await expect.element(button("Open")).toHaveFocus();
    expect(getComputedStyle(document.body).overflowY).toBe("visible");
  });
});

describe("parts that come, go and change", () => {
  const Shape = ({ value }: { value: { open?: boolean; version?: number; tag?: boolean } }) => (
    <Dialog open={value.open ?? true}>
      <DialogTrigger
        render={
          value.tag ? (
            <Button key="b">Open</Button>
          ) : (
            <button key="a" type="button">
              Open
            </button>
          )
        }
      />
      <DialogContent key={value.version} aria-label="Shape">
        <input aria-label="One" />
        <input aria-label="Two" />
      </DialogContent>
    </Dialog>
  );

  test("another key, another tag for the trigger: it stays open, with focus inside", async () => {
    const problems = watchProblems();
    render(<Shape value={{}} />);
    await expect.poll(shown).toEqual(["Shape"]);
    render(<Shape value={{ version: 2 }} />);
    await settle();
    expect(shown()).toEqual(["Shape"]);
    expect(focused()).toBe("One");
    await userEvent.keyboard(TAB);
    expect(focused()).toBe("Two");
    render(<Shape value={{ version: 2, tag: true }} />);
    await settle();
    expect(shown()).toEqual(["Shape"]);
    expect(focused()).toBe("Two");
    render(<Shape value={{ version: 2, tag: true, open: false }} />);
    await expect.poll(shown).toEqual([]);
    // Nothing had focus before it opened.
    await expect.element(button("Open")).toHaveFocus();
    expect(getComputedStyle(document.body).overflowY).toBe("visible");
    expect(problems).toEqual([]);
  });

  test("a trigger that is drawn late opens it", async () => {
    const Late = (props: object) => {
      const [isThere, come] = useState(false);
      if (!isThere) setTimeout(() => come(true), 80);
      return isThere ? <button {...props}>Late</button> : null;
    };
    render(
      <Dialog>
        <DialogTrigger render={(<Late />) as ReactElement} />
        <DialogContent aria-label="Shape">Text</DialogContent>
      </Dialog>,
    );
    await button("Late").click();
    await expect.poll(shown).toEqual(["Shape"]);
    await userEvent.keyboard("{Escape}");
    await expect.element(button("Late")).toHaveFocus();
  });

  test("moved with its row while it is open, it goes on where it was", async () => {
    render(
      <Held initial={["a", "b", "c"]}>
        {(order) =>
          order.map((name) => (
            <div key={name}>
              <Dialog>
                <DialogTrigger>{`Open ${name}`}</DialogTrigger>
                <DialogContent aria-label={`Dialog ${name}`}>
                  <input aria-label="One" />
                  <input aria-label="Two" />
                </DialogContent>
              </Dialog>
            </div>
          ))
        }
      </Held>,
    );
    for (const [name, order] of [
      ["a", ["b", "c", "a"]],
      ["c", ["c", "b", "a"]],
    ] as const) {
      await button(`Open ${name}`).click();
      await userEvent.keyboard(TAB);
      await expect.poll(focused).toBe("Two");
      set(order);
      await settle(100);
      expect(shown()).toEqual([`Dialog ${name}`]);
      expect(focused()).toBe("Two");
      await userEvent.keyboard("{Escape}");
      expect(shown()).toEqual([]);
      await expect.element(button(`Open ${name}`)).toHaveFocus();
    }
  });

  test.each([
    ["with its trigger", true],
    ["without one", false],
  ])("hidden by an <Activity> and back, %s: it is still open", async (_name, hasTrigger) => {
    const changed = vi.fn();
    render(
      <Held<"visible" | "hidden"> initial="visible">
        {(mode) => (
          <>
            <button>Behind</button>
            <Activity mode={mode}>
              <Dialog defaultOpen onOpenChange={changed}>
                {hasTrigger && <DialogTrigger>Open</DialogTrigger>}
                <DialogContent aria-label="Step">
                  <input aria-label="One" />
                  <input aria-label="Two" />
                </DialogContent>
              </Dialog>
            </Activity>
          </>
        )}
      </Held>,
    );
    await expect.poll(shown).toEqual(["Step"]);
    await userEvent.keyboard(TAB);
    await expect.poll(focused).toBe("Two");
    set("hidden");
    await expect.poll(shown).toEqual([]);
    expect(getComputedStyle(document.body).overflowY).toBe("visible");
    await button("Behind").click();
    set("visible");
    await expect.poll(shown).toEqual(["Step"]);
    expect(changed).not.toHaveBeenCalled();
    await userEvent.keyboard("{Escape}");
    await expect.poll(shown).toEqual([]);
    expect(changed).toHaveBeenCalledTimes(1);
  });

  test("gone with its page: the next page scrolls, and focus is not thrown around", async () => {
    render(
      <Held initial={true}>
        {(isFirst) => (
          <>
            <nav>
              <a href="#home">Home</a>
            </nav>
            {isFirst ? (
              <main key="first">
                <Dialog>
                  <DialogTrigger>Open</DialogTrigger>
                  <DialogContent aria-label="Leaving">Text</DialogContent>
                </Dialog>
              </main>
            ) : (
              <main key="second">
                <button>Other page</button>
              </main>
            )}
          </>
        )}
      </Held>,
    );
    await button("Open").click();
    await expect.poll(shown).toEqual(["Leaving"]);
    set(false);
    await expect.element(button("Other page")).toBeVisible();
    await settle();
    expect(getComputedStyle(document.body).overflowY).toBe("visible");
    expect(focused()).not.toBe("Home");
  });
});

describe("a button that is busy", () => {
  const Busy = ({ open }: { open: boolean }) => (
    <Dialog open={open}>
      <DialogContent aria-label="Saving">
        <Button pending>Save</Button>
      </DialogContent>
    </Dialog>
  );
  const regions = () =>
    [...document.querySelectorAll("[data-tide-announcer]")].map((it) => [
      it.parentElement?.localName,
      it.textContent,
    ]);

  test("from the start: it is said in the dialog, once that is open", async () => {
    render(<Busy open={false} />);
    await settle(200);
    // Nobody can see it, so there is nothing to say.
    expect(regions()).toEqual([]);
    render(<Busy open />);
    await expect.poll(regions).toEqual([["dialog", "In progress"]]);
  });

  test("in a dialog that starts open", async () => {
    render(<Busy open />);
    await expect.poll(regions).toEqual([["dialog", "In progress"]]);
  });
});

test("Safari passes over buttons with Tab, and still stays inside", async () => {
  render(
    <Dialog defaultOpen>
      <DialogContent aria-label="Form">
        <input aria-label="One" />
        <button>Save</button>
      </DialogContent>
    </Dialog>,
  );
  await expect.poll(focused).toBe("One");
  // What is left of it when the key does not stop at the button.
  const field = document.activeElement as HTMLElement;
  field.addEventListener("keydown", () => setTimeout(() => field.blur()), { once: true });
  field.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true }),
  );
  await expect.poll(focused).toBe("One");
});
