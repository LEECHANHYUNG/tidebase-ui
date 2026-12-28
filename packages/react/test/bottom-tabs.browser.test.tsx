import { BottomTabs, BottomTabsItem, Card, ListItem, ListItemGroup } from "@tidebase-ui/react";
import { Plus } from "lucide-react";
import { Activity, createRef, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
// How high the bar is depends on the font.
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import { expectAccessible } from "./axe.ts";
import { MainTabs } from "./fixture.tsx";
import { SHIFT_TAB, TAB } from "./keys.ts";
import { container, hydrateFully, render, watchProblems } from "./render.tsx";

const link = (name: string) => page.getByRole("link", { name, exact: true });
const nav = () => container.querySelector("nav")!;
const bar = () => container.querySelector("nav > ul")!;
const boxOf = (element: Element) => element.getBoundingClientRect();
const settle = () => new Promise((done) => setTimeout(done, 60));

/** A screen as the docs say to build it. */
const Screen = ({ rows, children = <MainTabs /> }: { rows: number; children?: ReactNode }) => (
  <div style={{ display: "flex", flexDirection: "column", minHeight: "100dvh" }}>
    <main>
      {Array.from({ length: rows }, (_, index) => `row ${index + 1}`).map((name) => (
        <p key={name} style={{ height: 40, margin: 0 }}>
          <a href={`#${name}`}>{name}</a>
        </p>
      ))}
    </main>
    {children}
  </div>
);

beforeEach(async () => {
  document.body.style.margin = "0";
  await page.viewport(390, 664);
});
afterEach(() => {
  document.body.removeAttribute("style");
  document.documentElement.removeAttribute("style");
  delete document.documentElement.dataset.theme;
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  window.scrollTo(0, 0);
});

describe.each(["light", "dark"])("accessibility, %s", (theme) => {
  test("axe finds nothing, at rest and while one is pressed", async () => {
    document.documentElement.dataset.theme = theme;
    render(<MainTabs />);
    await expect.element(link("내역")).toBeVisible();
    await expectAccessible(container);
    for (const index of [1, 2]) {
      await commands.holdMouse(`li:nth-child(${index}) > a`, true);
      await expectAccessible(container);
      await commands.releaseMouse();
      history.replaceState(null, "", location.pathname + location.search);
    }
  });
});

describe("what it says", () => {
  test("links in a navigation, and only the current screen is `aria-current`", async () => {
    render(<MainTabs aria-label="Main" />);
    await expect.element(page.getByRole("navigation", { name: "Main" })).toBeVisible();
    expect(container.querySelectorAll("nav > ul[role=list] > li > a[href]")).toHaveLength(3);
    expect(
      [...container.querySelectorAll("[aria-current]")].map((it) => [
        it.textContent,
        it.getAttribute("aria-current"),
      ]),
    ).toEqual([["내역", "page"]]);
    // The name says it all.
    expect(container.querySelectorAll("svg:not([aria-hidden=true])")).toHaveLength(0);
    expect(container.querySelectorAll("[role=tab], [role=tablist]")).toHaveLength(0);
  });

  test("Tab goes through all of them, Enter opens one, and arrow keys do nothing", async () => {
    render(
      <>
        <a href="#before">Before</a>
        <MainTabs />
      </>,
    );
    await expect.element(link("요약")).toBeVisible();
    (link("Before").element() as HTMLElement).focus();
    for (const name of ["요약", "내역", "추가"]) {
      await userEvent.keyboard(TAB);
      expect(document.activeElement?.textContent).toBe(name);
    }
    await userEvent.keyboard("{ArrowLeft}{ArrowRight}{Home}");
    expect(document.activeElement?.textContent).toBe("추가");
    await userEvent.keyboard(SHIFT_TAB);
    await userEvent.keyboard("{Enter}");
    expect(decodeURIComponent(location.hash)).toBe("#내역");
  });
});

describe("looks", () => {
  test("as in the design: 16 pixels from the edges, equal widths, and room for a finger", async () => {
    render(<Screen rows={1} />);
    await expect.element(link("내역")).toBeVisible();
    const { left, right, bottom, height } = boxOf(bar());
    expect({ left, right, bottom }).toEqual({ left: 16, right: 374, bottom: 648 });
    expect(height).toBeCloseTo(71, 0);
    const links = [...container.querySelectorAll("nav a")].map(boxOf);
    for (const it of links) {
      expect(it.height).toBeGreaterThanOrEqual(54);
      expect(it.width).toBeCloseTo(links[0]!.width, 1);
    }
    const [current, other] = ["내역", "요약"].map((it) => getComputedStyle(link(it).element()));
    expect(current!.backgroundColor).not.toBe(other!.backgroundColor);
    expect(getComputedStyle(bar()).boxShadow).not.toBe("none");
  });

  test("on a wide screen it stays together in the middle", async () => {
    await page.viewport(1200, 664);
    render(<MainTabs />);
    await expect.element(link("내역")).toBeVisible();
    const { left, right, width } = boxOf(bar());
    expect(width).toBe(480);
    expect(left).toBeCloseTo(1200 - right, 0);
  });

  test("it grows with larger letters and longer names, and nothing sticks out", async () => {
    await page.viewport(320, 664);
    document.documentElement.style.fontSize = "200%";
    render(<MainTabs names={["분류별 지출 요약", "Subscriptions", "가나다라마바사아자차카"]} />);
    await expect.element(link("Subscriptions")).toBeVisible();
    expect(document.documentElement.scrollWidth).toBe(320);
    for (const it of container.querySelectorAll("nav a")) {
      expect(it.scrollWidth).toBeLessThanOrEqual(it.clientWidth);
      expect(it.scrollHeight).toBeLessThanOrEqual(it.clientHeight);
    }
  });
});

describe("at the bottom of the screen", () => {
  test("it is there on a page that is shorter than the screen", async () => {
    render(<Screen rows={2} />);
    await expect.element(link("내역")).toBeVisible();
    expect(boxOf(nav()).bottom).toBe(664);
    expect(document.documentElement.scrollHeight).toBe(664);
  });

  test("on a longer page it stays there, and covers nothing at the end", async () => {
    render(<Screen rows={40} />);
    await expect.element(link("내역")).toBeInTheDocument();
    for (const top of [0, 300, 9999]) {
      window.scrollTo(0, top);
      await settle();
      expect(boxOf(nav()).bottom).toBeCloseTo(664, 0);
    }
    expect(boxOf(link("row 40").element()).bottom).toBeLessThanOrEqual(boxOf(bar()).top);
  });

  test("what Tab goes to is never behind it", async () => {
    render(<Screen rows={40} />);
    await expect.element(link("row 1")).toBeVisible();
    (link("row 1").element() as HTMLElement).focus();
    for (let row = 2; row <= 40; row++) {
      await userEvent.keyboard(TAB);
      expect(document.activeElement?.textContent).toBe(`row ${row}`);
      const { bottom, top } = boxOf(document.activeElement!);
      expect(bottom).toBeLessThanOrEqual(boxOf(bar()).top);
      expect(top).toBeGreaterThanOrEqual(0);
    }
  });

  test("Tab along the bar does not scroll the page, in either direction and wherever it is", async () => {
    render(<Screen rows={40} />);
    await expect.element(link("row 1")).toBeVisible();
    for (const top of [0, 500]) {
      window.scrollTo(0, top);
      (link("추가").element() as HTMLElement).focus({ preventScroll: true });
      const seen: unknown[] = [];
      for (const key of [SHIFT_TAB, SHIFT_TAB, TAB, TAB]) {
        await userEvent.keyboard(key);
        await settle();
        seen.push([document.activeElement?.textContent, window.scrollY]);
      }
      expect(seen).toEqual(["내역", "요약", "내역", "추가"].map((name) => [name, top]));
    }
  });

  test("a press beside the bar goes to what is behind", async () => {
    render(<Screen rows={40} />);
    await expect.element(link("row 1")).toBeVisible();
    const { left, bottom, top } = boxOf(bar());
    for (const [x, y] of [
      [left / 2, (top + bottom) / 2],
      [200, bottom + 8],
      [200, top - 8],
    ] as const) {
      expect(nav().contains(document.elementFromPoint(x, y))).toBe(false);
    }
    expect(nav().contains(document.elementFromPoint(200, (top + bottom) / 2))).toBe(true);
  });

  test("a row of a list that has focus does not cover it", async () => {
    render(
      <Screen rows={0}>
        <Card>
          <ListItemGroup>
            {Array.from({ length: 20 }, (_, index) => `item ${index}`).map((name) => (
              <ListItem key={name} render={<a href="#x" />}>
                {name}
              </ListItem>
            ))}
          </ListItemGroup>
        </Card>
        <MainTabs />
      </Screen>,
    );
    await expect.element(link("item 0")).toBeVisible();
    const { top, bottom } = boxOf(bar());
    const middle = [200, (top + bottom) / 2] as const;
    const behind = document
      .elementsFromPoint(...middle)
      .find((it) => it.closest("li > a[href='#x']"));
    (behind!.closest("a") as HTMLElement).focus({ preventScroll: true });
    expect(nav().contains(document.elementFromPoint(...middle))).toBe(true);
  });

  test.each<[string, (isHidden: boolean) => ReactNode]>([
    ["by CSS", (it) => <MainTabs className={it ? "gone" : ""} />],
    [
      "by CSS around it",
      (it) => (
        <div className={it ? "gone" : ""}>
          <MainTabs />
        </div>
      ),
    ],
    [
      "by `hidden` around it",
      (it) => (
        <div hidden={it}>
          <MainTabs />
        </div>
      ),
    ],
    [
      "by <Activity>",
      (it) => (
        <Activity mode={it ? "hidden" : "visible"}>
          <MainTabs />
        </Activity>
      ),
    ],
    [
      "by <Activity> further around it",
      (it) => (
        <Activity mode={it ? "hidden" : "visible"}>
          <div>
            <MainTabs />
          </div>
        </Activity>
      ),
    ],
  ])("nothing is left for it in the scrolling while it is hidden %s", async (_name, ui) => {
    const space = () => getComputedStyle(document.documentElement).scrollPaddingBottom;
    const draw = (isHidden: boolean) =>
      render(
        <>
          <style>{".gone { display: none }"}</style>
          {ui(isHidden)}
        </>,
      );
    // Hidden from the beginning, and then again after it was there.
    draw(true);
    await expect.poll(() => container.querySelector("nav")).not.toBe(null);
    await expect.poll(space).toBe("auto");
    draw(false);
    await expect.poll(space).not.toBe("auto");
    draw(true);
    await expect.poll(space).toBe("auto");
    draw(false);
    await expect.poll(space).not.toBe("auto");
  });

  test("nothing is left for it in the scrolling while it is hidden", async () => {
    render(<MainTabs hidden />);
    await expect.poll(() => container.querySelector("nav")).not.toBe(null);
    expect(nav().checkVisibility()).toBe(false);
    expect(getComputedStyle(document.documentElement).scrollPaddingBottom).toBe("auto");
  });
});

test("the server writes it without styles, and the browser agrees", async () => {
  const html = await commands.renderOnServer("bottomTabs");
  expect(html).not.toMatch(/style=|<style|<script/);
  expect(html).toContain('aria-current="page"');
  expect(await hydrateFully(html, <MainTabs />)).toEqual([]);
});

test("props go to the tag that they are written for, and the link of the product keeps its own", async () => {
  const problems = watchProblems();
  const refs = { nav: createRef<HTMLElement>(), link: createRef<HTMLElement>() };
  const [own, given] = [vi.fn(), vi.fn()];
  render(
    <BottomTabs ref={refs.nav} className="bar" id="main">
      <BottomTabsItem
        ref={refs.link}
        icon={<Plus />}
        className="item"
        style={{ order: 2 }}
        title="Go"
        onClick={given}
        render={<a href="#a" className="own" onClick={own} />}
      >
        A
      </BottomTabsItem>
      <BottomTabsItem icon={<Plus />} hidden render={<a href="#b" />}>
        B
      </BottomTabsItem>
    </BottomTabs>,
  );
  await link("A").click();
  expect([own.mock.calls.length, given.mock.calls.length]).toEqual([1, 1]);
  expect(refs.nav.current).toBe(container.querySelector("nav.bar#main"));
  expect(refs.link.current).toBe(container.querySelector("li.item > a.own[title=Go]"));
  expect(getComputedStyle(container.querySelector("li.item")!).order).toBe("2");
  expect(container.querySelector('a[href="#b"]')!.checkVisibility()).toBe(false);
  await settle();
  expect(problems).toEqual([]);
});

test.each([
  ["something that is no link", <button key="0" type="button" />, "a link with `href`"],
  ["an element that drops its props", <Dropping key="1" />, "does not pass on"],
])("%s is reported", async (_name, element, words) => {
  const problems = watchProblems();
  render(
    <BottomTabs>
      <BottomTabsItem icon={<Plus />} render={element}>
        A
      </BottomTabsItem>
    </BottomTabs>,
  );
  // Without a tag to look at, it could still be on its way, so that takes a second.
  await expect.poll(() => problems.join(), { timeout: 3000 }).toContain(words);
  expect(problems.join()).toContain("<BottomTabsItem render>");
});

function Dropping() {
  return <a href="#x">Dropped</a>;
}
