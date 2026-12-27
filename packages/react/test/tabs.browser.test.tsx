import {
  Button,
  Field,
  Tabs,
  TabsList,
  TabsPanel,
  type TabsProps,
  TabsTab,
  TextField,
} from "@tidebase-ui/react";
import { Activity, createRef, type ReactNode, useState } from "react";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
// How many tabs fit depends on the font.
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import { expectAccessible } from "./axe.ts";
import { ManyTabs, TabStates } from "./fixture.tsx";
import { SHIFT_TAB, TAB } from "./keys.ts";
import { container, hydrateFully, render, watchProblems } from "./render.tsx";

const tab = (name: string) => page.getByRole("tab", { name, exact: true });
const focusOn = (name: string) => (tab(name).element() as HTMLElement).focus();
const focused = () => document.activeElement?.textContent;
const chosen = (root: ParentNode = container) =>
  [...root.querySelectorAll('[role=tab][aria-selected="true"]')].map((it) => it.textContent).join();
/** What shows, also of tabs inside of tabs. */
const shown = (root: ParentNode = container) =>
  [...root.querySelectorAll("[role=tabpanel]")]
    .filter((it) => it.checkVisibility())
    .map((it) => it.textContent);
const settle = (time = 60) => new Promise((done) => setTimeout(done, time));
const boxOf = (element: Element) => element.getBoundingClientRect();
const markOf = (element: Element) => element.lastElementChild!;
/** The only mark that shows. */
function findMark() {
  const marks = [...container.querySelectorAll("[role=tab] > :last-child")].filter((it) =>
    it.checkVisibility(),
  );
  expect(marks).toHaveLength(1);
  return marks[0]!;
}
/** Is the mark inside of the chosen tab, as wide as its words? */
function expectMarkInPlace() {
  const mark = findMark();
  const words = boxOf(mark.previousElementSibling!);
  const { left, right, top } = boxOf(mark);
  expect(mark.parentElement!.getAttribute("aria-selected")).toBe("true");
  expect(left).toBeCloseTo(words.left, 0);
  expect(right).toBeCloseTo(words.right, 0);
  expect(top).toBeGreaterThanOrEqual(words.bottom - 1);
}
/** Without waiting after, or the mark would be there already. */
async function choose(name: string) {
  // In development React runs every effect twice, a moment after it has drawn.
  await settle();
  (tab(name).element() as HTMLElement).click();
  await new Promise(requestAnimationFrame);
  expect(chosen()).toBe(name);
}
const movesOf = (element: Element) =>
  element.getAnimations().filter((it) => !(it instanceof CSSTransition));

type Props = Partial<Omit<TabsProps, "value" | "defaultValue">> & {
  value?: string;
  defaultValue?: string;
  list?: ReactNode;
};
const names = { a: "One", b: "Second", c: "Three" };
/** Three tabs, and the content of each is a word. */
const Views = ({ list, children, ...props }: Props) => (
  <Tabs
    {...((props.value === undefined ? { defaultValue: "a" } : {}) as { defaultValue: string })}
    {...(props as object)}
  >
    <TabsList aria-label="Views">
      {list ??
        Object.entries(names).map(([value, name]) => (
          <TabsTab key={value} value={value}>
            {name}
          </TabsTab>
        ))}
    </TabsList>
    {children ??
      Object.keys(names).map((value) => (
        <TabsPanel key={value} value={value}>{`content ${value}`}</TabsPanel>
      ))}
  </Tabs>
);

beforeEach(async () => {
  document.body.style.margin = "0";
  await page.viewport(390, 664);
});
afterEach(async () => {
  document.body.removeAttribute("style");
  delete document.documentElement.dataset.theme;
  await commands.emulateMedia({ reducedMotion: "no-preference" });
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  window.scrollTo(0, 0);
});

describe.each(["light", "dark"])("accessibility, %s", (theme) => {
  beforeEach(() => {
    document.documentElement.dataset.theme = theme;
  });

  test("axe finds nothing in any state, nor after choosing another one", async () => {
    render(
      <main style={{ padding: 16, background: "var(--tide-color-bg-card)" }}>
        <TabStates />
        <ManyTabs defaultValue="9" />
      </main>,
    );
    await expect.element(tab("월별").first()).toBeVisible();
    await expectAccessible(container);
    await tab("연도별 Year").first().click();
    await tab("링크").nth(1).click();
    await settle();
    await expectAccessible(container);
    // One that is pressed has another color behind it.
    await commands.holdMouse('[aria-label="Period horizontal"] > [role=tab]:first-child', true);
    await expectAccessible(container);
  });
});

describe("choosing", () => {
  test("a press shows the content of the tab, and `onValueChange` hears of it once", async () => {
    const onValueChange = vi.fn();
    render(<Views onValueChange={onValueChange} />);
    await expect.element(tab("One")).toHaveAttribute("aria-selected", "true");
    expect(shown()).toEqual(["content a"]);
    await tab("Second").click();
    await tab("Second").click();
    expect(shown()).toEqual(["content b"]);
    expect(chosen()).toBe("Second");
    expect(onValueChange.mock.calls).toEqual([["b"]]);
    await expect.element(page.getByRole("tabpanel", { name: "Second" })).toBeVisible();
  });

  test("arrow keys left and right choose at once, up and down scroll the page", async () => {
    render(
      <div style={{ height: 3000 }}>
        <Views />
      </div>,
    );
    await expect.element(tab("One")).toBeVisible();
    focusOn("One");
    await userEvent.keyboard("{ArrowRight}");
    expect([focused(), shown()]).toEqual(["Second", ["content b"]]);
    await userEvent.keyboard("{ArrowDown}");
    await expect.poll(() => window.scrollY).toBeGreaterThan(0);
    expect(focused()).toBe("Second");
    await userEvent.keyboard("{End}{ArrowRight}");
    expect([focused(), shown()]).toEqual(["One", ["content a"]]);
  });

  test("vertical: it says so, and up and down choose", async () => {
    const ui = (orientation: "horizontal" | "vertical") => <Views orientation={orientation} />;
    render(ui("vertical"));
    const list = page.getByRole("tablist", { name: "Views" });
    await expect.element(list).toHaveAttribute("aria-orientation", "vertical");
    expect(boxOf(tab("Second").element()).top).toBeGreaterThan(boxOf(tab("One").element()).top);
    expect(boxOf(container.querySelector("[role=tabpanel]")!).left).toBeGreaterThan(
      boxOf(tab("Three").element()).right,
    );
    focusOn("One");
    await userEvent.keyboard("{ArrowRight}");
    expect(chosen()).toBe("One");
    await userEvent.keyboard("{ArrowDown}");
    expect(chosen()).toBe("Second");
    render(ui("horizontal"));
    await expect.element(list).not.toHaveAttribute("aria-orientation");
    await userEvent.keyboard("{ArrowRight}");
    expect(chosen()).toBe("Three");
  });

  test("manual: arrow keys only move, Tab goes to the content, and back to the chosen tab", async () => {
    render(<Views activation="manual" />);
    await expect.element(tab("One")).toBeVisible();
    focusOn("One");
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    expect([focused(), chosen()]).toEqual(["Three", "One"]);
    await userEvent.keyboard(TAB);
    expect(focused()).toBe("content a");
    await userEvent.keyboard(SHIFT_TAB);
    expect(focused()).toBe("One");
    await userEvent.keyboard("{ArrowRight}{Enter}");
    expect(shown()).toEqual(["content b"]);
  });

  test("Tab goes past the panel to what can be used at its beginning", async () => {
    render(
      <Views>
        <TabsPanel value="a">
          <button type="button">Save</button>
        </TabsPanel>
      </Views>,
    );
    await expect.element(tab("One")).toBeVisible();
    focusOn("One");
    await settle();
    await userEvent.keyboard(TAB);
    expect(focused()).toBe("Save");
  });

  test("a disabled tab gets focus, says so, and is never chosen", async () => {
    const [onClick, onValueChange] = [vi.fn(), vi.fn()];
    render(
      <Views
        onValueChange={onValueChange}
        list={
          <>
            <TabsTab value="a">One</TabsTab>
            <TabsTab value="b" disabled onClick={onClick}>
              Second
            </TabsTab>
            <TabsTab value="c">Three</TabsTab>
          </>
        }
      />,
    );
    await expect.element(tab("Second")).toHaveAttribute("aria-disabled", "true");
    focusOn("One");
    await userEvent.keyboard("{ArrowRight}");
    expect([focused(), chosen()]).toEqual(["Second", "One"]);
    await userEvent.keyboard("{Enter} ");
    (tab("Second").element() as HTMLElement).click();
    expect(onClick).not.toHaveBeenCalled();
    await userEvent.keyboard("{ArrowRight}");
    expect(onValueChange.mock.calls).toEqual([["c"]]);
  });
});

describe("links", () => {
  const list = (props: { disabled?: boolean; onClick?: () => void } = {}) => (
    <>
      <TabsTab value="a" render={<a href="#a" />}>
        One
      </TabsTab>
      <TabsTab value="b" render={<a href="#b" />} {...props}>
        Second
      </TabsTab>
    </>
  );

  test("it is a tab and a link, and the keys open its address together with the tab", async () => {
    const problems = watchProblems();
    const onClick = vi.fn();
    render(<Views list={list({ onClick })} />);
    await expect.element(tab("Second")).toBeVisible();
    const link = tab("Second").element();
    expect(link.localName).toBe("a");
    expect(["type", "disabled"].filter((it) => link.hasAttribute(it))).toEqual([]);
    focusOn("One");
    await userEvent.keyboard("{ArrowRight}");
    expect([focused(), chosen(), location.hash]).toEqual(["Second", "Second", "#b"]);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(shown()).toEqual(["content b"]);
    await settle();
    expect(problems).toEqual([]);
  });

  test("Space presses it when arrow keys only move", async () => {
    render(<Views list={list()} activation="manual" />);
    await expect.element(tab("One")).toBeVisible();
    focusOn("One");
    await userEvent.keyboard("{ArrowRight}");
    expect([chosen(), location.hash]).toEqual(["One", ""]);
    await userEvent.keyboard(" ");
    expect([chosen(), location.hash]).toEqual(["Second", "#b"]);
  });

  test("a disabled one is a button without an address, and becomes a link again", async () => {
    const problems = watchProblems();
    render(<Views list={list({ disabled: true })} />);
    await expect.element(tab("Second")).toHaveAttribute("aria-disabled", "true");
    expect(tab("Second").element().localName).toBe("button");
    expect(tab("Second").element().hasAttribute("href")).toBe(false);
    render(<Views list={list()} />);
    await expect.poll(() => tab("Second").element().localName).toBe("a");
    await tab("Second").click();
    expect([chosen(), location.hash]).toEqual(["Second", "#b"]);
    await settle();
    expect(problems).toEqual([]);
  });

  test("an element that drops its props is reported", async () => {
    const problems = watchProblems();
    const Dropping = ({ children }: { children?: ReactNode }) => <a href="#x">{children}</a>;
    render(
      <Views
        list={
          <>
            <TabsTab value="a">One</TabsTab>
            <TabsTab value="b" render={<Dropping />}>
              Second
            </TabsTab>
          </>
        }
      />,
    );
    await expect.poll(() => problems.join()).toContain("<TabsTab render>");
  });
});

describe("content that does not show", () => {
  const Form = ({ keepMounted }: { keepMounted: boolean }) => (
    <form>
      <Views>
        <TabsPanel value="a" keepMounted={keepMounted}>
          <input name="shop" aria-label="Shop" />
        </TabsPanel>
        <TabsPanel value="b" keepMounted={keepMounted} style={{ display: "grid" }}>
          <input name="memo" defaultValue="none" aria-label="Memo" />
        </TabsPanel>
      </Views>
    </form>
  );
  const dataOf = () => [...new FormData(container.querySelector("form")!)];
  const shop = page.getByLabelText("Shop");

  test("without `keepMounted` it is gone, so a form does not send it and it starts anew", async () => {
    render(<Form keepMounted={false} />);
    await shop.fill("Corner");
    expect(dataOf()).toEqual([["shop", "Corner"]]);
    await tab("Second").click();
    expect(dataOf()).toEqual([["memo", "none"]]);
    await tab("One").click();
    await expect.element(shop).toHaveValue("");
  });

  test("with it, what was typed stays, and a form sends it", async () => {
    render(<Form keepMounted />);
    await shop.fill("Corner");
    await tab("Second").click();
    expect(dataOf()).toEqual([
      ["shop", "Corner"],
      ["memo", "none"],
    ]);
    // Hidden from everyone, also from the keyboard, and whatever `display` the product wants.
    expect(shop.element().checkVisibility()).toBe(false);
    await tab("One").click();
    await expect.element(shop).toHaveValue("Corner");
    expect(container.querySelector("[name=memo]")!.checkVisibility()).toBe(false);
  });
});

describe("a form with a mistake in content that does not show", () => {
  const sent = vi.fn();
  const Form = ({ children }: { children: ReactNode }) => (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        sent();
      }}
    >
      <Views defaultValue="b">
        <TabsPanel value="a" keepMounted>
          {children}
        </TabsPanel>
        <TabsPanel value="b">content b</TabsPanel>
      </Views>
      <Button type="submit">Save</Button>
    </form>
  );

  test("is not sent, and the tab with the mistake shows what it is", async () => {
    sent.mockClear();
    render(
      <Form>
        <Field label="Shop">
          <TextField required name="shop" />
        </Field>
      </Form>,
    );
    await page.getByRole("button", { name: "Save" }).click();
    await settle();
    expect(sent).not.toHaveBeenCalled();
    expect(shown()).toEqual(["content b"]);
    await tab("One").click();
    await expect.element(page.getByLabelText("Shop")).toHaveAttribute("aria-invalid", "true");
  });
});

describe("the value", () => {
  test("a product that does not take it keeps the tab, and Tab comes back to that", async () => {
    const onValueChange = vi.fn();
    render(<Views value="a" onValueChange={onValueChange} />);
    await tab("Second").click();
    focusOn("Second");
    await userEvent.keyboard("{ArrowRight}");
    await settle();
    expect(onValueChange.mock.calls).toEqual([["b"], ["c"]]);
    expect([focused(), chosen(), shown()]).toEqual(["Three", "One", ["content a"]]);
    expectMarkInPlace();
    expect(movesOf(findMark())).toEqual([]);
    await userEvent.keyboard(TAB);
    await userEvent.keyboard(SHIFT_TAB);
    expect(focused()).toBe("One");
  });

  test("the product can change it, and `onValueChange` does not hear of that", async () => {
    const onValueChange = vi.fn();
    render(<Views value="a" onValueChange={onValueChange} />);
    await expect.element(tab("One")).toHaveAttribute("aria-selected", "true");
    render(<Views value="c" onValueChange={onValueChange} />);
    await expect.element(tab("Three")).toHaveAttribute("aria-selected", "true");
    expect(shown()).toEqual(["content c"]);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  test("when the chosen tab goes away, none is chosen, Tab still gets there, and it is reported", async () => {
    const problems = watchProblems();
    const Some = ({ values }: { values: string[] }) => (
      <Tabs defaultValue="c">
        <TabsList aria-label="Views">
          {values.map((it) => (
            <TabsTab key={it} value={it}>
              {it}
            </TabsTab>
          ))}
        </TabsList>
        {values.map((it) => (
          <TabsPanel key={it} value={it}>{`content ${it}`}</TabsPanel>
        ))}
      </Tabs>
    );
    render(<Some values={["a", "b", "c"]} />);
    await expect.element(tab("c")).toHaveAttribute("aria-selected", "true");
    expect(problems).toEqual([]);
    render(<Some values={["a", "b"]} />);
    await expect.poll(() => problems.join()).toContain('no item has the value "c"');
    expect([chosen(), shown()]).toEqual(["", []]);
    expect((tab("a").element() as HTMLElement).tabIndex).toBe(0);
    await tab("b").click();
    expect(shown()).toEqual(["content b"]);
  });
});

describe("tabs inside of tabs", () => {
  test("the keys of the inner ones leave the outer ones alone", async () => {
    const problems = watchProblems();
    render(
      <Views>
        <TabsPanel value="a">
          <Tabs defaultValue="x">
            <TabsList aria-label="Inner">
              <TabsTab value="x">X</TabsTab>
              <TabsTab value="b">Y</TabsTab>
            </TabsList>
            <TabsPanel value="x">inner x</TabsPanel>
            <TabsPanel value="b">inner b</TabsPanel>
          </Tabs>
        </TabsPanel>
        <TabsPanel value="b">outer b</TabsPanel>
      </Views>,
    );
    await expect.element(tab("X")).toBeVisible();
    focusOn("X");
    await userEvent.keyboard("{ArrowRight}");
    expect(chosen()).toBe("One,Y");
    await userEvent.keyboard("{ArrowRight}{End}");
    expect(chosen()).toBe("One,Y");
    focusOn("One");
    await userEvent.keyboard("{ArrowRight}");
    expect([chosen(), shown()]).toEqual(["Second", ["outer b"]]);
    const ids = [...container.querySelectorAll("[id]")].map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(problems).toEqual([]);
  });
});

describe("the mark", () => {
  test("it is under the words of the chosen tab and does not slide in at first", async () => {
    render(<Views defaultValue="b" />);
    await expect.element(tab("Second")).toBeVisible();
    expect(movesOf(findMark())).toEqual([]);
    expectMarkInPlace();
  });

  test("it slides from the last tab to the next one", async () => {
    render(<Views />);
    await expect.element(tab("One")).toBeVisible();
    const from = boxOf(findMark());
    await choose("Three");
    const [move, ...others] = movesOf(markOf(tab("Three").element()));
    expect(others).toEqual([]);
    move!.pause();
    move!.currentTime = 0;
    const start = boxOf(findMark());
    expect(start.left).toBeCloseTo(from.left, 0);
    expect(start.width).toBeCloseTo(from.width, 0);
    expect(start.top).toBeCloseTo(from.top, 0);
    move!.finish();
    expectMarkInPlace();
    // Nothing is left on the tag.
    expect(findMark().hasAttribute("style")).toBe(false);
  });

  test("one that is still on its way goes on from where it is", async () => {
    render(<Views />);
    await expect.element(tab("One")).toBeVisible();
    await choose("Three");
    const [move] = movesOf(findMark());
    move!.pause();
    move!.currentTime = Number(move!.effect!.getComputedTiming().duration) / 2;
    const middle = boxOf(findMark());
    await choose("One");
    const [back] = movesOf(findMark());
    back!.pause();
    back!.currentTime = 0;
    expect(boxOf(findMark()).left).toBeCloseTo(middle.left, 0);
  });

  test("in a column it slides down", async () => {
    render(<Views orientation="vertical" />);
    await expect.element(tab("One")).toBeVisible();
    const from = boxOf(findMark());
    await choose("Three");
    const [move] = movesOf(findMark());
    move!.pause();
    move!.currentTime = 0;
    expect(boxOf(findMark()).top).toBeCloseTo(from.top, 0);
    move!.finish();
    const { top, bottom } = boxOf(tab("Three").element());
    expect(boxOf(findMark()).top).toBeGreaterThanOrEqual(top);
    expect(boxOf(findMark()).bottom).toBeLessThanOrEqual(bottom);
  });

  test("it does not slide for someone who asked for less motion", async () => {
    await commands.emulateMedia({ reducedMotion: "reduce" });
    render(<Views />);
    await expect.element(tab("One")).toBeVisible();
    await choose("Three");
    expect(movesOf(findMark())).toEqual([]);
    expectMarkInPlace();
  });

  test("it stays in place when tabs, letters or the screen change", async () => {
    const list = (first?: string) => (
      <>
        {first && <TabsTab value="new">{first}</TabsTab>}
        <TabsTab value="a">One</TabsTab>
        <TabsTab value="b">Second</TabsTab>
      </>
    );
    render(<Views defaultValue="b" list={list()} />);
    await expect.element(tab("Second")).toBeVisible();
    const before = boxOf(findMark()).left;
    render(<Views defaultValue="b" list={list("Added before")} />);
    await expect.element(tab("Added before")).toBeVisible();
    expect(boxOf(findMark()).left).toBeGreaterThan(before + 20);
    expectMarkInPlace();
    // As when a font arrives late.
    for (const it of container.querySelectorAll<HTMLElement>("[role=tab]"))
      it.style.fontFamily = "monospace";
    expectMarkInPlace();
    await page.viewport(320, 664);
    expectMarkInPlace();
    expect(movesOf(findMark())).toEqual([]);
  });
});

describe.each([390, 320])("more tabs than fit on %i pixels", (width) => {
  beforeEach(() => page.viewport(width, 664));

  const scroller = () => container.querySelector("[role=tablist]")!.parentElement!;
  function expectInSight(name: string) {
    const [box, around] = [boxOf(tab(name).element()), boxOf(scroller())];
    expect(box.left).toBeGreaterThanOrEqual(around.left - 0.5);
    expect(box.right).toBeLessThanOrEqual(around.right + 0.5);
  }

  test("the chosen tab is in sight at first, and the page does not move", async () => {
    render(
      <>
        <div style={{ height: 2000 }} />
        <ManyTabs defaultValue="9" />
      </>,
    );
    await expect.element(tab("9월")).toBeInTheDocument();
    await settle();
    expect(scroller().scrollWidth).toBeGreaterThan(scroller().clientWidth);
    expectInSight("9월");
    expect(window.scrollY).toBe(0);
    expect(document.documentElement.scrollWidth).toBe(width);
  });

  test.each(["automatic", "manual"] as const)(
    "%s: so is every tab that a key moves to",
    async (activation) => {
      render(<ManyTabs defaultValue="1" activation={activation} />);
      await expect.element(tab("1월")).toBeVisible();
      focusOn("1월");
      for (let month = 2; month <= 12; month++) {
        await userEvent.keyboard("{ArrowRight}");
        expect(focused()).toBe(`${month}월`);
        expectInSight(`${month}월`);
      }
      await userEvent.keyboard("{ArrowRight}");
      expectInSight("1월");
      await userEvent.keyboard("{ArrowLeft}");
      expectInSight("12월");
    },
  );

  test("and one that the product chooses, or that a narrower screen would push out", async () => {
    const Held = ({ value }: { value: string }) => <ManyTabs value={value} />;
    render(<Held value="1" />);
    await expect.element(tab("1월")).toBeVisible();
    render(<Held value="12" />);
    await expect.poll(() => chosen()).toBe("12월");
    expectInSight("12월");
    render(<Held value="5" />);
    await expect.poll(() => chosen()).toBe("5월");
    await page.viewport(280, 664);
    await settle();
    expectInSight("5월");
  });

  test("also when the text runs from right to left", async () => {
    render(
      <div dir="rtl">
        <ManyTabs defaultValue="9" />
      </div>,
    );
    await expect.element(tab("9월")).toBeInTheDocument();
    await settle();
    expectInSight("9월");
    focusOn("9월");
    await userEvent.keyboard("{ArrowLeft}");
    expect(focused()).toBe("10월");
    expectInSight("10월");
  });
});

describe("on the server", () => {
  test("the chosen tab, its mark and its content are there before any script, without styles", async () => {
    const html = await commands.renderOnServer("tabs");
    expect(html).not.toMatch(/style=|<style|<script/);
    container.innerHTML = html;
    const [first] = container.querySelectorAll("[role=tab]");
    expect(first!.getAttribute("aria-selected")).toBe("true");
    expect(markOf(first!).checkVisibility()).toBe(true);
    expect(boxOf(markOf(first!)).width).toBeGreaterThan(10);
    expect(shown()).toEqual(["month", "month"]);
    const problems = await hydrateFully(html, <TabStates />);
    await settle();
    expect(problems).toEqual([]);
    expect(movesOf(markOf(container.querySelector("[role=tab]")!))).toEqual([]);
    await tab("연도별 Year").first().click();
    expect(shown()).toEqual(["year", "month"]);
  });
});

test("<Activity>: the tab stays while it is hidden, keys work after, and nothing slides in", async () => {
  const problems = watchProblems();
  const ui = (mode: "visible" | "hidden", value?: string) => (
    <Activity mode={mode}>
      <Views {...(value !== undefined && { value })} />
    </Activity>
  );
  render(ui("visible"));
  await tab("Second").click();
  await expect.poll(() => movesOf(findMark())).toEqual([]);
  render(ui("hidden"));
  await expect.poll(() => shown()).toEqual([]);
  render(ui("visible"));
  await expect.poll(() => shown()).toEqual(["content b"]);
  expect(movesOf(findMark())).toEqual([]);
  focusOn("Second");
  await userEvent.keyboard("{ArrowRight}");
  expect(shown()).toEqual(["content c"]);
  await settle();
  expect(problems).toEqual([]);
});

test("<Activity>: a value that changes while it is hidden shows after", async () => {
  const ui = (mode: "visible" | "hidden", value: string) => (
    <Activity mode={mode}>
      <Views value={value} />
    </Activity>
  );
  render(ui("visible", "a"));
  await expect.poll(() => shown()).toEqual(["content a"]);
  render(ui("hidden", "a"));
  await expect.poll(() => shown()).toEqual([]);
  render(ui("hidden", "c"));
  render(ui("visible", "c"));
  await expect.poll(() => shown()).toEqual(["content c"]);
  expect(chosen()).toBe("Three");
  expectMarkInPlace();
});

test("in a shadow root the keys choose, and Tab goes to the content", async () => {
  const host = container.appendChild(document.createElement("div"));
  const shadow = host.attachShadow({ mode: "open" });
  const root = createRoot(shadow);
  try {
    root.render(<Views />);
    await expect.poll(() => chosen(shadow)).toBe("One");
    shadow.querySelector<HTMLElement>("[role=tab]")!.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(chosen(shadow)).toBe("Second");
    expect(shadow.querySelector("[role=tabpanel]")!.textContent).toBe("content b");
    await userEvent.keyboard(TAB);
    expect(shadow.activeElement?.textContent).toBe("content b");
  } finally {
    root.unmount();
  }
});

test("what a panel draws somewhere else does not move the tabs", async () => {
  // React hands events of a portal on to where it was drawn. The keys are heard on the tags.
  render(
    <Views>
      <TabsPanel value="a">
        {createPortal(
          <button type="button" data-testid="elsewhere">
            Elsewhere
          </button>,
          document.body,
        )}
      </TabsPanel>
    </Views>,
  );
  await page.getByTestId("elsewhere").click();
  await userEvent.keyboard("{ArrowRight}{End}");
  expect(chosen()).toBe("One");
});

test("props go to the tag that they are written for", async () => {
  const refs = {
    root: createRef<HTMLDivElement>(),
    list: createRef<HTMLDivElement>(),
    tab: createRef<HTMLButtonElement | HTMLAnchorElement>(),
    link: createRef<HTMLButtonElement | HTMLAnchorElement>(),
    panel: createRef<HTMLDivElement>(),
  };
  const onClick = vi.fn();
  function Page() {
    const [value, setValue] = useState("a");
    return (
      <Tabs ref={refs.root} value={value} onValueChange={setValue} className="mine" id="root">
        <TabsList ref={refs.list} aria-label="Views" className="list" style={{ marginTop: 7 }}>
          <TabsTab ref={refs.tab} value="a" className="tab" title="First" onClick={onClick}>
            One
          </TabsTab>
          <TabsTab ref={refs.link} value="b" render={<a href="#b" className="link" />}>
            Second
          </TabsTab>
        </TabsList>
        <TabsPanel ref={refs.panel} value={value} className="panel" data-testid="panel">
          {value}
        </TabsPanel>
      </Tabs>
    );
  }
  render(<Page />);
  await tab("One").click();
  expect(onClick).toHaveBeenCalledTimes(1);
  expect(refs.root.current).toBe(container.querySelector("#root.mine"));
  expect(refs.list.current).toBe(container.querySelector("[role=tablist]"));
  const outer = refs.list.current!.parentElement!;
  expect([outer.className.includes("list"), getComputedStyle(outer).marginTop]).toEqual([
    true,
    "7px",
  ]);
  expect(refs.tab.current).toBe(container.querySelector("button.tab[title=First]"));
  expect(refs.link.current).toBe(container.querySelector("a.link"));
  expect(refs.panel.current).toBe(container.querySelector(".panel[data-testid=panel]"));
  await tab("Second").click();
  expect(refs.panel.current!.textContent).toBe("b");
});

test.each([
  ["TabsList", <TabsList aria-label="Views">{null}</TabsList>],
  ["TabsTab", <TabsTab value="a">A</TabsTab>],
  ["TabsPanel", <TabsPanel value="a" />],
])("%s says when it is outside of <Tabs>", async (_name, ui) => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const errors: unknown[] = [];
  const root = createRoot(document.createElement("div"), {
    onUncaughtError: (error) => errors.push(error),
  });
  root.render(ui);
  await expect.poll(() => String(errors[0])).toContain("inside <Tabs>");
});

test("a list without a name is reported", async () => {
  const problems = watchProblems();
  render(
    <Tabs defaultValue="a">
      <TabsList>
        <TabsTab value="a">One</TabsTab>
      </TabsList>
      <TabsPanel value="a">content</TabsPanel>
    </Tabs>,
  );
  await expect.poll(() => problems.join()).toContain("no name for screen readers");
});
