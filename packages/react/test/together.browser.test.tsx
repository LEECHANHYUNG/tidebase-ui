import {
  Banner,
  Skeleton,
  SkeletonGroup,
  Tabs,
  TabsList,
  TabsPanel,
  TabsTab,
} from "@tidebase-ui/react";
import { type ReactNode, Suspense, startTransition, use, useState } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { expectAccessible } from "./axe.ts";
import { MainTabs } from "./fixture.tsx";
import { TAB } from "./keys.ts";
import { container, render } from "./render.tsx";

// What only goes wrong when a component is next to another one, or in it.

const wait = (time = 60) => new Promise((done) => setTimeout(done, time));
const said = () => document.querySelector("[data-tide-announcer]")?.textContent ?? "";
const alerts = () => [...document.querySelectorAll('[role="alert"]')].map((it) => it.textContent);
const tab = (name: string) => page.getByRole("tab", { name, exact: true });
const panel = () => container.querySelector<HTMLElement>("[role=tabpanel]:not([hidden])")!;
const chosen = () => container.querySelector('[role=tab][aria-selected="true"]')?.textContent;
const focused = () => document.activeElement as HTMLElement;

/** Presses with a key, because Safari gives a button no focus when the mouse presses it. */
async function closeByKey() {
  (page.getByRole("button", { name: "Close" }).element() as HTMLElement).focus();
  await userEvent.keyboard("{Enter}");
  await expect.poll(() => page.getByRole("button", { name: "Close" }).query()).toBe(null);
}

/** Everything that has had focus from now on. */
function watchFocus() {
  const seen: Element[] = [];
  const note = ({ target }: FocusEvent) => void seen.push(target as Element);
  document.addEventListener("focusin", note);
  stops.push(() => document.removeEventListener("focusin", note));
  return seen;
}
const stops: (() => void)[] = [];

beforeEach(() => {
  document.body.style.margin = "0";
});
afterEach(() => {
  for (const stop of stops.splice(0)) stop();
  document.body.removeAttribute("style");
  document.querySelector("[data-tide-announcer]")?.remove();
  window.scrollTo(0, 0);
});

const Months = ({
  children,
  between,
  onValueChange,
}: {
  children: ReactNode;
  between?: ReactNode;
  onValueChange?: (value: string) => void;
}) => (
  <Tabs defaultValue="b" onValueChange={onValueChange}>
    <TabsList aria-label="Months">
      <TabsTab value="a">A</TabsTab>
      <TabsTab value="b">B</TabsTab>
      <TabsTab value="c">C</TabsTab>
    </TabsList>
    {between}
    {["a", "b", "c"].map((value) => (
      <TabsPanel key={value} value={value}>
        {value === "b" ? children : value}
      </TabsPanel>
    ))}
  </Tabs>
);

describe("a banner that closes next to tabs", () => {
  const news = <Banner>News</Banner>;
  const cases: [string, ReactNode, ReactNode?][] = [
    ["alone in the content", news],
    [
      "before a field in the content",
      <>
        {news}
        <input aria-label="Shop" />
      </>,
    ],
    [
      "after a button at the beginning of the content",
      <>
        <button type="button">First</button>
        {news}
      </>,
    ],
    ["between the tabs and the content", "Content", news],
  ];

  test.each(cases)("%s: focus goes to the content, and past no tab", async (_name, ui, between) => {
    const onValueChange = vi.fn();
    render(
      <>
        {/* So far down that the browser would have to scroll to the tabs. */}
        <div style={{ height: 300 }}>Page</div>
        <Months between={between} onValueChange={onValueChange}>
          {ui}
        </Months>
        <div style={{ height: 1500 }} />
      </>,
    );
    await expect.element(tab("B")).toBeVisible();
    await wait();
    // The tabs are above the screen, and the banner is still on it.
    const top = page.getByRole("button", { name: "Close" }).element().getBoundingClientRect().top;
    window.scrollTo(0, top - 10);
    await wait();
    const place = panel().getBoundingClientRect().top;
    const button = page.getByRole("button", { name: "Close" }).element() as HTMLElement;
    const { height } = button.parentElement!.getBoundingClientRect();
    button.focus({ preventScroll: true });
    const seen = watchFocus();
    await userEvent.keyboard("{Enter}");
    await expect.poll(() => page.getByRole("button", { name: "Close" }).query()).toBe(null);
    await expect.poll(focused).toBe(panel());
    expect(seen.filter((it) => it.closest("[role=tablist]"))).toEqual([]);
    // The browser may scroll as far as what is gone was high, to keep the rest where it is.
    await wait();
    const moved = panel().getBoundingClientRect().top - place;
    expect(moved).toBeLessThanOrEqual(1);
    expect(moved).toBeGreaterThanOrEqual(-height - 20);
    await userEvent.keyboard("{ArrowRight}{ArrowDown}");
    await wait();
    expect(chosen()).toBe("B");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  test("the content can be reached with Tab again after that", async () => {
    function Content() {
      const [isOpen, setOpen] = useState(true);
      // The button goes away together with the banner, and only words are left.
      return (
        <>
          {isOpen && <button type="button">First</button>}
          <Banner open={isOpen} onOpenChange={setOpen}>
            News
          </Banner>
          Nothing new
        </>
      );
    }
    render(
      <Months>
        <Content />
      </Months>,
    );
    await expect.element(tab("B")).toBeVisible();
    await wait();
    expect(panel().hasAttribute("tabindex")).toBe(false);
    await closeByKey();
    await expect.poll(focused).toBe(panel());
    await wait();
    (tab("B").element() as HTMLElement).focus();
    await wait();
    await userEvent.keyboard(TAB);
    expect(focused()).toBe(panel());
  });
});

describe("content that is still loading", () => {
  function make() {
    let finish = () => {};
    const content = new Promise<string>((done) => {
      finish = () => done("Rice 8,500");
    });
    const Rows = () => (
      <>
        <input aria-label="Search" />
        <p>{use(content)}</p>
      </>
    );
    const ui = (
      <Suspense
        fallback={
          <SkeletonGroup>
            <Skeleton />
          </SkeletonGroup>
        }
      >
        <Rows />
      </Suspense>
    );
    return { ui, finish: () => finish() };
  }

  test("is told once, and then Tab goes to the first field in it", async () => {
    const { ui, finish } = make();
    render(
      <Tabs defaultValue="a">
        <TabsList aria-label="Months">
          <TabsTab value="a">A</TabsTab>
          <TabsTab value="b">B</TabsTab>
        </TabsList>
        <TabsPanel value="a">a</TabsPanel>
        <TabsPanel value="b">{ui}</TabsPanel>
      </Tabs>,
    );
    await expect.element(tab("A")).toBeVisible();
    (tab("A").element() as HTMLElement).focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect.poll(said).toBe("Loading");
    expect(chosen()).toBe("B");
    expect(focused().textContent).toBe("B");
    expect(panel().tabIndex).toBe(0);
    await expectAccessible(container);
    finish();
    await expect.element(page.getByText("Rice 8,500")).toBeVisible();
    await expect.poll(said).toBe("");
    expect(focused().textContent).toBe("B");
    await expect.poll(() => panel().hasAttribute("tabindex")).toBe(false);
    await userEvent.keyboard(TAB);
    expect(focused()).toBe(page.getByRole("textbox").element());
  });

  test("focus on the content stays there while that arrives", async () => {
    const { ui, finish } = make();
    render(<Months>{ui}</Months>);
    await expect.element(tab("B")).toBeVisible();
    await wait();
    panel().focus();
    startTransition(finish);
    await expect.element(page.getByText("Rice 8,500")).toBeVisible();
    await wait();
    expect(focused()).toBe(panel());
    await userEvent.keyboard(TAB);
    expect(focused()).toBe(page.getByRole("textbox").element());
  });

  test("in a tab that is kept but not chosen it is told only once that shows", async () => {
    render(
      <Tabs defaultValue="a">
        <TabsList aria-label="Months">
          <TabsTab value="a">A</TabsTab>
          <TabsTab value="b">B</TabsTab>
        </TabsList>
        <TabsPanel value="a">a</TabsPanel>
        <TabsPanel value="b" keepMounted>
          <SkeletonGroup>
            <Skeleton />
          </SkeletonGroup>
        </TabsPanel>
      </Tabs>,
    );
    await expect.element(tab("A")).toBeVisible();
    await wait(150);
    expect(said()).toBe("");
    await userEvent.click(tab("B"));
    await expect.poll(said).toBe("Loading");
  });
});

describe("a banner that appears on a screen with tabs at the bottom", () => {
  const Screen = ({ isLate, rows }: { isLate: boolean; rows: number }) => (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100dvh" }}>
      <main>
        {Array.from({ length: rows }, (_, index) => `row ${index + 1}`).map((name) => (
          <p key={name} style={{ height: 40, margin: 0 }}>
            <a href={`#${name}`}>{name}</a>
          </p>
        ))}
        {isLate && <Banner tone="danger">Not saved</Banner>}
      </main>
      <MainTabs />
    </div>
  );
  const nav = () => container.querySelector("nav")!;

  test.each([
    ["a short page", 3],
    ["a long page", 40],
  ])("%s: the bar stays where it is, and covers no part of it at the end", async (_name, rows) => {
    render(<Screen isLate={false} rows={rows} />);
    await expect.element(page.getByRole("navigation")).toBeVisible();
    await wait();
    const { top, bottom } = nav().getBoundingClientRect();
    const link = nav().querySelector("a")!;
    link.focus({ preventScroll: true });
    render(<Screen isLate rows={rows} />);
    await expect.poll(alerts).toEqual(["Important Not saved"]);
    expect(focused()).toBe(link);
    expect(nav().getBoundingClientRect().top).toBeCloseTo(top, 0);
    expect(nav().getBoundingClientRect().bottom).toBeCloseTo(bottom, 0);
    window.scrollTo(0, document.documentElement.scrollHeight);
    await wait();
    const banner = page.getByRole("alert").element().parentElement!;
    expect(banner.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      nav().querySelector("ul")!.getBoundingClientRect().top,
    );
    await expectAccessible(container);
  });

  test("the browser scrolls the button that closes it above the bar", async () => {
    render(<Screen isLate={false} rows={40} />);
    await expect.element(page.getByRole("navigation")).toBeVisible();
    await wait();
    render(<Screen isLate rows={40} />);
    await expect.poll(alerts).toHaveLength(1);
    const close = page.getByRole("button", { name: "Close" }).element() as HTMLElement;
    close.focus();
    await wait();
    expect(close.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      nav().querySelector("ul")!.getBoundingClientRect().top,
    );
    const { scrollY } = window;
    const seen = watchFocus();
    await userEvent.keyboard("{Enter}");
    await expect.poll(() => page.getByRole("button", { name: "Close" }).query()).toBe(null);
    await wait();
    expect(focused().localName).not.toBe("body");
    // Nothing that a second Enter would press.
    expect(seen.filter((it) => it.matches("a, button"))).toEqual([]);
    expect(Math.abs(window.scrollY - scrollY)).toBeLessThanOrEqual(80);
  });
});
