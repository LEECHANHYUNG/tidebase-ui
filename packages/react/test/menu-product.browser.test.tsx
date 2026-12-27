import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSub,
  MenuSubTrigger,
  MenuTrigger,
} from "@tidebase-ui/react/experimental";
import {
  type ComponentProps,
  type ReactElement,
  type ReactNode,
  Suspense,
  startTransition,
  use,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { render, watchProblems } from "./render.tsx";

/** What a product does around a menu, and what it hears from it. */

const trigger = (name = "Edit") => page.getByRole("button", { name, exact: true });
const menu = (name = "Edit") => page.getByRole("menu", { name });
const item = (name: string) => page.getByRole("menuitem", { name });
const checkbox = (name: string) => page.getByRole("menuitemcheckbox", { name });
const radio = (name: string) => page.getByRole("menuitemradio", { name });
const settle = (ms = 50) => new Promise((done) => setTimeout(done, ms));
const focus = (locator: { element(): Element }) => (locator.element() as HTMLElement).focus();
const nothing = () => {};

async function show(ui: ReactElement, name = "Edit") {
  render(<main>{ui}</main>);
  await expect.element(trigger(name)).toBeVisible();
}

/** Notes the text of everything that gets focus from now on. */
function watchFocus(): string[] {
  const seen: string[] = [];
  const listening = new AbortController();
  document.addEventListener(
    "focusin",
    ({ target }) => void seen.push((target as Element).textContent ?? ""),
    { capture: true, signal: listening.signal },
  );
  stops.push(() => listening.abort());
  return seen;
}
const stops: (() => void)[] = [];
afterEach(() => {
  for (const stop of stops.splice(0)) stop();
});

describe("onOpenChange, when choosing changes a state around the menu", () => {
  const heard = vi.fn();
  const heardInside = vi.fn();
  const reasons = (from: typeof heard) =>
    from.mock.calls.map(([open, { reason }]) => `${open} ${reason}`);
  afterEach(() => {
    heard.mockClear();
    heardInside.mockClear();
  });

  function Around() {
    const [last, setLast] = useState("nothing");
    const [isOn, setOn] = useState(false);
    return (
      <>
        <Menu onOpenChange={heard}>
          <MenuTrigger>Edit</MenuTrigger>
          <MenuContent>
            <MenuItem onSelect={() => setLast("copied")}>Copy</MenuItem>
            <MenuCheckboxItem checked={isOn} onCheckedChange={setOn}>
              Weekend
            </MenuCheckboxItem>
            <MenuSub onOpenChange={heardInside}>
              <MenuSubTrigger>Move</MenuSubTrigger>
              <MenuContent>
                <MenuItem onSelect={() => setLast("moved")}>Up</MenuItem>
              </MenuContent>
            </MenuSub>
          </MenuContent>
        </Menu>
        <output>{`${last} ${isOn}`}</output>
      </>
    );
  }
  const status = page.getByRole("status");

  test("a press on an item", async () => {
    await show(<Around />);
    await trigger().click();
    await item("Copy").click();
    await expect.element(status).toHaveTextContent("copied false");
    await settle();
    expect(reasons(heard)).toEqual(["true trigger", "false select"]);
  });

  test("Enter on an item that is on or off", async () => {
    await show(<Around />);
    focus(trigger());
    await userEvent.keyboard("{Enter}{ArrowDown}{Enter}");
    await expect.element(status).toHaveTextContent("nothing true");
    await settle();
    expect(reasons(heard)).toEqual(["true trigger", "false select"]);
  });

  test("an item of a submenu", async () => {
    await show(<Around />);
    focus(trigger());
    await userEvent.keyboard("{ArrowUp}{ArrowRight}{Enter}");
    await expect.element(status).toHaveTextContent("moved false");
    await settle();
    expect(reasons(heardInside)).toEqual(["true arrow-key", "false select"]);
    expect(reasons(heard)).toEqual(["true arrow-key", "false select"]);
  });
});

test("a submenu hears that the product has closed the menu around it", async () => {
  const heard = vi.fn();
  const ui = (open: boolean) => (
    <Menu open={open}>
      <MenuTrigger>Edit</MenuTrigger>
      <MenuContent>
        <MenuSub onOpenChange={heard}>
          <MenuSubTrigger>Move</MenuSubTrigger>
          <MenuContent>
            <MenuItem onSelect={nothing}>Up</MenuItem>
          </MenuContent>
        </MenuSub>
      </MenuContent>
    </Menu>
  );
  await show(ui(true));
  await expect.element(item("Move")).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(item("Up")).toHaveFocus();
  render(<main>{ui(false)}</main>);
  await expect.element(trigger()).toHaveFocus();
  expect(heard.mock.calls.map(([, { reason }]) => reason)).toEqual(["arrow-key", "program"]);
});

describe("a value that the product takes later", () => {
  test("going back to the first one at once counts as well", async () => {
    const heard = vi.fn();
    function Late() {
      const [value, setValue] = useState("new");
      return (
        <Menu>
          <MenuTrigger>Edit</MenuTrigger>
          <MenuContent>
            <MenuRadioGroup
              label="Order"
              value={value}
              onValueChange={(next) => {
                heard(next);
                setTimeout(() => setValue(next), 200);
              }}
            >
              <MenuRadioItem value="new">Newest</MenuRadioItem>
              <MenuRadioItem value="big">Largest</MenuRadioItem>
            </MenuRadioGroup>
          </MenuContent>
        </Menu>
      );
    }
    await show(<Late />);
    await trigger().click();
    await radio("Largest").click();
    await radio("Newest").click();
    expect(heard.mock.calls).toEqual([["big"], ["new"]]);
    await settle(400);
    await expect.element(radio("Newest")).toHaveAttribute("aria-checked", "true");
    // It is the one that is there now, so nothing changes.
    await radio("Newest").click();
    expect(heard).toHaveBeenCalledTimes(2);
  });

  test("one that the product has changed by itself is the one that is chosen", async () => {
    const heard = vi.fn();
    const ui = (value: string) => (
      <Menu defaultOpen>
        <MenuTrigger>Edit</MenuTrigger>
        <MenuContent>
          <MenuRadioGroup label="Order" value={value} onValueChange={heard}>
            <MenuRadioItem value="new">Newest</MenuRadioItem>
            <MenuRadioItem value="big">Largest</MenuRadioItem>
          </MenuRadioGroup>
        </MenuContent>
      </Menu>
    );
    await show(ui("new"));
    render(<main>{ui("big")}</main>);
    await expect.element(radio("Largest")).toHaveAttribute("aria-checked", "true");
    await radio("Largest").click();
    expect(heard).not.toHaveBeenCalled();
  });
});

describe("focus, when the product keeps `open`", () => {
  function Kept({ delay, children }: { delay?: number; children?: ReactNode }) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Menu
          open={open}
          onOpenChange={(next) => {
            if (delay && !next) setTimeout(() => setOpen(next), delay);
            else setOpen(next);
          }}
        >
          <MenuTrigger>Edit</MenuTrigger>
          <MenuContent>
            <MenuItem onSelect={nothing}>Copy</MenuItem>
          </MenuContent>
        </Menu>
        {children}
      </>
    );
  }

  test.each([0, 150])("goes to the trigger once, with an answer after %i ms", async (delay) => {
    await show(<Kept delay={delay} />);
    for (let times = 0; times < 5; times++) {
      await trigger().click();
      await expect.element(item("Copy")).toHaveFocus();
      const seen = watchFocus();
      await item("Copy").click();
      await expect.element(menu()).not.toBeInTheDocument();
      await settle();
      expect(seen).toEqual(["Edit"]);
      await expect.element(trigger()).toHaveFocus();
    }
  });

  test("a dialog in front of the menu, opened by onOpenChange, gives it back", async () => {
    function Dialog({ open, onClose }: { open: boolean; onClose: () => void }) {
      const dialog = useRef<HTMLDialogElement>(null);
      useLayoutEffect(() => {
        if (open) dialog.current?.showModal();
      }, [open]);
      return (
        <dialog ref={dialog} onClose={onClose}>
          <form method="dialog">
            <button>Done</button>
          </form>
        </dialog>
      );
    }
    function WithDialog() {
      const [open, setOpen] = useState(false);
      const [isAsking, setAsking] = useState(false);
      return (
        <>
          <Dialog open={isAsking} onClose={() => setAsking(false)} />
          <Menu
            open={open}
            onOpenChange={(next, { reason }) => {
              setOpen(next);
              if (reason === "select") setAsking(true);
            }}
          >
            <MenuTrigger>Edit</MenuTrigger>
            <MenuContent>
              <MenuItem onSelect={nothing}>Name</MenuItem>
            </MenuContent>
          </Menu>
        </>
      );
    }
    await show(<WithDialog />);
    await trigger().click();
    await item("Name").click();
    await expect.element(trigger("Done")).toHaveFocus();
    await settle();
    await trigger("Done").click();
    await expect.element(trigger()).toHaveFocus();
  });

  test("comes back when the product closes it, also after focus had once left it", async () => {
    let set: (open: boolean) => void = nothing;
    function Told() {
      const [open, setOpen] = useState(false);
      set = setOpen;
      return (
        <>
          <Menu open={open} onOpenChange={setOpen}>
            <MenuTrigger>Edit</MenuTrigger>
            <MenuContent>
              <MenuItem onSelect={nothing}>Copy</MenuItem>
            </MenuContent>
          </Menu>
          <button>Next</button>
        </>
      );
    }
    await show(<Told />);
    await trigger().click();
    await expect.element(item("Copy")).toHaveFocus();
    focus(trigger("Next"));
    await expect.element(menu()).not.toBeInTheDocument();
    await expect.element(trigger("Next")).toHaveFocus();
    await trigger().click();
    await expect.element(item("Copy")).toHaveFocus();
    set(false);
    await expect.element(menu()).not.toBeInTheDocument();
    await expect.element(trigger()).toHaveFocus();
  });

  test("a menu that did not close when focus left it still gives it back later", async () => {
    let set: (open: boolean) => void = nothing;
    function Staying() {
      const [open, setOpen] = useState(true);
      set = setOpen;
      return (
        <>
          <Menu open={open}>
            <MenuTrigger>Edit</MenuTrigger>
            <MenuContent>
              <MenuItem onSelect={nothing}>Copy</MenuItem>
            </MenuContent>
          </Menu>
          <button>Next</button>
        </>
      );
    }
    await show(<Staying />);
    await expect.element(item("Copy")).toHaveFocus();
    focus(trigger("Next"));
    await settle();
    focus(item("Copy"));
    set(false);
    await expect.element(menu()).not.toBeInTheDocument();
    await expect.element(trigger()).toHaveFocus();
  });
});

test("one state for the menus of several rows moves from any row to any other", async () => {
  function Rows() {
    const [row, setRow] = useState("");
    return (
      <>
        {["One", "Two", "Three"].map((name) => (
          <Menu
            key={name}
            open={row === name}
            onOpenChange={(open) => startTransition(() => setRow(open ? name : ""))}
          >
            <MenuTrigger>{name}</MenuTrigger>
            <MenuContent style={{ marginInlineStart: 150 }}>
              <MenuItem onSelect={nothing}>{`Copy ${name}`}</MenuItem>
            </MenuContent>
          </Menu>
        ))}
      </>
    );
  }
  await show(<Rows />, "One");
  for (const name of ["Three", "One", "Two", "Three", "Two", "One"]) {
    await trigger(name).click();
    await expect.element(item(`Copy ${name}`)).toHaveFocus();
    await settle();
    expect(page.getByRole("menu").elements()).toHaveLength(1);
    await expect.element(menu(name)).toBeVisible();
  }
});

describe("an item that goes away while it has focus", () => {
  function Shrinking({ names }: { names: string[] }) {
    const [left, setLeft] = useState(names);
    return (
      <Menu>
        <MenuTrigger>Edit</MenuTrigger>
        <MenuContent>
          {left.map((name) => (
            <MenuItem
              key={name}
              closeOnSelect={false}
              onSelect={() => setLeft(left.filter((it) => it !== name))}
            >
              {name}
            </MenuItem>
          ))}
        </MenuContent>
      </Menu>
    );
  }

  test("focus goes to the next one, at the end to the last one, and at last to the menu", async () => {
    await show(<Shrinking names={["A", "B", "C", "D"]} />);
    focus(trigger());
    await userEvent.keyboard("{Enter}{ArrowDown}{Enter}");
    await expect.element(item("B")).not.toBeInTheDocument();
    await expect.element(item("C")).toHaveFocus();
    await userEvent.keyboard("{End}{Enter}");
    await expect.element(item("D")).not.toBeInTheDocument();
    await expect.element(item("C")).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect.element(item("A")).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect.element(menu()).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect.element(trigger()).toHaveFocus();
  });

  test("the same for the item of a submenu", async () => {
    const ui = (hasSub: boolean) => (
      <Menu>
        <MenuTrigger>Edit</MenuTrigger>
        <MenuContent>
          <MenuItem onSelect={nothing}>Copy</MenuItem>
          {hasSub && (
            <MenuSub>
              <MenuSubTrigger>Move</MenuSubTrigger>
              <MenuContent>
                <MenuItem onSelect={nothing}>Up</MenuItem>
              </MenuContent>
            </MenuSub>
          )}
          <MenuItem onSelect={nothing}>Share</MenuItem>
        </MenuContent>
      </Menu>
    );
    await show(ui(true));
    focus(trigger());
    await userEvent.keyboard("{Enter}{ArrowDown}");
    await expect.element(item("Move")).toHaveFocus();
    render(<main>{ui(false)}</main>);
    await expect.element(item("Share")).toHaveFocus();
  });

  test("focus that is elsewhere stays there", async () => {
    const ui = (names: string[]) => (
      <>
        <input aria-label="Note" />
        <Menu open>
          <MenuTrigger>Edit</MenuTrigger>
          <MenuContent>
            {names.map((name) => (
              <MenuItem key={name} onSelect={nothing}>
                {name}
              </MenuItem>
            ))}
          </MenuContent>
        </Menu>
      </>
    );
    await show(ui(["A", "B"]));
    await expect.element(item("A")).toHaveFocus();
    focus(page.getByRole("textbox"));
    render(<main>{ui(["B"])}</main>);
    await expect.element(item("A")).not.toBeInTheDocument();
    await settle();
    await expect.element(page.getByRole("textbox")).toHaveFocus();
  });
});

describe("render, with a component that draws nothing at first", () => {
  function AfterEffect(props: ComponentProps<"button">) {
    const [isThere, setThere] = useState(false);
    useEffect(() => setThere(true), []);
    return isThere ? <button {...props} /> : null;
  }

  function Waiting({ wait, ...props }: ComponentProps<"button"> & { wait: Promise<void> }) {
    use(wait);
    return <button {...props} />;
  }
  const OwnSuspense = ({ ms = 30, ...props }: ComponentProps<"button"> & { ms?: number }) => {
    const [wait] = useState(() => settle(ms) as Promise<void>);
    return (
      <Suspense>
        <Waiting {...props} wait={wait} />
      </Suspense>
    );
  };

  test.each([
    ["an effect", <AfterEffect key="it" />],
    ["a <Suspense> of its own", <OwnSuspense key="it" />],
  ])("the trigger opens the menu: %s", async (_name, element) => {
    const problems = watchProblems();
    await show(
      <Menu>
        <MenuTrigger render={element}>Edit</MenuTrigger>
        <MenuContent>
          <MenuItem onSelect={nothing}>Copy</MenuItem>
        </MenuContent>
      </Menu>,
    );
    await trigger().click();
    await expect.element(item("Copy")).toHaveFocus();
    expect(problems).toEqual([]);
  });

  test("the arrow keys reach a link, and pressing it closes the menu", async () => {
    function LateLink(props: ComponentProps<"a">) {
      const [isThere, setThere] = useState(false);
      useEffect(() => setThere(true), []);
      return isThere ? <a {...props} href="#late" /> : null;
    }
    const stay = (event: Event) => event.preventDefault();
    window.addEventListener("click", stay);
    stops.push(() => window.removeEventListener("click", stay));
    await show(
      <Menu defaultOpen>
        <MenuTrigger>Edit</MenuTrigger>
        <MenuContent>
          <MenuItem onSelect={nothing}>Copy</MenuItem>
          <MenuItem render={<LateLink />}>Help</MenuItem>
        </MenuContent>
      </Menu>,
    );
    await expect.element(item("Copy")).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(item("Help")).toHaveFocus();
    await item("Help").click();
    await expect.element(menu()).not.toBeInTheDocument();
  });

  test("one that passes nothing on is told so, in the end", async () => {
    const problems = watchProblems();
    const Plain = ({ children }: ComponentProps<"button">) => <button>{children}</button>;
    await show(
      <Menu>
        <MenuTrigger render={<Plain />}>Edit</MenuTrigger>
        <MenuContent>
          <MenuItem onSelect={nothing}>Copy</MenuItem>
        </MenuContent>
      </Menu>,
    );
    await expect
      .poll(() => String(problems), { timeout: 3000 })
      .toContain("does not pass on its props and `ref`");
  });
});

describe("the mouse, with several submenus below one another", () => {
  afterEach(() => commands.releaseMouse());

  test.each([150, 500, 900])("%i ms to an item far down in the first one", async (duration) => {
    const onSelect = vi.fn();
    const sub = (name: string) => (
      <MenuSub>
        <MenuSubTrigger>{name}</MenuSubTrigger>
        <MenuContent style={{ width: 150, minWidth: 0 }}>
          {[1, 2, 3, 4, 5].map((it) => (
            <MenuItem
              key={it}
              onSelect={() => onSelect(`${name} ${it}`)}
            >{`${name} ${it}`}</MenuItem>
          ))}
        </MenuContent>
      </MenuSub>
    );
    await show(
      <Menu>
        <MenuTrigger>Edit</MenuTrigger>
        <MenuContent style={{ width: 150, minWidth: 0 }}>
          {sub("Move")}
          {sub("Copy")}
          {sub("Send")}
          {sub("Tag")}
          {sub("Hide")}
        </MenuContent>
      </Menu>,
    );
    await trigger().click();
    const middle = (name: string): [number, number] => {
      const { left, top, width, height } = item(name).element().getBoundingClientRect();
      return [left + width / 2, top + height / 2];
    };
    const [x, y] = middle("Move");
    await commands.glideMouse([x - 20, y], [x, y], 60);
    await expect.element(item("Move 5")).toBeVisible();
    await commands.glideMouse([x, y], middle("Move 5"), duration);
    await expect.element(item("Move 5")).toHaveFocus();
    await settle(400);
    await expect.element(item("Move 5")).toBeVisible();
    await item("Move 5").click();
    expect(onSelect.mock.calls).toEqual([["Move 5"]]);
  });

  test("resting on the next one opens that one", async () => {
    const sub = (name: string) => (
      <MenuSub>
        <MenuSubTrigger>{name}</MenuSubTrigger>
        <MenuContent style={{ width: 150, minWidth: 0 }}>
          <MenuItem onSelect={nothing}>{`${name} 1`}</MenuItem>
          <MenuItem onSelect={nothing}>{`${name} 2`}</MenuItem>
          <MenuItem onSelect={nothing}>{`${name} 3`}</MenuItem>
        </MenuContent>
      </MenuSub>
    );
    await show(
      <Menu>
        <MenuTrigger>Edit</MenuTrigger>
        <MenuContent style={{ width: 150, minWidth: 0 }}>
          {sub("Move")}
          {sub("Copy")}
        </MenuContent>
      </Menu>,
    );
    await trigger().click();
    await item("Move").hover();
    await expect.element(item("Move 1")).toBeVisible();
    await item("Copy").hover();
    await expect.element(item("Copy 1")).toBeVisible();
    await expect.element(item("Move 1")).not.toBeInTheDocument();
  });
});

describe("a disabled submenu", () => {
  test("does not open for the mouse, and can be styled", async () => {
    const heard = vi.fn();
    const ui = (disabled: boolean) => (
      <Menu defaultOpen>
        <MenuTrigger>Edit</MenuTrigger>
        <MenuContent>
          <MenuItem onSelect={nothing}>Copy</MenuItem>
          <MenuSub onOpenChange={heard}>
            <MenuSubTrigger disabled={disabled}>Move</MenuSubTrigger>
            <MenuContent>
              <MenuItem onSelect={nothing}>Up</MenuItem>
            </MenuContent>
          </MenuSub>
        </MenuContent>
      </Menu>
    );
    await show(ui(true));
    await expect.element(item("Move")).toHaveAttribute("data-disabled", "");
    await item("Copy").hover();
    await item("Move").hover();
    await settle(400);
    await expect.element(item("Move")).toHaveFocus();
    expect(heard).not.toHaveBeenCalled();
    await item("Copy").hover();
    render(<main>{ui(false)}</main>);
    await expect.element(item("Move")).not.toHaveAttribute("data-disabled");
    await item("Move").hover();
    await expect.element(item("Up")).toBeVisible();
    await commands.releaseMouse();
  });
});

describe("typing in a real menu", () => {
  const onSelect = vi.fn();
  afterEach(() => onSelect.mockClear());
  const ui = (
    <Menu defaultOpen>
      <MenuTrigger>Edit</MenuTrigger>
      <MenuContent>
        <MenuItem onSelect={() => onSelect("Copy")}>Copy</MenuItem>
        <MenuItem onSelect={() => onSelect("Save as")}>Save as</MenuItem>
        <MenuItem onSelect={() => onSelect("Save all")}>Save all</MenuItem>
        <MenuItem searchText="transport" onSelect={() => onSelect("Bus")}>
          Bus
        </MenuItem>
      </MenuContent>
    </Menu>
  );

  test("Space goes on with a longer name, and presses once the search is over", async () => {
    await show(ui);
    await expect.element(item("Copy")).toHaveFocus();
    await userEvent.keyboard("save al");
    await expect.element(item("Save all")).toHaveFocus();
    await expect.element(menu()).toBeVisible();
    expect(onSelect).not.toHaveBeenCalled();
    await settle(1050);
    await userEvent.keyboard(" ");
    expect(onSelect.mock.calls).toEqual([["Save all"]]);
  });

  test("Space does not open a submenu in the middle of a search", async () => {
    await show(
      <Menu defaultOpen>
        <MenuTrigger>Edit</MenuTrigger>
        <MenuContent>
          <MenuItem onSelect={nothing}>Copy</MenuItem>
          <MenuSub>
            <MenuSubTrigger>Send to</MenuSubTrigger>
            <MenuContent>
              <MenuItem onSelect={nothing}>Mail</MenuItem>
            </MenuContent>
          </MenuSub>
          <MenuItem onSelect={nothing}>Send all</MenuItem>
        </MenuContent>
      </Menu>,
    );
    await expect.element(item("Copy")).toHaveFocus();
    await userEvent.keyboard("send ");
    await expect.element(item("Send to")).toHaveFocus();
    await expect.element(menu("Send to")).not.toBeInTheDocument();
    await userEvent.keyboard("a");
    await expect.element(item("Send all")).toHaveFocus();
  });

  test("searchText takes the place of what the item says", async () => {
    await show(ui);
    await expect.element(item("Copy")).toHaveFocus();
    await userEvent.keyboard("b");
    await settle();
    await expect.element(item("Copy")).toHaveFocus();
    await settle(1050);
    await userEvent.keyboard("tr");
    await expect.element(item("Bus")).toHaveFocus();
  });
});

test("the product can turn off what the user has turned on, and choose none", async () => {
  function Kept() {
    const [isOn, setOn] = useState(false);
    const [order, setOrder] = useState("new");
    return (
      <Menu>
        <MenuTrigger>Edit</MenuTrigger>
        <MenuContent>
          <MenuCheckboxItem checked={isOn} onCheckedChange={setOn}>
            Weekend
          </MenuCheckboxItem>
          <MenuRadioGroup label="Order" value={order} onValueChange={setOrder}>
            <MenuRadioItem value="new">Newest</MenuRadioItem>
            <MenuRadioItem value="old">Oldest</MenuRadioItem>
          </MenuRadioGroup>
          <MenuItem
            closeOnSelect={false}
            onSelect={() => {
              setOn(false);
              setOrder("");
            }}
          >
            Reset
          </MenuItem>
        </MenuContent>
      </Menu>
    );
  }
  await show(<Kept />);
  await trigger().click();
  await checkbox("Weekend").click();
  await radio("Oldest").click();
  await expect.element(checkbox("Weekend")).toHaveAttribute("aria-checked", "true");
  await expect.element(radio("Oldest")).toHaveAttribute("aria-checked", "true");
  await item("Reset").click();
  await expect.element(checkbox("Weekend")).toHaveAttribute("aria-checked", "false");
  for (const name of ["Newest", "Oldest"]) {
    await expect.element(radio(name)).toHaveAttribute("aria-checked", "false");
  }
  await checkbox("Weekend").click();
  await expect.element(checkbox("Weekend")).toHaveAttribute("aria-checked", "true");
  await checkbox("Weekend").click();
  await expect.element(checkbox("Weekend")).toHaveAttribute("aria-checked", "false");
});

test("aria-labelledby names the menu, instead of its trigger", async () => {
  await show(
    <>
      <h2 id="heading">Coffee</h2>
      <Menu defaultOpen>
        <MenuTrigger>Edit</MenuTrigger>
        <MenuContent aria-labelledby="heading">
          <MenuItem onSelect={nothing}>Copy</MenuItem>
        </MenuContent>
      </Menu>
    </>,
  );
  await expect.element(menu("Coffee")).toBeVisible();
  await expect.element(menu("Edit")).not.toBeInTheDocument();
});

test("wrap can change while the menu is open", async () => {
  const ui = (wrap: boolean) => (
    <Menu defaultOpen wrap={wrap}>
      <MenuTrigger>Edit</MenuTrigger>
      <MenuContent>
        <MenuItem onSelect={nothing}>Copy</MenuItem>
        <MenuItem onSelect={nothing}>Share</MenuItem>
      </MenuContent>
    </Menu>
  );
  await show(ui(true));
  await expect.element(item("Copy")).toHaveFocus();
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(item("Share")).toHaveFocus();
  render(<main>{ui(false)}</main>);
  await settle();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(item("Share")).toHaveFocus();
  render(<main>{ui(true)}</main>);
  await settle();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(item("Copy")).toHaveFocus();
});
