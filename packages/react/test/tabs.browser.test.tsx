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
import {
  Activity,
  createRef,
  type ReactNode,
  Suspense,
  startTransition,
  use,
  useState,
} from "react";
import { createPortal, flushSync } from "react-dom";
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

/** Writes down what `read` returns on every frame, without what comes twice in a row. */
function watchFrames(read: () => string) {
  const seen = [read()];
  let frame = requestAnimationFrame(function look() {
    if (seen.at(-1) !== read()) seen.push(read());
    frame = requestAnimationFrame(look);
  });
  return () => {
    cancelAnimationFrame(frame);
    return seen;
  };
}
/** Content that has to be waited for, such as what a server is still sending. */
function createSlow(text: string) {
  let arrive!: () => void;
  const content = new Promise<string>((done) => {
    arrive = () => done(text);
  });
  return { Slow: () => use(content), arrive };
}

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
    // Without a tag to look at, it could still be on its way, so this takes a second.
    await expect.poll(() => problems.join(), { timeout: 3000 }).toContain("<TabsTab render>");
  });

  test("a press chooses the tab, then runs `onClick` of React, and then opens the address", async () => {
    const log: string[] = [];
    const say = (what: string) => log.push(`${what}: ${chosen()} ${location.hash}`);
    render(
      <Views
        onValueChange={(value) => say(`onValueChange ${value}`)}
        list={list({ onClick: () => say("onClick") })}
      />,
    );
    await expect.element(tab("Second")).toBeVisible();
    const onHash = () => say("hashchange");
    window.addEventListener("hashchange", onHash, { once: true });
    focusOn("One");
    await userEvent.keyboard("{ArrowRight}");
    await expect.poll(() => log.length).toBe(3);
    expect(log.map((it) => it.split(":")[0])).toEqual(["onValueChange b", "onClick", "hashchange"]);
    expect(log[1]).toMatch(/ $/);
  });

  test("`onClick` can keep the address closed, but the tab is chosen by then", async () => {
    const onValueChange = vi.fn();
    render(
      <Views
        onValueChange={onValueChange}
        list={
          <>
            <TabsTab value="a">One</TabsTab>
            <TabsTab value="b" render={<a href="#b" />} onClick={(event) => event.preventDefault()}>
              Second
            </TabsTab>
          </>
        }
      />,
    );
    await tab("Second").click();
    expect(location.hash).toBe("");
    expect([chosen(), onValueChange.mock.calls]).toEqual(["Second", [["b"]]]);
  });

  test("one that is drawn anew as another tag can still be chosen and opened", async () => {
    const problems = watchProblems();
    const ui = (key: string) => (
      <Views
        list={
          <>
            <TabsTab value="a">One</TabsTab>
            <TabsTab value="b" render={<a key={key} href={`#${key}`} />}>
              Second
            </TabsTab>
            <TabsTab value="c">Three</TabsTab>
          </>
        }
      />
    );
    render(ui("first"));
    await expect.element(tab("Second")).toBeVisible();
    const before = tab("Second").element();
    const pressed = vi.fn();
    before.addEventListener("click", pressed);
    render(ui("next"));
    await expect.poll(() => tab("Second").element()).not.toBe(before);
    focusOn("One");
    const seen: unknown[] = [];
    for (let times = 0; times < 4; times++) {
      await userEvent.keyboard("{ArrowRight}");
      seen.push([focused(), chosen()].join());
    }
    expect(seen).toEqual(["Second,Second", "Three,Three", "One,One", "Second,Second"]);
    expect(location.hash).toBe("#next");
    expect(pressed).not.toHaveBeenCalled();
    await settle();
    expect(problems).toEqual([]);
  });

  test("also when only the link of the product knows that it has another tag now", async () => {
    let change!: () => void;
    function Link(props: object) {
      const [count, setCount] = useState(0);
      change = () => setCount(count + 1);
      return <a key={count} href={`#link-${count}`} {...props} />;
    }
    render(
      <Views
        list={
          <>
            <TabsTab value="a">One</TabsTab>
            <TabsTab value="b" render={<Link />}>
              Second
            </TabsTab>
          </>
        }
      />,
    );
    await expect.element(tab("Second")).toBeVisible();
    const before = tab("Second").element();
    change();
    await expect.poll(() => tab("Second").element()).not.toBe(before);
    focusOn("One");
    await userEvent.keyboard("{ArrowRight}");
    expect([focused(), chosen(), location.hash]).toEqual(["Second", "Second", "#link-1"]);
  });
});

describe("a product that takes a while", () => {
  const WaitingOutside = ({ slow, keepMounted }: { slow: ReactNode; keepMounted?: boolean }) => (
    <Views>
      <TabsPanel value="a">content a</TabsPanel>
      <Suspense fallback={<p>waiting</p>}>
        <TabsPanel value="b" keepMounted={keepMounted}>
          {slow}
        </TabsPanel>
      </Suspense>
      <TabsPanel value="c">content c</TabsPanel>
    </Views>
  );

  /** Changes `value` in a transition, as a router does. */
  function Late({ children, onAsk }: { children: ReactNode; onAsk?: (value: string) => void }) {
    const [value, setValue] = useState("a");
    return (
      <Views
        value={value}
        onValueChange={(next) => {
          onAsk?.(next);
          startTransition(() => setValue(next));
        }}
      >
        {children}
      </Views>
    );
  }

  test.each([
    ["with a <Suspense> around all of it", true],
    ["without one", false],
  ])("%s, the last content and focus stay until the next one is there", async (_name, isInside) => {
    const { Slow, arrive } = createSlow("content b");
    const ui = (
      <Late>
        <TabsPanel value="a">content a</TabsPanel>
        <TabsPanel value="b">
          <Slow />
        </TabsPanel>
      </Late>
    );
    render(isInside ? <Suspense fallback={<p>waiting</p>}>{ui}</Suspense> : ui);
    await expect.element(tab("One")).toBeVisible();
    focusOn("One");
    const stop = watchFrames(() => `${focused()}: ${shown().join()}`);
    await userEvent.keyboard("{ArrowRight}");
    await settle();
    expect(container.textContent).not.toContain("waiting");
    arrive();
    await expect.poll(() => shown()).toEqual(["content b"]);
    await settle();
    expect(stop()).toEqual(["One: content a", "Second: content a", "Second: content b"]);
    expect(chosen()).toBe("Second");
  });

  test("going back before it has answered goes back to the tab that has focus", async () => {
    const { Slow, arrive } = createSlow("content b");
    const onAsk = vi.fn();
    render(
      <Late onAsk={onAsk}>
        <TabsPanel value="a">content a</TabsPanel>
        <TabsPanel value="b">
          <Slow />
        </TabsPanel>
      </Late>,
    );
    await expect.element(tab("One")).toBeVisible();
    focusOn("One");
    await userEvent.keyboard("{ArrowRight}{ArrowLeft}");
    arrive();
    await settle();
    expect([focused(), chosen(), shown()]).toEqual(["One", "One", ["content a"]]);
    expect(onAsk.mock.calls).toEqual([["b"], ["a"]]);
    await userEvent.keyboard("{ArrowRight}");
    await expect.poll(() => shown()).toEqual(["content b"]);
  });

  test("a <Suspense> around one panel stops waiting when another tab is chosen", async () => {
    const { Slow, arrive } = createSlow("content b");
    render(<WaitingOutside slow={<Slow />} />);
    await tab("Second").click();
    await expect.element(page.getByText("waiting")).toBeVisible();
    await tab("Three").click();
    await expect.poll(() => shown()).toEqual(["content c"]);
    expect(page.getByText("waiting").query()?.checkVisibility() ?? false).toBe(false);
    arrive();
    await settle();
    expect(shown()).toEqual(["content c"]);
    await tab("Second").click();
    await expect.poll(() => shown()).toEqual(["content b"]);
  });

  test("content that is kept and arrives after another tab was chosen stays hidden", async () => {
    const { Slow, arrive } = createSlow("content b");
    render(<WaitingOutside slow={<Slow />} keepMounted />);
    await tab("Second").click();
    await tab("Three").click();
    await expect.poll(() => shown()).toEqual(["content c"]);
    arrive();
    await expect.poll(() => container.textContent).toContain("content b");
    await settle();
    expect(shown()).toEqual(["content c"]);
    await tab("Second").click();
    await expect.poll(() => shown()).toEqual(["content b"]);
  });
});

describe("focus", () => {
  test("a dialog that begins with tabs opens with focus on the chosen one, and its keys work", async () => {
    render(
      <dialog>
        <Views defaultValue="b" />
      </dialog>,
    );
    await expect.poll(() => container.querySelector("dialog")).not.toBe(null);
    await settle();
    container.querySelector("dialog")!.showModal();
    expect(focused()).toBe("Second");
    await userEvent.keyboard("{ArrowRight}");
    expect([focused(), chosen()]).toEqual(["Three", "Three"]);
  });

  test("a dialog scrolls to the chosen tab when that gets focus", async () => {
    const months = Array.from({ length: 24 }, (_, index) => `${index + 1}월`);
    render(
      <dialog style={{ height: 300 }}>
        <Tabs defaultValue="20월" orientation="vertical">
          <TabsList aria-label="Months">
            {months.map((it) => (
              <TabsTab key={it} value={it}>
                {it}
              </TabsTab>
            ))}
          </TabsList>
          <TabsPanel value="20월">content</TabsPanel>
        </Tabs>
      </dialog>,
    );
    await expect.poll(() => container.querySelector("dialog")).not.toBe(null);
    await settle();
    const dialog = container.querySelector("dialog")!;
    dialog.showModal();
    await settle();
    expect(focused()).toBe("20월");
    const [box, around] = [boxOf(tab("20월").element()), boxOf(dialog)];
    expect(box.top).toBeGreaterThanOrEqual(around.top);
    expect(box.bottom).toBeLessThanOrEqual(around.bottom);
  });

  test("Tab does not stop at what scrolls", async () => {
    render(
      <>
        <button type="button">Before</button>
        <ManyTabs defaultValue="9" />
      </>,
    );
    await expect.element(tab("9월")).toBeInTheDocument();
    await settle();
    (page.getByRole("button", { name: "Before" }).element() as HTMLElement).focus();
    const seen: unknown[] = [];
    for (const key of [TAB, TAB, SHIFT_TAB, SHIFT_TAB]) {
      await userEvent.keyboard(key);
      seen.push(focused());
    }
    expect(seen).toEqual(["9월", "9월에 쓴 돈", "9월", "Before"]);
  });

  test("a press on the empty place beside the tabs does not leave focus on a tag without a name", async () => {
    render(<Views />);
    await expect.element(tab("Three")).toBeVisible();
    const { right, top, height } = boxOf(tab("Three").element());
    expect(right).toBeLessThan(380);
    await userEvent.click(page.getByRole("tablist"), {
      position: { x: 385, y: height / 2 },
    });
    expect(top).toBeGreaterThanOrEqual(0);
    expect(["One", document.body.textContent]).toContain(focused());
  });
});

describe("a press while the chosen tab is far away", () => {
  const values = (length: number) => Array.from({ length }, (_, index) => `${index + 1}`);
  const Rows = ({ orientation }: { orientation: "horizontal" | "vertical" }) => (
    <Tabs defaultValue="1" orientation={orientation}>
      <TabsList aria-label="Rows">
        {values(24).map((it) => (
          <TabsTab key={it} value={it}>{`row ${it}`}</TabsTab>
        ))}
      </TabsList>
      {values(24).map((it) => (
        <TabsPanel key={it} value={it}>{`content ${it}`}</TabsPanel>
      ))}
    </Tabs>
  );
  const scroller = () => container.querySelector("[role=tablist]")!.parentElement!;
  /** How far the page and the row are scrolled. */
  const places = () => [Math.round(window.scrollY), Math.round(scroller().scrollLeft)];
  /** Scrolls until only `part` pixels of the tab are inside at the end. */
  async function cutOff(name: string, orientation: string, part: number) {
    const box = boxOf(tab(name).element());
    if (orientation === "vertical") window.scrollBy(0, box.top + part - window.innerHeight);
    else scroller().scrollLeft += box.left + part - boxOf(scroller()).right;
    await settle();
    return boxOf(tab(name).element());
  }
  afterEach(() => window.scrollTo(0, 0));

  test.each([
    ["horizontal", false],
    ["horizontal", true],
    ["vertical", false],
    ["vertical", true],
  ] as const)(
    "beside the round corner of a tab nothing moves, %s, after keys: %s",
    async (orientation, afterKeys) => {
      render(<Rows orientation={orientation} />);
      await expect.element(tab("row 1")).toBeVisible();
      await settle();
      if (afterKeys) await userEvent.keyboard(TAB);
      const { left, top } = await cutOff("row 21", orientation, 30);
      const before = places();
      expect(Math.max(...before)).toBeGreaterThan(100);
      const corner = document.elementFromPoint(left + 0.5, top + 0.5);
      expect(corner?.closest("[role=tab]") ?? null).toBe(null);
      await commands.pressAt(left + 0.5, top + 0.5);
      await settle();
      expect(places()).toEqual(before);
      expect(chosen()).toBe("row 1");
      // Focus is on the tab for Tab all the same, so the keys go on from there.
      expect(focused()).toBe("row 1");
      await userEvent.keyboard(orientation === "vertical" ? "{ArrowDown}" : "{ArrowRight}");
      expect([focused(), chosen()]).toEqual(["row 2", "row 2"]);
      await settle();
      const box = boxOf(tab("row 2").element());
      expect(Math.min(box.left, box.top)).toBeGreaterThanOrEqual(0);
    },
  );

  test.each([
    ["horizontal", false],
    ["horizontal", true],
    ["vertical", false],
    ["vertical", true],
  ] as const)(
    "a tab that is only partly on the screen is chosen, %s, focus as in Safari: %s",
    async (orientation, isSafari) => {
      render(<Rows orientation={orientation} />);
      await expect.element(tab("row 1")).toBeVisible();
      await settle();
      // Safari on a Mac gives focus to what is around a button that is pressed.
      const giveFocus = (event: Event) => {
        event.preventDefault();
        scroller().focus({ preventScroll: true });
      };
      if (isSafari) scroller().addEventListener("mousedown", giveFocus);
      await userEvent.keyboard(TAB);
      const { left, right, top, bottom } = await cutOff("row 21", orientation, 16);
      const before = places();
      const pressed: unknown[] = [];
      tab("row 21")
        .element()
        .addEventListener("mouseup", () => pressed.push(places()));
      if (orientation === "vertical") await commands.pressAt((left + right) / 2, top + 10);
      else await commands.pressAt(left + 10, (top + bottom) / 2);
      // Nothing has moved until the press was over.
      expect(pressed).toEqual([before]);
      expect(chosen()).toBe("row 21");
      if (isSafari) expect(focused()).toBe("row 21");
    },
  );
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

describe("a row that the user has scrolled", () => {
  const scroller = () => container.querySelector("[role=tablist]")!.parentElement!;
  const Months = ({ first = "1월", value = "1" }: { first?: string; value?: string }) => (
    <Tabs value={value}>
      <TabsList aria-label="Months">
        {Array.from({ length: 12 }, (_, index) => `${index + 1}`).map((month) => (
          <TabsTab key={month} value={month}>
            {month === "1" ? first : `${month}월`}
          </TabsTab>
        ))}
      </TabsList>
      <TabsPanel value={value}>content</TabsPanel>
    </Tabs>
  );
  const isInSight = (name: string) => {
    const [box, around] = [boxOf(tab(name).element()), boxOf(scroller())];
    return box.left >= around.left - 0.5 && box.right <= around.right + 0.5;
  };

  test.each([
    ["", false],
    [", also with focus on the chosen tab", true],
  ])("stays there when a name changes, until another tab is chosen%s", async (_name, hasFocus) => {
    const ui = (props: { first?: string; value?: string }) => (
      <>
        <button type="button">Before</button>
        <Months {...props} />
      </>
    );
    render(ui({}));
    await expect.element(tab("1월")).toBeVisible();
    (page.getByRole("button", { name: "Before" }).element() as HTMLElement).focus();
    if (hasFocus) await userEvent.keyboard(TAB);
    expect(focused()).toBe(hasFocus ? "1월" : "Before");
    await settle();
    scroller().scrollLeft = 300;
    await settle();
    const before = scroller().scrollLeft;
    expect(before).toBeGreaterThan(100);
    render(ui({ first: "1월 (12)" }));
    await expect.element(tab("1월 (12)")).toBeInTheDocument();
    await settle();
    expect(scroller().scrollLeft).toBe(before);
    (document.activeElement as HTMLElement).blur();
    render(ui({ value: "2" }));
    await expect.poll(() => isInSight("2월")).toBe(true);
    // From here on it is kept in sight again.
    render(ui({ value: "2", first: "A much longer name than any other one has here" }));
    await expect
      .poll(() => tab("A much longer name than any other one has here").query())
      .toBeTruthy();
    await settle();
    expect(isInSight("2월")).toBe(true);
  });

  test("stays there when a name changes in the same frame", async () => {
    render(<Months />);
    await expect.element(tab("1월")).toBeVisible();
    await document.fonts.ready;
    await settle();
    // At once, so the browser cannot tell of the scrolling before the row has another size.
    flushSync(() => {
      scroller().scrollLeft = 150;
      render(<Months first="1월 (12)" />);
    });
    expect(scroller().scrollLeft).toBe(150);
    await settle();
    expect(scroller().scrollLeft).toBe(150);
  });

  test("shorter names or a wider screen move it too, but that is not the user", async () => {
    render(<Months value="12" first="A long name for a month" />);
    await expect.element(tab("12월")).toBeInTheDocument();
    await document.fonts.ready;
    await settle();
    const start = scroller().scrollLeft;
    render(<Months value="12" />);
    await settle();
    await page.viewport(500, 664);
    await settle();
    expect(scroller().scrollLeft).toBeLessThan(start);
    expect(isInSight("12월")).toBe(true);
    await page.viewport(390, 664);
    render(<Months value="12" first="A long name for a month" />);
    await settle();
    expect(isInSight("12월")).toBe(true);
  });

  test.each([
    ["6", "end", 9999],
    ["12", "start", 0],
  ])(
    "a phone that is turned and turned back shows tab %s again, from the %s",
    async (value, _side, left) => {
      await page.viewport(200, 664);
      render(<Months value={value} />);
      await expect.element(tab(`${value}월`)).toBeInTheDocument();
      await document.fonts.ready;
      await settle();
      scroller().scrollLeft = left;
      await settle();
      expect(isInSight(`${value}월`)).toBe(false);
      await page.viewport(1000, 664);
      await settle();
      expect(scroller().scrollWidth).toBe(scroller().clientWidth);
      await page.viewport(200, 664);
      await settle();
      expect(isInSight(`${value}월`)).toBe(true);
    },
  );

  test("stays there on a screen that shows only a part of the chosen tab", async () => {
    const name = "A long name for a month";
    render(<Months first={name} />);
    await expect.element(tab(name)).toBeVisible();
    await document.fonts.ready;
    await settle();
    scroller().scrollLeft = 9999;
    await settle();
    // Wider than the row is now, so the tab can never be in sight as a whole.
    await page.viewport(120, 664);
    await settle();
    expect(boxOf(tab(name).element()).width).toBeGreaterThan(boxOf(scroller()).width);
    expect(isInSight(name)).toBe(false);
    expect(scroller().scrollLeft).toBeGreaterThan(300);
  });

  describe("in a panel that was hidden for a while", () => {
    const Page = ({
      view = "months",
      ...props
    }: { view?: string } & Parameters<typeof Months>[0]) => (
      <Tabs value={view}>
        <TabsList aria-label="Pages">
          <TabsTab value="months">Months</TabsTab>
          <TabsTab value="other">Other</TabsTab>
        </TabsList>
        <TabsPanel value="months" keepMounted>
          <Months {...props} />
        </TabsPanel>
        <TabsPanel value="other">other</TabsPanel>
      </Tabs>
    );
    const row = () => container.querySelector("[role=tablist][aria-label=Months]")!.parentElement!;
    const isShown = (name: string) => {
      const [box, around] = [boxOf(tab(name).element()), boxOf(row())];
      return box.width > 0 && box.left >= around.left - 0.5 && box.right <= around.right + 0.5;
    };
    const start = async (props: Parameters<typeof Months>[0]) => {
      render(<Page {...props} />);
      await expect.element(tab(`${props.value}월`)).toBeInTheDocument();
      await document.fonts.ready;
      await settle();
    };
    const hide = async (props: Parameters<typeof Months>[0]) => {
      render(<Page view="other" {...props} />);
      await expect.poll(() => row().clientWidth).toBe(0);
      await settle();
    };

    test("the chosen tab is in sight on a screen that got narrower", async () => {
      await page.viewport(500, 664);
      await start({ value: "12" });
      expect(isShown("12월")).toBe(true);
      await hide({ value: "12" });
      await page.viewport(390, 664);
      await settle();
      render(<Page value="12" />);
      await settle();
      expect(isShown("12월")).toBe(true);
    });

    test("so is one that the product chose meanwhile", async () => {
      await start({ value: "12" });
      await hide({ value: "12" });
      await hide({ value: "1" });
      render(<Page value="1" />);
      await settle();
      expect(isShown("1월")).toBe(true);
    });

    test("so it is when a name got longer meanwhile", async () => {
      const first = "A long name for a month";
      await start({ value: "12" });
      await hide({ value: "12" });
      await hide({ value: "12", first });
      render(<Page value="12" first={first} />);
      await settle();
      expect(isShown("12월")).toBe(true);
    });

    test("the row is where the user left it, also when a name changes after", async () => {
      await start({ value: "1" });
      row().scrollLeft = 150;
      await settle();
      expect(isShown("1월")).toBe(false);
      await hide({ value: "1" });
      render(<Page value="1" />);
      await settle();
      expect(row().scrollLeft).toBe(150);
      render(<Page value="1" first="1월 (12)" />);
      await settle();
      expect(row().scrollLeft).toBe(150);
    });
  });

  test("a narrower screen does not push the chosen tab out", async () => {
    render(<Months value="5" />);
    await expect.element(tab("5월")).toBeVisible();
    await settle();
    // Wide enough to hold it without scrolling, and then too narrow for that.
    expect(scroller().scrollLeft).toBe(0);
    const { right } = boxOf(tab("5월").element());
    expect(right).toBeGreaterThan(210);
    await page.viewport(200, 664);
    await settle();
    expect(isInSight("5월")).toBe(true);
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

test("<Activity>: a form sends the content of the tab that the product chose while it was hidden", async () => {
  const ui = (mode: "visible" | "hidden", value: string) => (
    <form>
      <Activity mode={mode}>
        <Views value={value}>
          {["a", "b"].map((it) => (
            <TabsPanel key={it} value={it}>
              <input name="memo" aria-label="Memo" defaultValue={`memo ${it}`} />
            </TabsPanel>
          ))}
        </Views>
      </Activity>
    </form>
  );
  const memos = () => new FormData(container.querySelector("form")!).getAll("memo");
  render(ui("visible", "a"));
  await expect.poll(memos).toEqual(["memo a"]);
  render(ui("hidden", "a"));
  await expect.poll(() => shown()).toEqual([]);
  render(ui("hidden", "b"));
  await expect.poll(memos).toEqual(["memo b"]);
  const stop = watchFrames(() =>
    [...container.querySelectorAll("input")]
      .filter((it) => it.checkVisibility())
      .map((it) => `${chosen()}: ${it.value}`)
      .join(),
  );
  render(ui("visible", "b"));
  await expect.poll(() => container.querySelector("input")?.checkVisibility()).toBe(true);
  await settle();
  expect(stop()).toEqual(["", "Second: memo b"]);
});

test("<Activity>: the tab that the product chose while it was hidden shows from the start", async () => {
  const ui = (mode: "visible" | "hidden", value: string) => (
    <Activity mode={mode}>
      <Views value={value} />
    </Activity>
  );
  render(ui("visible", "a"));
  await expect.poll(() => chosen()).toBe("One");
  const list = tab("One").element().closest("[role=tablist]")!;
  render(ui("hidden", "b"));
  await expect.poll(() => list.checkVisibility()).toBe(false);
  const seen: string[] = [];
  // Runs right after React has changed the page, and before the browser can paint.
  const observer = new MutationObserver(() => {
    if (list.checkVisibility()) seen.push(`${chosen()}: ${shown().join()}`);
  });
  observer.observe(container, { attributes: true, childList: true, subtree: true });
  render(ui("visible", "b"));
  await expect.poll(() => list.checkVisibility()).toBe(true);
  await settle();
  observer.disconnect();
  expect([...new Set(seen)]).toEqual(["Second: content b"]);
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
