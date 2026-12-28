import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTrigger,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from "@tidebase-ui/react/experimental";
import { Activity, type ReactNode, useState } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { TAB } from "./keys.ts";
import { container, render } from "./render.tsx";
import "@tidebase-ui/react/styles.css";

/** What the page around a dialog does while it is open, and right after. */

const button = (name: string) => page.getByRole("button", { name, exact: true });
const settle = (ms = 100) => new Promise((done) => setTimeout(done, ms));
const focused = () => {
  const it = document.activeElement;
  return it === document.body ? "nothing" : (it?.getAttribute("aria-label") ?? it?.textContent);
};
const shown = () =>
  [...container.querySelectorAll("dialog")]
    .filter((it) => it.matches(":modal"))
    .map((it) => it.getAttribute("aria-label"));
const isLocked = () => getComputedStyle(document.body).overflowY === "hidden";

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

describe("something around it is hidden", () => {
  const told: string[] = [];
  const Tab = ({ isHidden }: { isHidden: boolean }) => (
    <>
      <button>Behind</button>
      <section style={{ display: isHidden ? "none" : "contents" }}>
        <Dialog onOpenChange={(open, { reason }) => told.push(`${open} ${reason}`)}>
          <DialogTrigger>Open</DialogTrigger>
          <DialogContent aria-label="Inside">Text</DialogContent>
        </Dialog>
      </section>
    </>
  );

  test("it closes, says so once, and the page is free", async () => {
    told.length = 0;
    render(<Held initial={false}>{(isHidden) => <Tab isHidden={isHidden} />}</Held>);
    await button("Open").click();
    await expect.poll(shown).toEqual(["Inside"]);
    set(true);
    await expect.poll(shown).toEqual([]);
    expect(isLocked()).toBe(false);
    await button("Behind").click();
    set(false);
    await settle();
    expect(shown()).toEqual([]);
    expect(told).toEqual(["true trigger", "false content-hidden"]);
  });

  test("if the product keeps it open, it waits, and comes back", async () => {
    render(
      <Held initial={false}>
        {(isHidden) => (
          <>
            <button>Behind</button>
            <section style={{ display: isHidden ? "none" : "block" }}>
              <Dialog open>
                <DialogContent aria-label="Inside">Text</DialogContent>
              </Dialog>
            </section>
          </>
        )}
      </Held>,
    );
    await expect.poll(shown).toEqual(["Inside"]);
    set(true);
    await expect.poll(shown).toEqual([]);
    await button("Behind").click();
    set(false);
    await expect.poll(shown).toEqual(["Inside"]);
  });

  test("a <details> is folded, and one that starts folded", async () => {
    render(
      <details open>
        <summary>More</summary>
        <Dialog>
          <DialogTrigger>Open</DialogTrigger>
          <DialogContent aria-label="Inside">Text</DialogContent>
        </Dialog>
        <Dialog defaultOpen={false}>
          <DialogContent aria-label="Other">Text</DialogContent>
        </Dialog>
      </details>,
    );
    await button("Open").click();
    await expect.poll(shown).toEqual(["Inside"]);
    container.querySelector("details")!.open = false;
    await expect.poll(shown).toEqual([]);
    expect(isLocked()).toBe(false);

    render(
      <details key="folded">
        <summary>More</summary>
        <Dialog defaultOpen>
          <DialogContent aria-label="Waiting">Text</DialogContent>
        </Dialog>
      </details>,
    );
    await settle();
    expect(shown()).toEqual([]);
    expect(isLocked()).toBe(false);
    container.querySelector("details")!.open = true;
    await expect.poll(shown).toEqual(["Waiting"]);
  });

  test.each(["100px", "auto"])("its contents are skipped, in a box %s high", async (height) => {
    render(
      <Held initial={false}>
        {(isHidden) => (
          <>
            <button>Behind</button>
            <section style={{ height, contentVisibility: isHidden ? "hidden" : "visible" }}>
              <Dialog open>
                <DialogContent aria-label="Inside">Text</DialogContent>
              </Dialog>
            </section>
          </>
        )}
      </Held>,
    );
    await expect.poll(shown).toEqual(["Inside"]);
    set(true);
    await expect.poll(shown).toEqual([]);
    expect(isLocked()).toBe(false);
    await button("Behind").click();
    set(false);
    await expect.poll(shown).toEqual(["Inside"]);
  });

  test("what the product closes while an <Activity> hides it does not come back for a moment", async () => {
    render(
      <Held<{ mode: "visible" | "hidden"; open: boolean }>
        initial={{ mode: "visible", open: false }}
      >
        {({ mode, open }) => (
          <>
            <input aria-label="Search" />
            <Activity mode={mode}>
              <button onClick={() => set({ mode: "visible", open: true })}>Ask</button>
              <Dialog open={open}>
                <DialogContent aria-label="Inside">
                  <button>In</button>
                </DialogContent>
              </Dialog>
            </Activity>
          </>
        )}
      </Held>,
    );
    await button("Ask").click();
    await expect.poll(shown).toEqual(["Inside"]);
    set({ mode: "hidden", open: true });
    await expect.poll(shown).toEqual([]);
    await page.getByRole("textbox").click();
    set({ mode: "hidden", open: false });
    await settle();
    const seen: unknown[] = [];
    const note = ({ target }: FocusEvent) => void seen.push(target);
    document.addEventListener("focusin", note);
    set({ mode: "visible", open: false });
    await settle();
    document.removeEventListener("focusin", note);
    expect(seen).toEqual([]);
    expect(focused()).toBe("Search");
  });
});

describe("something else is on top of it", () => {
  test("Escape closes a popover of the browser first", async () => {
    render(
      <Dialog defaultOpen>
        <DialogContent aria-label="Lower">
          <button popoverTarget="hint">Hint</button>
          <div id="hint" popover="auto">
            Text
          </div>
        </DialogContent>
      </Dialog>,
    );
    const isHintOpen = () => container.querySelector("#hint")!.matches(":popover-open");
    await button("Hint").click();
    await expect.poll(isHintOpen).toBe(true);
    await userEvent.keyboard("{Escape}");
    await expect.poll(isHintOpen).toBe(false);
    expect(shown()).toEqual(["Lower"]);
    await userEvent.keyboard("{Escape}");
    await expect.poll(shown).toEqual([]);
  });

  // Opened by presses: browsers close at once what was opened without any.
  test("also one that lies elsewhere in the page", async () => {
    const list = () => container.querySelector<HTMLElement>("#list")!;
    render(
      <>
        <Dialog>
          <DialogTrigger>Open</DialogTrigger>
          <DialogContent aria-label="Lower">
            <button onClick={() => list().showPopover()}>Shops</button>
          </DialogContent>
        </Dialog>
        <div id="list" popover="auto">
          Text
        </div>
      </>,
    );
    await button("Open").click();
    await button("Shops").click();
    await expect.poll(() => list().matches(":popover-open")).toBe(true);
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => list().matches(":popover-open")).toBe(false);
    expect(shown()).toEqual(["Lower"]);
    await userEvent.keyboard("{Escape}");
    await expect.poll(shown).toEqual([]);
  });

  test("one that the dialog was opened in stays when it closes", async () => {
    render(
      <div id="panel" popover="auto">
        <Dialog>
          <DialogTrigger>Open</DialogTrigger>
          <DialogContent aria-label="Upper">Text</DialogContent>
        </Dialog>
      </div>,
    );
    await expect.poll(() => container.querySelector("#panel")).toBeTruthy();
    const panel = container.querySelector<HTMLElement>("#panel")!;
    panel.showPopover();
    await button("Open").click();
    await expect.poll(shown).toEqual(["Upper"]);
    await userEvent.keyboard("{Escape}");
    await expect.poll(shown).toEqual([]);
    expect(panel.matches(":popover-open")).toBe(true);
    await expect.element(button("Open")).toHaveFocus();
  });

  test("a <dialog> of the product keeps Escape and Tab to itself", async () => {
    render(
      <>
        <Dialog defaultOpen>
          <DialogContent aria-label="Lower">
            <button onClick={() => container.querySelector<HTMLDialogElement>("#own")!.showModal()}>
              Next
            </button>
          </DialogContent>
        </Dialog>
        <dialog id="own" aria-label="Own">
          <button>One</button>
          <button>Two</button>
        </dialog>
      </>,
    );
    await button("Next").click();
    await expect.poll(shown).toEqual(["Lower", "Own"]);
    await expect.element(button("One")).toHaveFocus();
    await userEvent.keyboard(TAB);
    await expect.element(button("Two")).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect.poll(shown).toEqual(["Lower"]);
    await expect.element(button("Next")).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect.poll(shown).toEqual([]);
  });

  test("a menu in a <dialog> of the product still takes its own keys", async () => {
    render(
      <dialog id="own" aria-label="Own">
        <Menu>
          <MenuTrigger>More</MenuTrigger>
          <MenuContent>
            <MenuItem onSelect={() => {}}>Edit</MenuItem>
          </MenuContent>
        </Menu>
      </dialog>,
    );
    await expect.poll(() => container.querySelector("#own")).toBeTruthy();
    const own = container.querySelector<HTMLDialogElement>("#own")!;
    own.showModal();
    await button("More").click();
    await expect.element(page.getByRole("menu")).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
    expect(own.open).toBe(true);
    await expect.element(button("More")).toHaveFocus();
  });

  test("Escape in the window for choosing a file leaves it open", async () => {
    render(
      <Dialog defaultOpen>
        <DialogContent aria-label="Lower">
          <input type="file" aria-label="Receipt" />
        </DialogContent>
      </Dialog>,
    );
    await expect.poll(shown).toEqual(["Lower"]);
    const field = container.querySelector("input")!;
    field.dispatchEvent(new Event("cancel", { bubbles: true }));
    await settle();
    expect(shown()).toEqual(["Lower"]);
  });
});

describe("after it has closed", () => {
  interface Shop {
    open: boolean;
    page: 1 | 2;
  }

  test.each([0, 100])("another page comes %i ms later: focus and the page stay", async (delay) => {
    render(
      <Held<Shop> initial={{ open: false, page: 1 }}>
        {(shop) => (
          <>
            {shop.page === 1 ? (
              <div key="1">
                <button onClick={() => set({ open: true, page: 1 })}>Ask</button>
                <Dialog open={shop.open}>
                  <DialogContent aria-label="Question">
                    <button
                      onClick={() => {
                        set({ open: false, page: 1 });
                        setTimeout(() => set({ open: false, page: 2 }), delay);
                      }}
                    >
                      Save
                    </button>
                  </DialogContent>
                </Dialog>
              </div>
            ) : (
              <div key="2" style={{ minHeight: 3000 }}>
                <button>Other</button>
              </div>
            )}
            <div>
              <button>Log out</button>
            </div>
          </>
        )}
      </Held>,
    );
    await button("Ask").click();
    await button("Save").click();
    await expect.element(button("Other")).toBeVisible();
    await settle();
    expect(focused()).toBe("nothing");
    expect(window.scrollY).toBe(0);
  });

  test("its page goes while it is open: nothing on the next page gets focus", async () => {
    render(
      <Held initial={true}>
        {(isFirst) => (
          <>
            {isFirst ? (
              <div key="1">
                <Dialog>
                  <DialogTrigger>Open</DialogTrigger>
                  <DialogContent aria-label="Leaving">Text</DialogContent>
                </Dialog>
              </div>
            ) : (
              <div key="2">
                <button>Other</button>
              </div>
            )}
            <div>
              <button>Log out</button>
            </div>
          </>
        )}
      </Held>,
    );
    await button("Open").click();
    await expect.poll(shown).toEqual(["Leaving"]);
    set(false);
    await expect.element(button("Other")).toBeVisible();
    await settle();
    expect(focused()).toBe("nothing");
  });

  interface List {
    rows: string[];
    open: boolean;
  }

  const Rows = ({ rows, open }: List) => (
    <div style={{ height: 5000 }}>
      {rows.map((name) => (
        <div key={name}>
          <button aria-haspopup="dialog" onClick={() => set({ rows, open: true })}>
            {name}
          </button>
        </div>
      ))}
      <Dialog open={open} onOpenChange={() => set({ rows, open: false })}>
        <DialogContent aria-label="Question">
          <button>Yes</button>
        </DialogContent>
      </Dialog>
    </div>
  );

  test("a row that goes after the user has scrolled on does not bring the page back", async () => {
    render(<Held<List> initial={{ rows: ["a", "b"], open: false }}>{Rows}</Held>);
    await button("a").click();
    await expect.element(button("Yes")).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect.element(button("a")).toHaveFocus();
    window.scrollTo(0, 2000);
    set({ rows: ["b"], open: false });
    await expect.element(button("a")).not.toBeInTheDocument();
    await settle();
    expect(window.scrollY).toBe(2000);
    expect(focused()).toBe("b");
    window.scrollTo(0, 0);
  });

  test("the last row of the page goes: focus is on the list, and not on some button", async () => {
    render(
      <Held initial={{ rows: ["a"], open: false }}>
        {({ rows, open }) => (
          <div>
            <header>
              <a href="#home">Home</a>
            </header>
            <main>
              <ul aria-label="Entries">
                {rows.map((name) => (
                  <li key={name}>
                    <button onClick={() => set({ rows, open: true })}>{name}</button>
                  </li>
                ))}
              </ul>
              <button>Add</button>
            </main>
            <Dialog open={open}>
              <DialogContent aria-label="Question">
                <button onClick={() => set({ rows: [], open: false })}>Yes</button>
              </DialogContent>
            </Dialog>
          </div>
        )}
      </Held>,
    );
    await button("a").click();
    await button("Yes").click();
    await expect.poll(shown).toEqual([]);
    await settle();
    expect(focused()).toBe("Entries");
    await userEvent.keyboard(TAB);
    await expect.element(button("Add")).toHaveFocus();
  });

  test("rows go one after the other: on to the next one that is left", async () => {
    render(<Held<List> initial={{ rows: ["a", "b", "c", "d"], open: false }}>{Rows}</Held>);
    await button("b").click();
    await expect.element(button("Yes")).toHaveFocus();
    set({ rows: ["a", "c", "d"], open: true });
    await settle();
    set({ rows: ["a", "d"], open: true });
    await settle();
    set({ rows: ["a", "d"], open: false });
    await expect.element(button("d")).toHaveFocus();
  });

  test("what opened it is out of use now: its neighbor does not get focus", async () => {
    render(
      <Held initial={{ open: false, busy: false }}>
        {({ open, busy }) => (
          <section aria-label="Draft">
            <button disabled={busy} onClick={() => set({ open: true, busy: false })}>
              Publish
            </button>
            <button>Delete draft</button>
            <Dialog open={open}>
              <DialogContent aria-label="Question">
                <button onClick={() => set({ open: false, busy: true })}>Yes</button>
              </DialogContent>
            </Dialog>
          </section>
        )}
      </Held>,
    );
    await button("Publish").click();
    await button("Yes").click();
    await expect.poll(shown).toEqual([]);
    await settle();
    expect(focused()).toBe("Draft");
  });

  test("in a shadow root: back, and on to the next row", async () => {
    const host = container.appendChild(document.createElement("div"));
    const shadow = host.attachShadow({ mode: "open" });
    const root = createRoot(shadow.appendChild(document.createElement("div")));
    root.render(<Held<List> initial={{ rows: ["a", "b"], open: false }}>{Rows}</Held>);
    const inside = () => shadow.activeElement?.textContent;
    await expect.poll(() => shadow.querySelector("button")).toBeTruthy();
    shadow.querySelector("button")!.focus();
    await userEvent.keyboard("{Enter}");
    await expect.poll(inside).toBe("Yes");
    await userEvent.keyboard("{Escape}");
    await expect.poll(inside).toBe("a");
    await settle();
    set({ rows: ["b"], open: false });
    await expect.poll(inside).toBe("b");
    root.unmount();
  });

  test("opened again, a long one begins at the top", async () => {
    render(
      <Dialog>
        <DialogTrigger>Open</DialogTrigger>
        <DialogContent aria-label="Long">
          <button>First</button>
          <p style={{ height: 3000 }}>Text</p>
          <button>Last</button>
        </DialogContent>
      </Dialog>,
    );
    await button("Open").click();
    const dialog = container.querySelector("dialog")!;
    dialog.scrollTop = 2000;
    await userEvent.keyboard("{Escape}");
    await button("Open").click();
    await expect.element(button("First")).toHaveFocus();
    expect(dialog.scrollTop).toBe(0);
  });

  test("a back gesture that cannot be stopped does not silence the form after it", async () => {
    const told: string[] = [];
    render(
      <Dialog onOpenChange={(open, { reason }) => told.push(`${open} ${reason}`)}>
        <DialogTrigger>Open</DialogTrigger>
        <DialogContent aria-label="Form">
          <form method="dialog">
            <button>Send</button>
          </form>
        </DialogContent>
      </Dialog>,
    );
    await button("Open").click();
    await expect.poll(shown).toEqual(["Form"]);
    const dialog = container.querySelector("dialog")!;
    dialog.dispatchEvent(new Event("cancel", { cancelable: false }));
    dialog.close();
    // Long enough to be no second half of the press before.
    await settle(550);
    await button("Open").click();
    await button("Send").click();
    await expect
      .poll(() => told)
      .toEqual(["true trigger", "false escape", "true trigger", "false content-hidden"]);
    expect(shown()).toEqual([]);
  });
});

describe("a double click", () => {
  test("on the trigger opens it once, and presses nothing that comes in between", async () => {
    const told: string[] = [];
    const pressed = vi.fn();
    render(
      <div style={{ position: "fixed", left: 0, top: 0 }}>
        <Dialog onOpenChange={(open, { reason }) => told.push(`${open} ${reason}`)}>
          <DialogTrigger>Open</DialogTrigger>
          <DialogContent aria-label="Question">
            <button onClick={pressed} style={{ position: "fixed", left: 0, top: 0 }}>
              Yes
            </button>
          </DialogContent>
        </Dialog>
      </div>,
    );
    await button("Open").dblClick();
    await settle();
    expect(told).toEqual(["true trigger"]);
    expect(pressed).not.toHaveBeenCalled();
    // The next one counts, after a pause.
    await settle(550);
    await button("Yes").click();
    expect(pressed).toHaveBeenCalledTimes(1);
  });

  test("on the way out presses nothing that is behind", async () => {
    const behind = vi.fn();
    render(
      <>
        <button onClick={behind} style={{ position: "fixed", inset: 0 }}>
          Behind
        </button>
        <Dialog defaultOpen>
          <DialogContent aria-label="Question">
            <DialogClose render={<button>Cancel</button>} />
          </DialogContent>
        </Dialog>
      </>,
    );
    await button("Cancel").dblClick();
    await settle();
    expect(shown()).toEqual([]);
    expect(behind).not.toHaveBeenCalled();
  });
});

test("the button with focus goes with its step: focus stays in the dialog", async () => {
  render(
    <Held initial={1}>
      {(step) => (
        <Dialog defaultOpen>
          <DialogContent aria-label="Steps">
            {step === 1 ? (
              <button key="1" onClick={() => set(2)}>
                Next
              </button>
            ) : (
              <button key="2">Save</button>
            )}
          </DialogContent>
        </Dialog>
      )}
    </Held>,
  );
  await expect.element(button("Next")).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.poll(focused).toBe("Steps");
  await userEvent.keyboard(TAB);
  await expect.element(button("Save")).toHaveFocus();
});

test("the cross can have another name, and a press works where the page takes none", async () => {
  render(
    <div style={{ pointerEvents: "none" }}>
      <Dialog defaultOpen>
        <DialogContent aria-label="Filters">
          <DialogClose aria-label="Close filters" />
        </DialogContent>
      </Dialog>
    </div>,
  );
  await button("Close filters").click();
  await expect.poll(shown).toEqual([]);
});

test("a page with a scrollbar of its own width does not get wider", async () => {
  const style = document.head.appendChild(document.createElement("style"));
  style.textContent = "::-webkit-scrollbar { width: 20px }";
  render(
    <div style={{ height: 3000 }}>
      <Dialog>
        <DialogTrigger>Open</DialogTrigger>
        <DialogContent aria-label="Inside">Text</DialogContent>
      </Dialog>
    </div>,
  );
  await expect.element(button("Open")).toBeVisible();
  const before = container.getBoundingClientRect().width;
  await button("Open").click();
  await expect.poll(shown).toEqual(["Inside"]);
  expect(container.getBoundingClientRect().width).toBe(before);
  style.remove();
});
