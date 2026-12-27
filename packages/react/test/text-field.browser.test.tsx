import { Field, Textarea, TextField } from "@tidebase-ui/react";
import { Plus } from "lucide-react";
import { type ComponentProps, createRef, type ReactNode, useState } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { cdp, page, server, userEvent } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { container, render, watchProblems } from "./render.tsx";

const box = (name = "Shop") => page.getByRole("textbox", { name, exact: true });
const input = () => box().element() as HTMLInputElement;
const both = [
  ["TextField", TextField],
  ["Textarea", Textarea],
] as unknown as [string, typeof TextField][];

describe.each(both)("%s", (_name, Control) => {
  test("a form sends its name and its value", async () => {
    const sent = vi.fn();
    render(
      <form
        onSubmit={(event) => {
          event.preventDefault();
          sent([...new FormData(event.currentTarget)]);
        }}
      >
        <Field label="Shop">
          <Control name="shop" />
        </Field>
        <button>Save</button>
      </form>,
    );
    await box().fill("Corner shop");
    await page.getByRole("button").click();
    expect(sent.mock.calls).toEqual([[[["shop", "Corner shop"]]]]);
  });

  test("`onChange` gets the event, and `onValueChange` the text after it", async () => {
    const calls: unknown[] = [];
    render(
      <Control
        aria-label="Shop"
        onChange={(event) => calls.push(["event", event.target.value])}
        onValueChange={(value) => calls.push(["value", value])}
      />,
    );
    await box().click();
    await userEvent.keyboard("ab");
    expect(calls).toEqual([
      ["event", "a"],
      ["value", "a"],
      ["event", "ab"],
      ["value", "ab"],
    ]);
  });

  test("the product can hold the value", async () => {
    function Held() {
      const [value, setValue] = useState("");
      return (
        <Control
          aria-label="Shop"
          value={value}
          onValueChange={(it) => setValue(it.toUpperCase())}
        />
      );
    }
    render(<Held />);
    await box().click();
    await userEvent.keyboard("ab");
    await expect.element(box()).toHaveValue("AB");
  });

  test("React still warns about a value that nobody can change", async () => {
    const problems = watchProblems();
    render(<Control aria-label="Shop" value="Corner" />);
    await expect.poll(() => String(problems)).toContain("`onChange` handler");
  });

  test("HTML attributes and `ref` reach the tag, `className` the outermost one", async () => {
    const ref = createRef<HTMLInputElement>();
    const cleanup = vi.fn();
    const control = (ref: ComponentProps<typeof TextField>["ref"]) => (
      <Control
        ref={ref}
        aria-label="Shop"
        className="mine"
        style={{ marginTop: 7 }}
        maxLength={5}
        autoComplete="organization"
        enterKeyHint="next"
        inputMode="text"
        data-testid="own"
      />
    );
    render(control(ref));
    await expect.element(box()).toHaveAttribute("maxlength", "5");
    for (const [name, value] of [
      ["autocomplete", "organization"],
      ["enterkeyhint", "next"],
      ["inputmode", "text"],
      ["data-testid", "own"],
    ] as const) {
      await expect.element(box()).toHaveAttribute(name, value);
    }
    expect(ref.current).toBe(input());
    const outermost = container.firstElementChild as HTMLElement;
    expect(outermost.classList.contains("mine")).toBe(true);
    expect(outermost.style.marginTop).toBe("7px");
    expect(container.querySelectorAll(".mine")).toHaveLength(1);

    render(control(() => cleanup));
    await vi.waitFor(() => expect(ref.current).toBeNull());
    render(null);
    await vi.waitFor(() => expect(cleanup).toHaveBeenCalled());
  });

  test("a `ref` that stays the same runs once, however often the product draws", async () => {
    const calls: unknown[] = [];
    const plain = (tag: unknown) => void calls.push(["plain", tag]);
    const withCleanup = (tag: unknown) => {
      calls.push(["with cleanup", tag]);
      return () => void calls.push(["cleaned up"]);
    };
    const object = createRef<HTMLInputElement>();
    const controls = (step: number) => (
      <>
        <Control aria-label="Shop" ref={plain} data-step={step} />
        <Control aria-label="Second" ref={withCleanup} data-step={step} />
        <Control aria-label="Third" ref={object} data-step={step} />
      </>
    );
    render(controls(1));
    // Both run once, and then StrictMode takes them back and runs them again.
    await vi.waitFor(() => expect(calls).toHaveLength(6));
    calls.length = 0;
    for (const step of [2, 3]) {
      render(controls(step));
      await expect.element(box()).toHaveAttribute("data-step", String(step));
      expect(object.current).toBe(box("Third").element());
    }
    expect(calls).toEqual([]);
    render(null);
    await vi.waitFor(() => expect(object.current).toBeNull());
    expect(calls).toEqual([["plain", null], ["cleaned up"]]);
  });

  test("a `ref` that gives focus at the start does not take it back later", async () => {
    const focus = (tag: HTMLElement | null) => tag?.focus();
    function Form() {
      const [memo, setMemo] = useState("");
      return (
        <>
          <Control aria-label="Shop" ref={focus} />
          <Control aria-label="Memo" value={memo} onValueChange={setMemo} />
        </>
      );
    }
    render(<Form />);
    await expect.element(box()).toHaveFocus();
    await box("Memo").click();
    await userEvent.keyboard("abc");
    await expect.element(box("Memo")).toHaveValue("abc");
    await expect.element(box("Memo")).toHaveFocus();
    await expect.element(box()).toHaveValue("");
  });
});

test("`size` is the one of HTML", async () => {
  render(<TextField aria-label="Shop" size={4} type="tel" pattern="[0-9]+" />);
  await expect.element(box()).toHaveAttribute("size", "4");
  await expect.element(box()).toHaveAttribute("type", "tel");
  await expect.element(box()).toHaveAttribute("pattern", "[0-9]+");
});

describe("the icon at the start", () => {
  test("nobody reads it, and a press on it lands in the field", async () => {
    render(
      <Field label="Shop">
        <TextField startIcon={<Plus aria-label="Plus" />} defaultValue="Corner" />
      </Field>,
    );
    await expect.element(box()).toBeVisible();
    expect(page.getByRole("img").elements()).toEqual([]);
    const icon = container.querySelector("svg")!.getBoundingClientRect();
    expect(icon.width).toBe(22);
    const { left } = container.getBoundingClientRect();
    await userEvent.click(container, {
      position: {
        x: icon.left - left + 11,
        y: icon.top - container.getBoundingClientRect().top + 11,
      },
    });
    await expect.element(box()).toHaveFocus();
  });

  test("the text starts after it, also when the user made text larger", async () => {
    document.documentElement.style.fontSize = "200%";
    try {
      render(<TextField aria-label="Shop" startIcon={<Plus />} />);
      await expect.element(box()).toBeVisible();
      const icon = container.querySelector("svg")!.getBoundingClientRect();
      const text =
        input().getBoundingClientRect().left +
        Number.parseFloat(getComputedStyle(input()).paddingLeft);
      expect(text).toBeGreaterThan(icon.right + 4);
    } finally {
      document.documentElement.removeAttribute("style");
    }
  });
});

test("there is room for exactly one line, or Safari on an iPhone puts a date at the top", async () => {
  render(<TextField aria-label="Shop" />);
  await expect.element(box()).toBeVisible();
  const { height, paddingTop, paddingBottom, borderTopWidth, borderBottomWidth, lineHeight } =
    getComputedStyle(input());
  const around = [paddingTop, paddingBottom, borderTopWidth, borderBottomWidth];
  const inside = around.reduce(
    (left, it) => left - Number.parseFloat(it),
    Number.parseFloat(height),
  );
  expect(Math.abs(inside - Number.parseFloat(lineHeight))).toBeLessThanOrEqual(1);
});

test.each(["search", "number", "date", "time", "month"] as const)(
  "type=%s has the same box as text",
  async (type) => {
    render(
      <div style={{ width: 200 }}>
        <TextField aria-label="Text" />
        <TextField aria-label="Other" type={type} />
      </div>,
    );
    await expect.element(page.getByLabelText("Other")).toBeVisible();
    const [text, other] = [...container.querySelectorAll("input")].map((it) => {
      const { width, height } = it.getBoundingClientRect();
      const { borderRadius, backgroundColor, paddingLeft } = getComputedStyle(it);
      return { width, height, borderRadius, backgroundColor, paddingLeft };
    });
    expect(other).toEqual(text);
  },
);

test("a search field has no button of the browser that empties it", async () => {
  render(<TextField aria-label="Shop" type="search" defaultValue="Corner" />);
  const search = page.getByRole("searchbox");
  await search.click();
  const { width, height } = search.element().getBoundingClientRect();
  // Chromium and Safari put it somewhere in here, each at a place and in a size of its own.
  for (const fromEnd of [14, 18, 22, 26, 30, 34, 38]) {
    await search.click({ position: { x: width - fromEnd, y: height / 2 } });
    await expect.element(search, { message: `${fromEnd}px` }).toHaveValue("Corner");
  }
});

describe("Enter", () => {
  const onSubmit = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
  const onEnter = vi.fn();
  const listen = (event: { key: string }) => {
    if (event.key === "Enter") onEnter();
  };
  beforeEach(() => {
    onSubmit.mockClear();
    onEnter.mockClear();
  });

  /** Listens on the field and further up, as a search or a dialog does. */
  const form = (children: ReactNode) => (
    <form onSubmit={onSubmit} onKeyDown={listen}>
      <Field label="Shop">{children}</Field>
      <button>Save</button>
    </form>
  );

  let undo: (() => void) | undefined;
  afterEach(() => undo?.());

  /**
   * Makes the next real presses of Enter look as they do while a character is put together.
   * An event made by a script would not do: the browser never sends a form for one, so a
   * test with it passes without any code. The test with a plain <input>
   * shows the difference.
   */
  function pretend(change: { isComposing: boolean; keyCode: number }) {
    const view = window;
    const listener = (event: KeyboardEvent) => {
      if (event.key !== "Enter") return;
      for (const [name, value] of Object.entries(change)) {
        Object.defineProperty(event, name, { get: () => value });
      }
    };
    view.addEventListener("keydown", listener, true);
    undo = () => view.removeEventListener("keydown", listener, true);
  }

  const composing = [
    ["as in Chromium and Firefox", { isComposing: true, keyCode: 229 }],
    ["as in Safari, where the character is complete already", { isComposing: false, keyCode: 229 }],
    ["with the flag alone", { isComposing: true, keyCode: 13 }],
  ] as const;

  test.each(composing)(
    "in a character it sends nothing and runs nothing, %s",
    async (_name, key) => {
      render(form(<TextField onKeyDown={listen} />));
      await box().fill("가");
      pretend(key);
      await userEvent.keyboard("{Enter}");
      expect(onSubmit).not.toHaveBeenCalled();
      expect(onEnter).not.toHaveBeenCalled();
      // The one after it is a normal one, and once is enough.
      undo?.();
      await userEvent.keyboard("{Enter}");
      expect(onSubmit).toHaveBeenCalledTimes(1);
      expect(onEnter).toHaveBeenCalledTimes(2);
    },
  );

  test("the same press does send the form of a plain <input>, or the tests prove nothing", async () => {
    render(form(<input aria-label="Shop" onKeyDown={listen} />));
    await box().fill("가");
    pretend({ isComposing: false, keyCode: 229 });
    await userEvent.keyboard("{Enter}");
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onEnter).toHaveBeenCalledTimes(2);
  });

  test("in several lines it is a new line, and runs nothing in a character", async () => {
    render(form(<Textarea onKeyDown={listen} />));
    await box().click();
    await userEvent.keyboard("a{Enter}b");
    await expect.element(box()).toHaveValue("a\nb");
    expect(onEnter).toHaveBeenCalledTimes(2);
    onEnter.mockClear();
    pretend({ isComposing: false, keyCode: 229 });
    await userEvent.keyboard("{Enter}c");
    // The browser decides what Enter does to the character. It is not ours to take away.
    await expect.element(box()).toHaveValue("a\nb\nc");
    expect(onEnter).not.toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test("leaving in the middle of a character does not block it for good", async () => {
    render(form(<TextField />));
    await box().fill("가");
    input().dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    input().blur();
    await box().click();
    await userEvent.keyboard("{Enter}");
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  describe.skipIf(server.browser !== "chromium")("with a character that is really open", () => {
    const send = (method: string, params: object) =>
      (cdp() as unknown as { send(method: string, params: object): Promise<unknown> }).send(
        method,
        params,
      );
    const compose = (text: string) =>
      send("Input.imeSetComposition", { text, selectionStart: 1, selectionEnd: 1 });
    /** Playwright's own Enter would close the character first. */
    const enter = () =>
      send("Input.dispatchKeyEvent", {
        type: "keyDown",
        key: "Enter",
        code: "Enter",
        windowsVirtualKeyCode: 13,
        text: "\r",
      });

    test("Enter sends nothing", async () => {
      const seen: boolean[] = [];
      const note = (event: KeyboardEvent) => seen.push(event.isComposing);
      window.addEventListener("keydown", note, true);
      undo = () => window.removeEventListener("keydown", note, true);
      render(form(<TextField onKeyDown={listen} />));
      await box().click();
      await compose("하");
      await compose("한");
      await enter();
      expect(seen).toEqual([true]);
      expect(onSubmit).not.toHaveBeenCalled();
      expect(onEnter).not.toHaveBeenCalled();
      await send("Input.insertText", { text: "한" });
      await userEvent.keyboard("{Enter}");
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    test("a value that the product holds does not break the character", async () => {
      const values: string[] = [];
      function Held() {
        const [value, setValue] = useState("");
        return (
          <TextField
            aria-label="Shop"
            value={value}
            onValueChange={(it) => {
              values.push(it);
              setValue(it);
            }}
          />
        );
      }
      render(<Held />);
      await box().click();
      for (const text of ["ㅎ", "하", "한"]) await compose(text);
      await send("Input.insertText", { text: "한" });
      await compose("ㄱ");
      await compose("그");
      await send("Input.insertText", { text: "그" });
      await expect.element(box()).toHaveValue("한그");
      expect(values.at(-1)).toBe("한그");
      expect(values).toContain("하");
    });
  });
});
