import { Button, Field, TextField } from "@tidebase-ui/react";
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  type DialogProps,
  DialogTitle,
  DialogTrigger,
} from "@tidebase-ui/react/experimental";
import { createRef, type ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";
import { commands, page, server, userEvent } from "vitest/browser";
import { expectAccessible } from "./axe.ts";
import { Question as WholeQuestion } from "./fixture.tsx";
import { SHIFT_TAB, TAB } from "./keys.ts";
import { container, hydrateFully, render, watchProblems } from "./render.tsx";
import { watchRunning } from "./running.ts";
import "@tidebase-ui/react/styles.css";

const button = (name: string) => page.getByRole("button", { name, exact: true });
const dialog = () => container.querySelector("dialog")!;
const isOpen = () => dialog().matches(":modal");
const settle = (ms = 50) => new Promise((done) => setTimeout(done, ms));
const focused = () => (document.activeElement as HTMLElement | null)?.textContent;

type Own = Pick<DialogProps, "role" | "initialFocus" | "returnFocus" | "onOpenChange">;

/** What a product writes to ask before it deletes something. */
const Question = (props: Own & { children?: ReactNode; onDelete?: () => void }) => (
  <Dialog role="alertdialog" {...props}>
    <DialogTrigger render={<Button>Delete</Button>} />
    <DialogContent>
      <DialogTitle>Delete the entry?</DialogTitle>
      <DialogDescription>It is gone for good.</DialogDescription>
      {props.children}
      <DialogActions>
        <DialogClose render={<Button variant="subtle">Cancel</Button>} />
        <Button tone="danger" onClick={props.onDelete}>
          Delete it
        </Button>
      </DialogActions>
    </DialogContent>
  </Dialog>
);

const Form = (props: Own & { children?: ReactNode }) => (
  <Dialog {...props}>
    <DialogTrigger render={<Button>Add</Button>} />
    <DialogContent>
      <DialogClose />
      <DialogTitle>New entry</DialogTitle>
      <Field label="Shop">
        <TextField name="shop" />
      </Field>
      {props.children}
      <DialogActions>
        <DialogClose render={<Button variant="subtle">Cancel</Button>} />
        <Button>Save</Button>
      </DialogActions>
    </DialogContent>
  </Dialog>
);

/** Where the backdrop is, and nothing else. */
const CORNER = { x: 4, y: 4 };
const point = (type: string, target: EventTarget, at: { x: number; y: number }) =>
  target.dispatchEvent(
    new (type.startsWith("pointer") ? PointerEvent : MouseEvent)(type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      clientX: at.x,
      clientY: at.y,
      ...(type.startsWith("pointer") && { isPrimary: true, pointerType: "mouse" }),
    }),
  );

async function open(name: string) {
  await button(name).click();
  await expect.poll(isOpen).toBe(true);
}

describe("what screen readers get", () => {
  test("a dialog has the name of its title", async () => {
    const problems = watchProblems();
    render(<Form />);
    await expect.element(button("Add")).toHaveAttribute("aria-haspopup", "dialog");
    await expect.element(button("Add")).toHaveAttribute("aria-expanded", "false");
    await open("Add");
    const it = page.getByRole("dialog", { name: "New entry", exact: true });
    await expect.element(it).toBeVisible();
    expect(dialog().hasAttribute("aria-describedby")).toBe(false);
    await settle();
    expect(problems).toEqual([]);
  });

  test("a question is an alertdialog, with its description", async () => {
    const problems = watchProblems();
    render(<Question />);
    await open("Delete");
    const it = page.getByRole("alertdialog", { name: "Delete the entry?", exact: true });
    await expect.element(it).toHaveAccessibleDescription("It is gone for good.");
    await settle();
    expect(problems).toEqual([]);
  });

  test("a description that comes and goes does not leave a link to nothing", async () => {
    const ui = (isThere: boolean) => (
      <Dialog defaultOpen>
        <DialogContent>
          <DialogTitle>Title</DialogTitle>
          {isThere && <DialogDescription>More</DialogDescription>}
        </DialogContent>
      </Dialog>
    );
    render(ui(true));
    await expect.poll(() => dialog()?.getAttribute("aria-describedby")).toMatch(/description$/);
    render(ui(false));
    await expect.poll(() => dialog().hasAttribute("aria-describedby")).toBe(false);
  });

  test("the cross has a name in the language of the product", async () => {
    render(<Form />);
    await open("Add");
    await expect.element(button("Close")).toBeVisible();
  });

  test.each(["light", "dark"])("axe finds nothing, closed and open, %s", async (theme) => {
    render(
      <div data-theme={theme} style={{ background: "var(--tide-color-bg-page)" }}>
        <Form />
        <Question />
      </div>,
    );
    await expect.element(button("Add")).toBeVisible();
    await expectAccessible(container);
    await open("Add");
    // In the middle of the animation the contrast is another one.
    await Promise.all(
      dialog()
        .getAnimations()
        .map((it) => it.finished),
    );
    await expectAccessible(container);
    await userEvent.keyboard("{Escape}");
    await button("Delete").click();
    const question = container.querySelectorAll("dialog")[1]!;
    await expect.poll(() => question.matches(":modal")).toBe(true);
    await Promise.all(question.getAnimations().map((it) => it.finished));
    await expectAccessible(container);
  });
});

describe("focus", () => {
  test("begins at the first thing to do, and not at the cross before it", async () => {
    render(<Form />);
    await open("Add");
    await expect.element(page.getByRole("textbox")).toHaveFocus();
  });

  test("begins at Cancel in a question, wherever that is", async () => {
    render(
      <Dialog role="alertdialog">
        <DialogTrigger>Delete</DialogTrigger>
        <DialogContent>
          <DialogTitle>Delete it?</DialogTitle>
          <DialogDescription>It is gone for good.</DialogDescription>
          <button>Delete it</button>
          <DialogClose render={<button>Cancel</button>} />
        </DialogContent>
      </Dialog>,
    );
    await open("Delete");
    await expect.element(button("Cancel")).toHaveFocus();
  });

  test("begins where the product says, and never touches anything else on the way", async () => {
    const field = createRef<HTMLInputElement>();
    render(
      <Form initialFocus={field}>
        <input ref={field} aria-label="Note" />
      </Form>,
    );
    await expect.element(button("Add")).toBeVisible();
    const seen: unknown[] = [];
    const note = ({ target }: FocusEvent) => void seen.push(target);
    dialog().addEventListener("focusin", note);
    await open("Add");
    expect(document.activeElement).toBe(field.current);
    expect(seen).toEqual([field.current]);
  });

  test("begins at the dialog itself when there is only the cross", async () => {
    render(
      <Dialog>
        <DialogTrigger>Read</DialogTrigger>
        <DialogContent>
          <DialogClose />
          <DialogTitle>News</DialogTitle>
          Nothing new.
        </DialogContent>
      </Dialog>,
    );
    await open("Read");
    expect(document.activeElement).toBe(dialog());
    await userEvent.keyboard(TAB);
    await expect.element(button("Close")).toHaveFocus();
    await userEvent.keyboard(TAB);
    await expect.element(button("Close")).toHaveFocus();
  });

  test("goes around inside with Tab and Shift+Tab", async () => {
    render(<Form />);
    await open("Add");
    const seen = [];
    for (let times = 0; times < 4; times++) {
      await userEvent.keyboard(TAB);
      await settle(10);
      seen.push(document.activeElement?.getAttribute("aria-label") ?? focused());
    }
    expect(seen).toEqual(["Cancel", "Save", "Close", ""]);
    await expect.element(page.getByRole("textbox")).toHaveFocus();
    await userEvent.keyboard(SHIFT_TAB);
    await userEvent.keyboard(SHIFT_TAB);
    await expect.element(button("Save")).toHaveFocus();
  });

  test.each([
    ["radio buttons, of which Tab reaches one", "radio"],
    ["something in a shadow root", "shadow"],
    ["something that cannot be used", "off"],
  ])("goes around past %s at the end", async (_name, kind) => {
    const ends: Record<string, ReactNode> = {
      radio: (
        <>
          <input type="radio" name="size" aria-label="Small" defaultChecked />
          <input type="radio" name="size" aria-label="Large" />
        </>
      ),
      shadow: (
        <div
          ref={(host) => {
            if (!host || host.shadowRoot) return;
            const inner = document.createElement("button");
            inner.textContent = "Inside";
            host.attachShadow({ mode: "open" }).append(inner);
          }}
        />
      ),
      off: (
        <>
          <button>Last</button>
          <button disabled>Off</button>
          <button hidden>Hidden</button>
          <button tabIndex={-1}>Left out</button>
          <div inert>
            <button>Inert</button>
          </div>
          <details>
            <summary tabIndex={-1}>More</summary>
            <button>Folded</button>
          </details>
        </>
      ),
    };
    render(
      <Dialog defaultOpen>
        <DialogContent aria-label="Things">
          <button>First</button>
          {ends[kind]}
        </DialogContent>
      </Dialog>,
    );
    await expect.element(button("First")).toHaveFocus();
    await userEvent.keyboard(TAB);
    await expect.element(button("First")).not.toHaveFocus();
    expect(dialog().contains(document.activeElement)).toBe(true);
    // Straight there: anything else would be the address bar for a moment.
    const passed: unknown[] = [];
    const note = ({ relatedTarget }: FocusEvent) => void passed.push(relatedTarget);
    dialog().addEventListener("focusout", note);
    await userEvent.keyboard(TAB);
    await expect.element(button("First")).toHaveFocus();
    await userEvent.keyboard(SHIFT_TAB);
    await expect.element(button("First")).not.toHaveFocus();
    expect(passed).not.toContain(null);
    expect(dialog().contains(document.activeElement)).toBe(true);
  });

  test("a field that takes Tab for itself keeps it", async () => {
    render(
      <Dialog defaultOpen>
        <DialogContent aria-label="Code">
          <button>First</button>
          <textarea onKeyDown={(event) => event.key === "Tab" && event.preventDefault()} />
        </DialogContent>
      </Dialog>,
    );
    await expect.element(button("First")).toHaveFocus();
    await page.getByRole("textbox").click();
    await userEvent.keyboard(TAB);
    await settle();
    await expect.element(page.getByRole("textbox")).toHaveFocus();
  });

  test("goes back to what opened it", async () => {
    render(<Form />);
    await open("Add");
    await userEvent.keyboard("{Escape}");
    expect(isOpen()).toBe(false);
    await expect.element(button("Add")).toHaveFocus();
  });

  test("goes where the product says when it closes, and nowhere else before", async () => {
    const heading = createRef<HTMLHeadingElement>();
    render(
      <>
        <h1 ref={heading} tabIndex={-1}>
          Entries
        </h1>
        <Form returnFocus={heading} />
      </>,
    );
    await open("Add");
    const seen: unknown[] = [];
    const note = ({ target }: FocusEvent) => void seen.push(target);
    container.addEventListener("focusin", note);
    await userEvent.keyboard("{Escape}");
    expect(seen).toEqual([heading.current]);
  });
});

describe("closing", () => {
  async function build(role: "dialog" | "alertdialog") {
    const changes = vi.fn((open: boolean, { reason }: { reason: string }) => `${open} ${reason}`);
    const behind = vi.fn();
    render(
      <>
        <button
          aria-label="Behind"
          onMouseDown={behind}
          onClick={behind}
          style={{ position: "fixed", inset: 0, width: "100vw", height: "100vh" }}
        />
        <div style={{ position: "relative" }}>
          {role === "dialog" ? (
            <Form onOpenChange={changes} />
          ) : (
            <Question onOpenChange={changes} />
          )}
        </div>
      </>,
    );
    await open(role === "dialog" ? "Add" : "Delete");
    const said = () => changes.mock.results.map(({ value }) => value);
    return { said, behind };
  }

  test("every way has a reason of its own", async () => {
    const { said, behind } = await build("dialog");
    await userEvent.keyboard("{Escape}");
    await open("Add");
    await page.elementLocator(document.documentElement).click({ position: CORNER });
    await expect.poll(isOpen).toBe(false);
    await open("Add");
    await button("Close").click();
    await expect.poll(isOpen).toBe(false);
    await open("Add");
    await button("Cancel").click();
    await expect.poll(isOpen).toBe(false);
    expect(said()).toEqual([
      "true trigger",
      "false escape",
      "true trigger",
      "false outside-press",
      "true trigger",
      "false close-button",
      "true trigger",
      "false close-button",
    ]);
    expect(behind).not.toHaveBeenCalled();
  });

  test("a press outside does not close a question, and focus stays", async () => {
    const { said, behind } = await build("alertdialog");
    await page.elementLocator(document.documentElement).click({ position: CORNER });
    await settle();
    expect(isOpen()).toBe(true);
    await expect.element(button("Cancel")).toHaveFocus();
    expect(behind).not.toHaveBeenCalled();
    await userEvent.keyboard("{Escape}");
    expect(said()).toEqual(["true trigger", "false escape"]);
  });

  test("a press that begins or ends inside does not close it", async () => {
    const { said } = await build("dialog");
    const { left, top } = dialog().getBoundingClientRect();
    const inside = { x: left + 30, y: top + 5 };
    // The browser says that the dialog was clicked, because both ends are in it.
    point("pointerdown", dialog().querySelector("h2")!, inside);
    point("pointerup", dialog(), CORNER);
    point("click", dialog(), CORNER);
    point("pointerdown", dialog(), CORNER);
    point("pointerup", dialog(), inside);
    point("click", dialog(), inside);
    // Its own padding is not outside either.
    point("pointerdown", dialog(), inside);
    point("click", dialog(), inside);
    await settle();
    expect(isOpen()).toBe(true);
    expect(said()).toEqual(["true trigger"]);
  });

  test("the press is over before it closes, so nothing behind it is pressed", async () => {
    const { said } = await build("dialog");
    const types = ["pointerdown", "mousedown", "pointerup", "mouseup"];
    for (const type of types) {
      point(type, dialog(), CORNER);
      expect(isOpen()).toBe(true);
    }
    point("click", dialog(), CORNER);
    expect(isOpen()).toBe(false);
    expect(said()).toEqual(["true trigger", "false outside-press"]);
  });

  test("onClick of a button that closes it runs first, while it is open", async () => {
    const seen: string[] = [];
    render(
      <Dialog onOpenChange={(it) => seen.push(`${it}`)}>
        <DialogTrigger>Open</DialogTrigger>
        <DialogContent aria-label="Things">
          <DialogClose
            render={<Button onClick={() => seen.push("button")}>Done</Button>}
            onClick={() => seen.push(`part ${isOpen()}`)}
          />
          <DialogClose render={<Button pending>Wait</Button>} />
        </DialogContent>
      </Dialog>,
    );
    await open("Open");
    // A press that a locator would wait with.
    (button("Wait").element() as HTMLElement).click();
    await settle();
    expect(isOpen()).toBe(true);
    await button("Done").click();
    await expect.poll(isOpen).toBe(false);
    expect(seen).toEqual(["true", "button", "part true", "false"]);
  });

  test("what belongs to the text goes on with Escape", async () => {
    render(
      <Form>
        <input
          aria-label="Search"
          onKeyDown={(event) => event.key === "Escape" && event.preventDefault()}
        />
      </Form>,
    );
    await open("Add");
    await page.getByRole("textbox", { name: "Search" }).click();
    await userEvent.keyboard("{Escape}");
    await settle();
    expect(isOpen()).toBe(true);
  });

  test("Escape that ends what is being written does not close it", async () => {
    render(<Form />);
    await open("Add");
    const field = page.getByRole("textbox").element();
    const press = (init: KeyboardEventInit) => {
      const event = new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        cancelable: true,
        ...init,
      });
      field.dispatchEvent(event);
      return event;
    };
    // Prevented, or else the browser would close it.
    expect(press({ isComposing: true }).defaultPrevented).toBe(true);
    expect(isOpen()).toBe(true);
    // Safari sends the key after it has ended.
    expect(press({ keyCode: 229 }).defaultPrevented).toBe(true);
    expect(isOpen()).toBe(true);
    press({});
    expect(isOpen()).toBe(false);
  });
});

describe("the page behind it", () => {
  const Page = () => (
    <div style={{ height: 3000 }}>
      <div style={{ height: 500 }} />
      <Form />
    </div>
  );

  test("does not scroll while it is open, and is where it was after that", async () => {
    render(<Page />);
    await expect.element(button("Add")).toBeInTheDocument();
    window.scrollTo(0, 200);
    await open("Add");
    expect(window.scrollY).toBe(200);
    const { overflowY } = getComputedStyle(document.body);
    expect(overflowY).toBe("hidden");
    await userEvent.keyboard("{Escape}");
    await settle();
    expect(window.scrollY).toBe(200);
    expect(document.body.hasAttribute("style")).toBe(false);
    expect(document.documentElement.hasAttribute("style")).toBe(false);
  });

  test("gets back what the product had written there", async () => {
    const { body, documentElement: html } = document;
    body.style.setProperty("overflow-y", "scroll", "important");
    try {
      render(<Page />);
      await open("Add");
      expect(getComputedStyle(body).overflowY).toBe("hidden");
      await userEvent.keyboard("{Escape}");
      expect(body.style.getPropertyValue("overflow-y")).toBe("scroll");
      expect(body.style.getPropertyPriority("overflow-y")).toBe("important");
      // This is what scrolls the page now.
      html.style.overflowY = "scroll";
      await open("Add");
      expect(getComputedStyle(html).overflowY).toBe("hidden");
      expect(body.style.overflowY).toBe("scroll");
      await userEvent.keyboard("{Escape}");
      expect(html.style.overflowY).toBe("scroll");
    } finally {
      body.removeAttribute("style");
      html.removeAttribute("style");
    }
  });

  test("stays still until the last of two dialogs is closed", async () => {
    const ui = (first: boolean, second: boolean) =>
      [first, second].map((it, index) => (
        <Dialog key={index} open={it}>
          <DialogContent aria-label={`${index}`}>Text</DialogContent>
        </Dialog>
      ));
    const isLocked = () => getComputedStyle(document.body).overflowY === "hidden";
    render(ui(true, true));
    await expect.poll(isLocked).toBe(true);
    // The one below closes first.
    render(ui(false, true));
    await expect.poll(isOpen).toBe(false);
    expect(isLocked()).toBe(true);
    render(ui(false, false));
    await expect.poll(isLocked).toBe(false);
  });
});

test("nothing keeps running once it is closed", async () => {
  render(<Form />);
  await expect.element(button("Add")).toBeVisible();
  const count = watchRunning();
  await open("Add");
  expect(count()).toBeGreaterThan(0);
  await userEvent.keyboard("{Escape}");
  // What waits for a key to be let go, or for its button to be taken away, ends with this.
  await userEvent.keyboard(SHIFT_TAB);
  await userEvent.click(document.body);
  expect(count()).toBe(0);
});

describe("on a small screen", () => {
  const long = Array.from({ length: 40 }, (_, index) => <p key={index}>Paragraph {index}</p>);

  test.each([
    [320, 568],
    [667, 240],
  ])("%i by %i: every button can be reached, and nothing sticks out", async (width, height) => {
    await page.viewport(width, height);
    try {
      render(<Question>{long}</Question>);
      await open("Delete");
      const { left, right, top, bottom } = dialog().getBoundingClientRect();
      expect(left).toBeGreaterThanOrEqual(16);
      expect(right).toBeLessThanOrEqual(width - 16);
      expect(top).toBeGreaterThanOrEqual(15.5);
      expect(bottom).toBeLessThanOrEqual(height - 15.5);
      expect(dialog().scrollWidth).toBe(dialog().clientWidth);
      // The title can be read first, although a button further down has focus.
      expect(dialog().scrollTop).toBe(0);
      const last = button("Delete it").element();
      await userEvent.keyboard(TAB);
      await expect.element(button("Delete it")).toHaveFocus();
      await expect
        .poll(() => last.getBoundingClientRect().bottom)
        .toBeLessThanOrEqual(dialog().getBoundingClientRect().bottom);
      expect(dialog().scrollTop).toBeGreaterThan(0);
    } finally {
      await page.viewport(390, 664);
    }
  });

  test("a field that is out of sight does not get focus at once", async () => {
    render(
      <Dialog defaultOpen>
        <DialogContent aria-label="Terms">
          {long}
          <input aria-label="Name" />
        </DialogContent>
      </Dialog>,
    );
    await expect.poll(() => document.activeElement === dialog()).toBe(true);
    expect(dialog().scrollTop).toBe(0);
  });

  test("it stays in what the on-screen keyboard leaves free", async () => {
    // Stands in for the keyboard, which no test can bring up.
    const viewport = { scale: 1, offsetTop: 0, height: window.innerHeight };
    vi.spyOn(window, "visualViewport", "get").mockReturnValue(viewport as VisualViewport);
    render(<Form>{long}</Form>);
    await open("Add");
    const area = () => {
      const { top, bottom } = dialog().getBoundingClientRect();
      return [Math.round(top), Math.round(bottom)];
    };
    expect(area()).toEqual([16, window.innerHeight - 16]);
    Object.assign(viewport, { offsetTop: 100, height: 300 });
    await expect.poll(area).toEqual([116, 384]);
    const field = page.getByRole("textbox").element().getBoundingClientRect();
    expect(field.bottom).toBeLessThanOrEqual(384);
    // Zoomed in with two fingers, the user looks around in it.
    Object.assign(viewport, { scale: 2, offsetTop: 200, height: 332 });
    await expect.poll(area).toEqual([16, window.innerHeight - 16]);
  });
});

describe("from the server", () => {
  test.each([
    ["question", false],
    ["openQuestion", true],
  ] as const)("%s: no mismatch, no inline style, and then it works", async (name, defaultOpen) => {
    const html = await commands.renderOnServer(name);
    expect(html).not.toContain("style=");
    // It covers nothing before the page is awake, so it must not look open.
    expect(html).not.toMatch(/<dialog[^>]* open/);
    const problems = await hydrateFully(html, <WholeQuestion defaultOpen={defaultOpen} />);
    if (!defaultOpen) await button("Delete").click();
    await expect.poll(isOpen).toBe(true);
    await expect.element(button("닫기")).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect.element(button("Delete")).toHaveFocus();
    expect(problems).toEqual([]);
  });

  test("what is meant to be open does not show before that", async () => {
    container.innerHTML = (await commands.renderOnServer("openQuestion")).replace(
      "<dialog",
      "<dialog open",
    );
    expect(getComputedStyle(dialog()).display).toBe("none");
  });
});

describe("how it looks", () => {
  test("the backdrop has the colors of the part of the page that the dialog is written in", async () => {
    const colors = new Set();
    for (const theme of ["light", "dark"]) {
      render(
        <div key={theme} data-theme={theme}>
          <Form />
        </div>,
      );
      await open("Add");
      const { backgroundColor } = getComputedStyle(dialog(), "::backdrop");
      expect(backgroundColor).toMatch(/\/ 0\.\d+\)|rgba\(.*0\.\d+\)/);
      colors.add(backgroundColor);
      await userEvent.keyboard("{Escape}");
    }
    expect(colors.size).toBe(2);
  });

  test("the movement is left out for those who asked for less of it", async () => {
    await commands.emulateMedia({ reducedMotion: "reduce" });
    try {
      render(<Form />);
      await open("Add");
      // The color of the button that was pressed may still change.
      expect(document.getAnimations().filter((it) => it instanceof CSSAnimation)).toEqual([]);
    } finally {
      await commands.emulateMedia({ reducedMotion: "no-preference" });
    }
  });

  test("a long title does not run into the cross, in both directions of reading", async () => {
    render(
      <div dir={server.browser === "firefox" ? "rtl" : "ltr"}>
        <Dialog defaultOpen>
          <DialogContent>
            <DialogTitle>{"Wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww ".repeat(2)}</DialogTitle>
            <DialogClose />
          </DialogContent>
        </Dialog>
      </div>,
    );
    await expect.poll(isOpen).toBe(true);
    const text = document.createRange();
    text.selectNodeContents(dialog().querySelector("h2")!);
    const cross = button("Close").element().getBoundingClientRect();
    for (const line of text.getClientRects()) {
      const isBeside = line.right <= cross.left + 1 || line.left >= cross.right - 1;
      expect(isBeside).toBe(true);
    }
  });

  test("a product can make it wider, and move it", async () => {
    render(
      <Dialog defaultOpen>
        <DialogContent aria-label="Wide" className="mine">
          <style>{".mine.mine { max-width: 300px; margin-top: 40px }"}</style>
          Text
        </DialogContent>
      </Dialog>,
    );
    await expect.poll(isOpen).toBe(true);
    const { width, top } = dialog().getBoundingClientRect();
    expect([width, top]).toEqual([300, 40]);
  });
});

describe("what is missing is said in the console", () => {
  const said = (problems: unknown[]) => problems.map((it) => String((it as unknown[])[0]));

  test("no name", async () => {
    const problems = watchProblems();
    render(
      <Dialog defaultOpen>
        <DialogContent>Text</DialogContent>
      </Dialog>,
    );
    await expect.poll(() => said(problems)).toEqual([expect.stringContaining("it has no name")]);
  });

  test("a question without a description, and without a way out", async () => {
    const problems = watchProblems();
    render(
      <Dialog role="alertdialog" defaultOpen>
        <DialogContent>
          <DialogTitle>Delete it?</DialogTitle>
          <button>Delete it</button>
        </DialogContent>
      </Dialog>,
    );
    await expect
      .poll(() => said(problems))
      .toEqual([
        expect.stringContaining("it has no description"),
        expect.stringContaining("no button that only closes it"),
      ]);
    // Better nowhere than on the button that deletes.
    expect(document.activeElement).toBe(dialog());
  });

  test("a dialog in something that is hidden: it does not block the page", async () => {
    const problems = watchProblems();
    render(
      <>
        <div hidden>
          <Dialog defaultOpen>
            <DialogContent aria-label="Lost">Text</DialogContent>
          </Dialog>
        </div>
        <button>Behind</button>
      </>,
    );
    await expect
      .poll(() => said(problems), { timeout: 3000 })
      .toEqual([expect.stringContaining("nobody can see it")]);
    expect(isOpen()).toBe(false);
    await button("Behind").click();
  });

  test("nothing about a closed one", async () => {
    const problems = watchProblems();
    render(
      <Dialog role="alertdialog">
        <DialogContent />
      </Dialog>,
    );
    await settle(100);
    expect(problems).toEqual([]);
  });
});
