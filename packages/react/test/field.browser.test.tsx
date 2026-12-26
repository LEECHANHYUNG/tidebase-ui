import { Field, koMessages, MessagesProvider, Textarea, TextField } from "@tidebase-ui/react";
import { Plus } from "lucide-react";
import { Fragment, type ReactNode, useEffect, useState } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { cdp, commands, page, server, userEvent } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { expectAccessible } from "./axe.ts";
import { Dates, Fields, FieldsFromServer, FilledFields } from "./fixture.tsx";
import { container, hydrate, hydrateFully, render, watchProblems } from "./render.tsx";

const box = (name = "Shop") => page.getByRole("textbox", { name, exact: true });
const styleOf = (locator: { element(): Element }) => getComputedStyle(locator.element());
const areaOf = (element: Element) => element.getBoundingClientRect();
/** A color token, the way the browser reports it. */
function color(name: string) {
  const probe = container.appendChild(document.createElement("i"));
  probe.style.color = `var(--tide-color-${name})`;
  const { color } = getComputedStyle(probe);
  probe.remove();
  return color;
}

interface TagInPage {
  nodeId: number;
  localName: string;
  attributes?: string[];
}

/** Both fields for text do the same here. */
const both = [
  ["TextField", TextField],
  ["Textarea", Textarea],
] as unknown as [string, typeof TextField][];

/** Draws what is inside once everything around it is there. */
function Later({ children }: { children: ReactNode }) {
  const [isThere, setThere] = useState(false);
  useEffect(() => setThere(true), []);
  return isThere && children;
}

afterEach(() => {
  document.querySelector("[data-tide-announcer]")?.remove();
  document.documentElement.removeAttribute("style");
  document.documentElement.removeAttribute("data-theme");
});

test.each(["light", "dark"])("axe finds nothing in any state, %s", async (theme) => {
  document.documentElement.dataset.theme = theme;
  render(<Fields />);
  await expect.element(box("invalid text")).toBeVisible();
  await expectAccessible(container);
});

describe.each(both)("%s in a field", (_name, Control) => {
  test("focus reads the label, the description and the error together", async () => {
    render(
      <Field label="Shop" description="As on the receipt." error="No such shop.">
        <Control required />
      </Field>,
    );
    await expect.element(box()).toHaveAccessibleName("Shop");
    await expect.element(box()).toHaveAccessibleDescription("As on the receipt. No such shop.");
    await expect.element(box()).toHaveAttribute("aria-invalid", "true");
    await expect.element(box()).toBeRequired();
  });

  test("what is not there is not referred to", async () => {
    render(
      <Field label="Shop">
        <Control />
      </Field>,
    );
    await expect.element(box()).toBeVisible();
    expect(box().element().getAttributeNames()).not.toContain("aria-describedby");
    expect(box().element().getAttributeNames()).not.toContain("aria-invalid");
    render(
      <Field label="Shop" description={false}>
        <Control />
      </Field>,
    );
    await expect.element(box()).not.toHaveAttribute("aria-describedby");
  });

  test("an `id` and a description of the product stay, and the label still works", async () => {
    render(
      <>
        <Field label="Shop" description="As on the receipt.">
          <Control id="own" aria-describedby="more" />
        </Field>
        <p id="more">Ask for one.</p>
      </>,
    );
    await expect.element(box()).toHaveAttribute("id", "own");
    await expect.element(box()).toHaveAccessibleDescription("Ask for one. As on the receipt.");
    await page.getByText("Shop").click();
    await expect.element(box()).toHaveFocus();
  });

  test("a press on the label moves focus, but not one on the space next to it", async () => {
    render(
      <Field label="Shop">
        <Control />
      </Field>,
    );
    await page.getByText("Shop").click();
    await expect.element(box()).toHaveFocus();
    (box().element() as HTMLElement).blur();
    const { right, top } = areaOf(page.getByText("Shop").element());
    expect(document.elementFromPoint(right + 40, top + 8)?.localName).toBe("div");
  });

  test("an error moves neither the text nor the edges of the box", async () => {
    const field = (error?: string) => (
      <Field label="Shop" error={error}>
        <Control defaultValue="Corner shop" />
      </Field>
    );
    render(field());
    await expect.element(box()).toBeVisible();
    const measure = () => {
      const { top, left, width, height } = areaOf(box().element());
      const { paddingLeft, paddingTop, borderLeftWidth, borderTopWidth } = styleOf(box());
      const add = (...lengths: string[]) =>
        lengths.reduce((sum, it) => sum + Number.parseFloat(it), 0);
      return {
        box: [top, left, width, height],
        text: [add(paddingLeft, borderLeftWidth), add(paddingTop, borderTopWidth)],
      };
    };
    const before = measure();
    const thickness = () => Number.parseFloat(styleOf(box()).borderTopWidth);
    const thin = thickness();
    render(field("No such shop."));
    await expect.element(box()).toHaveAttribute("data-invalid");
    expect(measure()).toEqual(before);
    expect(styleOf(box()).borderColor).toBe(color("border-danger"));
    expect(thickness()).toBeGreaterThan(thin);
  });

  test("disabled by a fieldset it looks the same as by itself", async () => {
    render(
      <>
        <Field label="Shop">
          <Control disabled defaultValue="Corner" />
        </Field>
        <fieldset disabled>
          <Field label="Memo">
            <Control defaultValue="Corner" />
          </Field>
        </fieldset>
      </>,
    );
    await expect.element(box("Memo")).toBeDisabled();
    for (const name of ["Shop", "Memo"]) {
      expect(styleOf(box(name)).backgroundColor).toBe(color("bg-disabled"));
      expect(styleOf(box(name)).color).toBe(color("text-disabled"));
      expect(styleOf(box(name)).opacity).toBe("1");
      expect(styleOf(page.getByText(name)).color).toBe(color("text-disabled"));
    }
  });

  test("read-only: it can have focus and is sent, but cannot be changed", async () => {
    render(
      <form>
        <Field label="Shop">
          <Control name="shop" readOnly defaultValue="Corner" />
        </Field>
      </form>,
    );
    await box().click();
    await expect.element(box()).toHaveFocus();
    await userEvent.keyboard("abc");
    expect(new FormData(container.querySelector("form")!).get("shop")).toBe("Corner");
    await expect.element(box()).toHaveAttribute("data-readonly");
  });

  test.each(["50%", "100%", "200%"])(
    "text is never smaller than 16px, with a root at %s",
    async (fontSize) => {
      document.documentElement.style.fontSize = fontSize;
      render(
        <Field label="Shop">
          <Control />
        </Field>,
      );
      await expect.element(box()).toBeVisible();
      const size = Number.parseFloat(styleOf(box()).fontSize);
      expect(size).toBe(Math.max(16, (Number.parseFloat(fontSize) / 100) * 17));
    },
  );

  test("it has the size of the design", async () => {
    render(
      <Field label="Shop">
        <Control {...({ rows: 1 } as object)} />
      </Field>,
    );
    await expect.element(box()).toBeVisible();
    expect(areaOf(box().element()).height).toBeCloseTo(56, 0);
    expect(styleOf(box()).borderRadius).toBe("18px");
    expect(styleOf(page.getByText("Shop")).fontWeight).toBe("700");
  });

  test("`hidden` takes all of it off the page", async () => {
    render(
      <>
        <Field label="Shop" hidden>
          <Control />
        </Field>
        <Control aria-label="Alone" hidden />
      </>,
    );
    await expect.poll(() => container.querySelectorAll("[hidden]").length).toBe(2);
    for (const element of container.querySelectorAll("input, textarea")) {
      expect(element.checkVisibility()).toBe(false);
    }
  });
});

test("a required field says so in words, and only once to screen readers", async () => {
  const field = (required: boolean) => (
    <Field label="Shop">
      <TextField required={required} />
    </Field>
  );
  render(field(false));
  await expect.element(box()).toBeVisible();
  await expect.element(page.getByText("Required")).not.toBeVisible();
  render(field(true));
  await expect.element(page.getByText("Required")).toBeVisible();
  await expect.element(box()).toHaveAccessibleName("Shop");
  await expect.element(box()).not.toHaveAccessibleDescription();

  render(<MessagesProvider messages={koMessages}>{field(true)}</MessagesProvider>);
  await expect.element(page.getByText("필수")).toBeVisible();
  render(
    <Field label="Shop" requiredLabel="Needed">
      <TextField required />
    </Field>,
  );
  await expect.element(page.getByText("Needed")).toBeVisible();
});

test("an error shows in more than a color", async () => {
  render(
    <Field label="Shop" error="No such shop.">
      <TextField />
    </Field>,
  );
  const text = page.getByText("No such shop.");
  await expect.element(text).toBeVisible();
  const mark = text.element().parentElement!.querySelector("svg")!;
  expect(areaOf(mark).width).toBeGreaterThan(10);
  // Next to the first line, not somewhere else.
  const middle = (it: Element) => (areaOf(it).top + areaOf(it).bottom) / 2;
  expect(Math.abs(middle(mark) - middle(text.element()))).toBeLessThan(1);
});

test("nothing is wider than a small screen, with long words and long lines", async () => {
  const long = "가나다라마바사아자차카타파하".repeat(4);
  const korean = "이번 달에 자주 간 가게의 이름을 영수증에 적힌 그대로 적어 주세요";
  render(
    <div style={{ width: 288 }}>
      <Field label={long} description={long} error={long}>
        <TextField required startIcon={<Plus />} defaultValue={long} />
      </Field>
      <Field label={korean} description={korean} error={korean}>
        <Textarea required defaultValue={long} />
      </Field>
    </div>,
  );
  await expect.element(page.getByRole("textbox").first()).toBeVisible();
  for (const element of container.querySelectorAll("div *")) {
    if (element.closest("svg")) continue;
    expect(areaOf(element).right, element.outerHTML).toBeLessThanOrEqual(
      areaOf(container).left + 288.5,
    );
  }
  // Korean breaks between words only.
  const text = page.getByText(korean, { exact: true }).first().element().firstChild!;
  const range = document.createRange();
  for (const { index, 0: word } of korean.matchAll(/\S+/g)) {
    range.setStart(text, index);
    range.setEnd(text, index + word.length);
    expect(range.getClientRects()).toHaveLength(1);
  }
});

test("a placeholder can be read", async () => {
  render(<TextField aria-label="Shop" placeholder="Corner" />);
  await expect.element(box()).toBeVisible();
  const placeholder = getComputedStyle(box().element(), "::placeholder");
  expect(placeholder.color).toBe(color("text-neutral-subtle"));
  expect(placeholder.opacity).toBe("1");
});

test.skipIf(server.browser !== "chromium").each(["light", "dark"])(
  "what the browser fills in has the colors of the theme, %s",
  async (theme) => {
    document.documentElement.dataset.theme = theme;
    render(
      <Field label="Shop">
        <TextField defaultValue="Corner" />
      </Field>,
    );
    await expect.element(box()).toBeVisible();
    // The browser sets this color with `!important`, which is what has to be covered.
    const plain = styleOf(box()).backgroundColor;
    const session = cdp() as unknown as {
      send(method: string, params?: object): Promise<{ nodes: TagInPage[] }>;
    };
    await session.send("DOM.enable");
    await session.send("CSS.enable");
    const { nodes } = await session.send("DOM.getFlattenedDocument", { depth: -1, pierce: true });
    const { nodeId } = nodes.find(
      (it) => it.localName === "input" && it.attributes?.includes("Corner"),
    )!;
    await session.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: ["autofill"] });
    await expect.poll(() => styleOf(box()).backgroundColor).not.toBe(plain);
    expect(styleOf(box()).boxShadow).toContain(color("bg-inset"));
    expect(styleOf(box()).webkitTextFillColor).toBe(color("text-neutral"));
  },
);

describe("a control without a name", () => {
  test.each([
    ["nothing", <TextField />],
    ["only a placeholder", <Textarea placeholder="Shop" />],
    ["an empty name", <TextField aria-label=" " />],
  ])("warns with %s", async (_name, ui) => {
    const problems = watchProblems();
    render(ui);
    await expect.poll(() => String(problems)).toContain("no name for screen readers");
  });

  test.each([
    ["aria-label", <TextField aria-label="Shop" />],
    [
      "a label of the product",
      // biome-ignore lint/a11y/noLabelWithoutControl: Biome does not know that Textarea is one.
      <label>
        Shop <Textarea />
      </label>,
    ],
    [
      "a field",
      <Field label="Shop">
        <TextField />
      </Field>,
    ],
  ])("does not warn with %s", async (_name, ui) => {
    const problems = watchProblems();
    render(ui);
    await expect.element(page.getByRole("textbox")).toBeVisible();
    expect(problems).toEqual([]);
  });
});

describe("a field that cannot do its work", () => {
  test.each([
    [
      "several controls",
      "several controls",
      <Field label="Shop">
        <TextField />
        <Textarea />
      </Field>,
    ],
    [
      "a second control that comes later",
      "several controls",
      <Field label="Shop">
        <TextField />
        <Later>
          <TextField />
        </Later>
      </Field>,
    ],
    [
      "a plain <input>",
      "<input> inside is not connected",
      <Field label="Shop">
        <input />
      </Field>,
    ],
    [
      "a plain <select>",
      "<select> inside is not connected",
      <Field label="Shop">
        <select />
      </Field>,
    ],
    [
      "a control with a name of its own",
      "`aria-label` has no effect",
      <Field label="Shop">
        <TextField aria-label="Other" />
      </Field>,
    ],
  ])("warns with %s", async (_name, warning, ui) => {
    const problems = watchProblems();
    render(ui);
    await expect.poll(() => String(problems)).toContain(warning);
  });

  test("does not warn when one control takes the place of another, or arrives later", async () => {
    const problems = watchProblems();
    const field = (children: ReactNode) => <Field label="Shop">{children}</Field>;
    render(field(<TextField key="a" />));
    await expect.element(box()).toBeVisible();
    render(field(<Textarea key="b" id="own" />));
    await expect.element(box()).toHaveAttribute("id", "own");
    render(field(<Textarea key="b" id="other" />));
    await expect.element(box()).toHaveAttribute("id", "other");
    render(
      <Fragment key="new">
        {field(
          <Later>
            <TextField />
          </Later>,
        )}
        {field(<input type="hidden" />)}
      </Fragment>,
    );
    await expect.element(box()).not.toHaveAttribute("id", "other");
    expect(problems).toEqual([]);
  });
});

test("HTML of the server is complete, has no inline styles, and hydrates", async () => {
  const html = await commands.renderOnServer("fields");
  expect(html).not.toMatch(/<[^>]+\sstyle=|<style/);
  // Before any JavaScript runs, everything already belongs together.
  container.innerHTML = html;
  await expect.element(box("가게")).toHaveAccessibleName("가게");
  await expect
    .element(box("가게"))
    .toHaveAccessibleDescription("나중에 고칠 수 있어요. 영수증에 적힌 이름 없는 가게예요.");
  await expect.element(box("가게")).toHaveAttribute("aria-invalid", "true");
  await expect.element(page.getByText("필수").first()).toBeVisible();
  await expect.element(box("메모")).toHaveAccessibleName("메모");

  const problems = await hydrateFully(html, <FieldsFromServer />);
  await expect.poll(() => container.querySelector("label[for=memo]")).not.toBeNull();
  expect(problems).toEqual([]);
});

test.each([
  ["text", "영수증에 적힌 이름", "다른 설명"],
  ["an attribute", 'name="shop"', 'name="other"'],
])("the check above does notice a mismatch in %s", async (_name, from, to) => {
  const html = await commands.renderOnServer("fields");
  expect(html).toContain(from);
  expect(await hydrateFully(html.replace(from, to), <FieldsFromServer />)).not.toEqual([]);
});

test("what was typed before React arrives is still there", async () => {
  container.innerHTML = await commands.renderOnServer("fields");
  await box("가게").fill("모퉁이");
  await box("메모").fill("커피\n빵");
  const problems = hydrate(undefined, <FieldsFromServer />);
  await expect.poll(() => container.querySelector("label[for=memo]")).not.toBeNull();
  await expect.element(box("가게")).toHaveValue("모퉁이");
  await expect.element(box("메모")).toHaveValue("커피\n빵");
  expect(problems).toEqual([]);
});

test("what replaced a value before React arrives is still there, and the product hears of it", async () => {
  container.innerHTML = await commands.renderOnServer("filledFields");
  for (const name of ["held", "own"]) await box(name).fill("Harbor");
  const values: string[] = [];
  const problems = hydrate(undefined, <FilledFields onValue={(it) => values.push(it)} />);
  await expect.poll(() => values).toContain("Harbor");
  for (const name of ["held", "own"]) {
    await expect.element(box(name)).toHaveValue("Harbor");
  }
  expect(problems).toEqual([]);
});

test("a value that is there from the start is not a change", async () => {
  const onValueChange = vi.fn();
  render(<Textarea aria-label="Shop" value={"a\r\nb"} onValueChange={onValueChange} />);
  await expect.element(box()).toHaveValue("a\nb");
  await new Promise((done) => setTimeout(done, 50));
  expect(onValueChange).not.toHaveBeenCalled();
});

/** Values that the browser writes in another way, or not at all. */
const rewritten = [
  ["date", "2026-12-27T00:00:00Z"],
  ["month", "2026-12-27"],
  ["time", "9:30"],
  ["datetime-local", "2026-12-27T10:00:00"],
  ["datetime-local", "2026-12-27 10:00"],
  ["number", "1,000"],
  ["number", "12."],
  ["email", " a@b.c "],
  ["url", " https://a.b "],
  ["text", "a\nb"],
] as const;

test.each(rewritten)(
  "nobody typed: type=%s with %j leaves the value of the product alone",
  async (type, value) => {
    const onValueChange = vi.fn();
    render(<TextField aria-label="Shop" type={type} value={value} onValueChange={onValueChange} />);
    await expect.element(page.getByLabelText("Shop")).toBeVisible();
    await new Promise((done) => setTimeout(done, 50));
    expect(onValueChange).not.toHaveBeenCalled();
  },
);

test("the same with HTML of the server, and a date typed before React arrives does arrive", async () => {
  const dates = (onValue: (name: string, value: string) => void) => <Dates onValue={onValue} />;
  container.innerHTML = await commands.renderOnServer("dates");
  await page.getByLabelText("typed").fill("2026-12-31");
  await page.getByLabelText("emptied").fill("");
  const heard = new Map<string, string>();
  const problems = hydrate(
    undefined,
    dates((name, value) => heard.set(name, value)),
  );
  await expect.poll(() => heard.size).toBeGreaterThan(0);
  await new Promise((done) => setTimeout(done, 50));
  expect(Object.fromEntries(heard)).toEqual({ typed: "2026-12-31", emptied: "" });
  await expect.element(page.getByLabelText("typed")).toHaveValue("2026-12-31");
  await expect.element(page.getByLabelText("emptied")).toHaveValue("");
  expect(problems).toEqual([]);
});
