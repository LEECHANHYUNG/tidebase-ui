import {
  Card,
  CardTitle,
  koMessages,
  ListItem,
  ListItemGroup,
  type ListItemProps,
  MessagesProvider,
} from "@tidebase-ui/react";
import { Plus } from "lucide-react";
import { createRef, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
// How many rows fit, and where lines break, depends on the font.
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import { expectAccessible } from "./axe.ts";
import { History, Rows } from "./fixture.tsx";
import { TAB } from "./keys.ts";
import { container, hydrateFully, render, watchProblems } from "./render.tsx";

const row = (name: string | RegExp) =>
  page.getByRole("link", { name }).or(page.getByRole("button", { name }));
const boxOf = (element: Element) => element.getBoundingClientRect();
const color = (name: string) => {
  const probe = container.appendChild(document.createElement("i"));
  probe.style.color = `var(--tide-color-${name})`;
  const { color } = getComputedStyle(probe);
  probe.remove();
  return color;
};

async function loadFont() {
  await Promise.all([...document.fonts].map((face) => face.load()));
  await document.fonts.ready;
}

/** The part of a row with this text and nothing else in it. */
const part = (text: string) =>
  [...container.querySelectorAll("li span")].find(
    (it) => it.textContent === text && it.childElementCount === 0,
  )!;

/** One box for each line of the text. */
function linesOf(element: Element): DOMRect[] {
  const range = document.createRange();
  range.selectNodeContents(element);
  const lines: DOMRect[] = [];
  for (const rect of range.getClientRects()) {
    if (rect.width > 0 && !lines.some((it) => Math.abs(it.top - rect.top) < 2)) lines.push(rect);
  }
  return lines;
}

beforeEach(async () => {
  document.body.style.margin = "0";
  await page.viewport(390, 664);
});
afterEach(async () => {
  document.body.removeAttribute("style");
  document.documentElement.removeAttribute("style");
  delete document.documentElement.dataset.theme;
  // Only after a test that followed a link. WebKit refuses more than 100 calls in 10 seconds,
  // and the test files share a page, so a call after every test adds up to too many.
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  await page.viewport(390, 664);
});

describe.each(["light", "dark"])("accessibility, %s", (theme) => {
  beforeEach(() => {
    document.documentElement.dataset.theme = theme;
  });

  test.each([
    ["every kind of row", <Rows />, "link"],
    ["the list of the design", <History />, "새벽김밥"],
  ])("axe finds nothing in %s", async (_name, ui, text) => {
    render(ui);
    await expect.element(row(new RegExp(text))).toBeVisible();
    await expectAccessible(container);
  });

  test.each(["button", "a"])(
    "axe finds nothing while a %s is hovered, pressed, focused",
    async (tag) => {
      render(<Rows />);
      const target = () => container.querySelector(tag)!;
      await expect.poll(target).not.toBeNull();
      const background = () => getComputedStyle(target()).backgroundColor;
      for (const [press, token] of [
        [false, "bg-neutral-subtle"],
        [true, "bg-neutral-subtle-pressed"],
      ] as const) {
        await commands.holdMouse(tag, press);
        await expect.poll(background).toBe(color(token));
        await expectAccessible(container);
      }
      await commands.releaseMouse();
      (target() as HTMLElement).focus();
      await expectAccessible(container);
    },
  );
});

describe("what a screen reader gets", () => {
  test("a list with its items, also in Safari, which wants the role written out", async () => {
    render(<History />);
    const list = page.getByRole("list", { name: "12월 24일 목요일" });
    await expect.element(list).toBeVisible();
    expect(list.element().localName).toBe("ul");
    expect(getComputedStyle(list.element()).listStyleType).toBe("none");
    expect(list.element().getAttribute("role")).toBe("list");
    expect(list.getByRole("listitem").elements()).toHaveLength(3);
    expect([...list.element().children].map((it) => it.localName)).toEqual(["li", "li", "li"]);
  });

  test("title, description and amount, once each, in this order, with a space between", async () => {
    render(<History />);
    await expect
      .element(page.getByRole("link").first())
      .toHaveAccessibleName("새벽김밥 식비 −8,500원");
    // Browsers do not agree on whether boxes keep words apart, so the text itself has to.
    expect(page.getByRole("link").first().element().textContent).toBe("새벽김밥 식비 −8,500원");
    await expect
      .element(page.getByRole("link", { name: /12월 월급/ }))
      .toHaveAccessibleName("12월 월급 수입 +2,850,000원");
  });

  test("an icon with a name of its own adds nothing", async () => {
    render(
      <ListItemGroup>
        <ListItem
          onClick={() => {}}
          startIcon={<svg aria-label="Bowl" role="img" viewBox="0 0 24 24" />}
        >
          Lunch
        </ListItem>
      </ListItemGroup>,
    );
    await expect.element(page.getByRole("button")).toHaveAccessibleName("Lunch");
    expect(page.getByRole("img").elements()).toHaveLength(0);
  });

  test("a button and a link hold only tags that HTML allows there", async () => {
    render(<Rows />);
    await expect.element(row(/link/)).toBeVisible();
    for (const it of container.querySelectorAll("li > a, li > button")) {
      const tags = [...it.querySelectorAll("*:not(svg *)")].map(({ localName }) => localName);
      expect(new Set(tags)).toEqual(new Set(["span", "svg"]));
    }
  });
});

describe("an icon that depends on a condition", () => {
  test.each([
    ["false", false],
    ["null", null],
    ["an empty text", ""],
  ])("no circle is left when it is %s", async (_name, startIcon) => {
    render(
      <ListItemGroup>
        <ListItem startIcon={startIcon} category={1}>
          Lunch
        </ListItem>
      </ListItemGroup>,
    );
    await expect.element(page.getByText("Lunch")).toBeVisible();
    const inside = container.querySelector("li > div")!;
    expect(inside.childElementCount).toBe(1);
    expect(boxOf(part("Lunch")).left).toBe(boxOf(inside).left + 12);
  });
});

describe("pressing", () => {
  const press = {
    "the mouse": (it: HTMLElement) => userEvent.click(it),
    "the mouse at the very edge": (it: HTMLElement) =>
      userEvent.click(it, { position: { x: 2, y: boxOf(it).height / 2 } }),
    Enter: async (it: HTMLElement) => {
      it.focus();
      await userEvent.keyboard("{Enter}");
    },
    Space: async (it: HTMLElement) => {
      it.focus();
      await userEvent.keyboard("[Space]");
    },
  };

  test.each(Object.entries(press))("%s runs the action once", async (_name, act) => {
    const onClick = vi.fn();
    const onSubmit = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <ListItemGroup style={{ margin: 0 }}>
          <ListItem onClick={onClick}>Lunch</ListItem>
        </ListItemGroup>
      </form>,
    );
    const button = page.getByRole("button", { name: "Lunch" });
    await expect.element(button).toBeVisible();
    await act(button.element() as HTMLElement);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test("a link opens with Enter and not with Space, and still runs `onClick`", async () => {
    const onClick = vi.fn();
    render(
      <ListItemGroup>
        <ListItem render={<a href="#lunch">Not this</a>} onClick={onClick}>
          Lunch
        </ListItem>
      </ListItemGroup>,
    );
    const link = page.getByRole("link");
    await expect.element(link).toHaveAccessibleName("Lunch");
    await press.Space(link.element() as HTMLElement);
    expect(location.hash).toBe("");
    await userEvent.keyboard("{Enter}");
    expect(location.hash).toBe("#lunch");
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test("a row that is a link has no underline", async () => {
    render(<Rows />);
    await expect.element(page.getByRole("link")).toBeVisible();
    expect(getComputedStyle(page.getByRole("link").element()).textDecorationLine).toBe("none");
  });

  test("without `render` and `onClick` there is nothing to press", async () => {
    render(
      <ListItemGroup>
        <ListItem amount={486200} amountSign="none">
          Food
        </ListItem>
      </ListItemGroup>,
    );
    await expect.element(page.getByText("Food")).toBeVisible();
    expect(container.querySelector("a, button, [tabindex], [role=button]")).toBeNull();
    const target = container.querySelector("li > div")!;
    expect(getComputedStyle(target).cursor).toBe("auto");
    await commands.holdMouse("li > div", true);
    expect(getComputedStyle(target).backgroundColor).toBe("rgba(0, 0, 0, 0)");
  });

  test("`render` that is no link is reported", async () => {
    const problems = watchProblems();
    render(
      <ListItemGroup>
        <ListItem render={<span />}>Lunch</ListItem>
      </ListItemGroup>,
    );
    await expect.poll(() => problems.join()).toContain("<ListItem render>: the element has to be");
  });

  test("a category keeps the card around it while its row is pressed", async () => {
    render(<Rows />);
    await expect.element(row(/button/)).toBeVisible();
    await commands.holdMouse("li > button", true);
    const circle = container.querySelector("li > button > span")!;
    expect(getComputedStyle(circle).backgroundColor).toBe(color("category-1"));
    const shadow = getComputedStyle(circle).boxShadow;
    expect(shadow).toContain(color("bg-card"));
    expect(shadow).toMatch(/ 0px 0px 0px 3px$/);
  });
});

describe("the sign of an amount", () => {
  const item = (props: Partial<ListItemProps>) => (
    <ListItemGroup>
      <ListItem {...(props as { amount: number; amountSign: "minus" })}>Lunch</ListItem>
    </ListItemGroup>
  );
  const shown = () => container.querySelector("li > div > span:last-child")?.textContent;

  test.each([
    [{ amount: 8500, amountSign: "minus" }, "−8,500원"],
    [{ amount: 2850000, amountSign: "plus" }, "+2,850,000원"],
    [{ amount: 486200, amountSign: "none" }, "486,200원"],
    // A sum can be below zero, and the sign can already be in the number.
    [{ amount: -486200, amountSign: "none" }, "−486,200원"],
    [{ amount: -8500, amountSign: "minus" }, "−8,500원"],
    [{ amount: 0, amountSign: "minus" }, "0원"],
    [{ amount: 12.5, amountSign: "minus", currency: "usd" }, "−$12.50"],
    [{ amount: 12, amountSign: "plus", currency: "USD", currencyLabel: "달러" }, "+12달러"],
    [{ amount: 12.5, amountSign: "minus", currency: "CHF" }, "−12.50\u00a0CHF"],
    // Each currency has its own number of decimals.
    [{ amount: 1200.4, amountSign: "minus", currency: "JPY" }, "−¥1,200"],
    [{ amount: 1.5, amountSign: "minus", currency: "KWD" }, "−1.500\u00a0KWD"],
    // Too little to show is nothing, and nothing has no sign.
    [{ amount: 0.4, amountSign: "minus" }, "0원"],
    [{ amount: -0.004, amountSign: "none", currency: "USD" }, "$0"],
  ] satisfies [Partial<ListItemProps>, string][])("%o shows as %s", async (props, text) => {
    const problems = watchProblems();
    render(<MessagesProvider messages={koMessages}>{item(props)}</MessagesProvider>);
    await expect.poll(shown).toBe(text);
    expect(problems).toEqual([]);
  });

  test("a row without an amount has none, and that is no problem", async () => {
    const problems = watchProblems();
    render(item({ amount: undefined }));
    await expect.element(page.getByText("Lunch")).toBeVisible();
    expect(shown()).toBe("Lunch ");
    expect(problems).toEqual([]);
  });

  // Data without types can hold these. An amount that nobody knows must not look like 0원.
  test.each([
    ["null", null, "`amount` is null,"],
    ["an empty text", "", '`amount` is "",'],
    ["a text with digits", "8500", '`amount` is "8500",'],
  ])("%s is no amount: nothing shows, and it is reported", async (_name, amount, problem) => {
    const problems = watchProblems();
    render(item({ amount: amount as unknown as number, amountSign: "minus" }));
    await expect.poll(() => problems.join()).toContain(problem);
    expect(shown()).toBe("Lunch ");
  });

  // With and without decimals, because the check for a large amount depends on them.
  test.each([
    ["KRW", Number.POSITIVE_INFINITY],
    ["KRW", Number.NEGATIVE_INFINITY],
    ["USD", Number.POSITIVE_INFINITY],
    ["USD", Number.NEGATIVE_INFINITY],
  ])("in %s %d is no amount: nothing shows, and it is reported", async (currency, amount) => {
    const problems = watchProblems();
    render(item({ amount, amountSign: "none", currency }));
    await expect.poll(shown).toBe("Lunch ");
    await expect.poll(() => problems.join()).toContain(`cannot show the amount ${amount}`);
  });

  test("without Korean messages the won has its symbol", async () => {
    render(item({ amount: 8500, amountSign: "minus" }));
    await expect.poll(shown).toBe("−₩8,500");
  });

  test.each([
    ["the sign is missing", { amount: 8500 }, "`amountSign` is undefined", "₩8,500"],
    ["the signs disagree", { amount: -1, amountSign: "plus" }, "`amountSign` is plus", "−₩1"],
    ["it is no number", { amount: Number.NaN, amountSign: "minus" }, "cannot show", "Lunch "],
    ["it is too large", { amount: 1e300, amountSign: "minus" }, "cannot show", "Lunch "],
  ] as [string, Partial<ListItemProps>, string, string][])(
    "it is reported when %s",
    async (_name, props, problem, text) => {
      const problems = watchProblems();
      render(item(props));
      await expect.poll(() => problems.join()).toContain(problem);
      expect(shown()).toBe(text);
    },
  );
});

describe("sizes", () => {
  /**
   * What docs/design/list-light.png has around the list: the title at 17px, the search field at
   * 78px, the chips at 146px, and the list from 220px on. The tabs are 72px high, 17px above the
   * bottom. There is no component for them yet.
   */
  const Screen = ({ children }: { children: ReactNode }) => (
    <div style={{ paddingInline: 16 }}>
      <div style={{ position: "absolute", top: 17, height: 44 }}>소비 내역</div>
      <div style={{ position: "absolute", top: 78, height: 56 }}>찾기</div>
      <div style={{ position: "absolute", top: 146, height: 44 }}>분류</div>
      <div style={{ paddingTop: 220 }}>{children}</div>
      <div
        data-testid="tabs"
        style={{ position: "fixed", insetInline: 16, bottom: 17, height: 72 }}
      />
    </div>
  );

  test.each([
    ["the whole screen", 844, 6],
    ["what Safari leaves of it", 664, 4],
  ])("%s, 390 by %i, shows %i entries completely", async (_name, height, count) => {
    await page.viewport(390, height);
    render(
      <Screen>
        <History />
      </Screen>,
    );
    await expect.element(row(/한걸음약국/)).toBeInTheDocument();
    await loadFont();
    const end = boxOf(page.getByTestId("tabs").element()).top;
    const rows = [...container.querySelectorAll("li > a")];
    expect(boxOf(container.querySelector("ul")!).top).toBeGreaterThan(220);
    expect(rows.filter((it) => boxOf(it).bottom <= end)).toHaveLength(count);
  });

  test("the title has 17px, and every row is at least 44px high", async () => {
    render(<Rows />);
    await expect.element(row(/link/)).toBeVisible();
    for (const it of container.querySelectorAll("li > *")) {
      expect(boxOf(it).height).toBeGreaterThanOrEqual(44);
    }
    for (const name of ["only a title", "button", "link"]) {
      expect(getComputedStyle(part(name)).fontSize).toBe("17px");
    }
    expect(
      getComputedStyle(container.querySelector("li:last-child a > span:last-child")!).fontSize,
    ).toBe("17px");
  });

  test("the text lines up with the title, and the ring of a focused row stays on the card", async () => {
    render(<Rows />);
    await expect.element(row(/link/)).toBeVisible();
    const card = boxOf(container.firstElementChild!);
    expect(boxOf(part("only a title")).left).toBe(boxOf(container.querySelector("h3")!).left);
    const link = row(/link/).element() as HTMLElement;
    row(/button/)
      .element()
      .scrollIntoView();
    (row(/button/).element() as HTMLElement).focus();
    await userEvent.keyboard(TAB);
    expect(document.activeElement).toBe(link);
    const { outlineWidth, outlineOffset, zIndex } = getComputedStyle(link);
    const ring = Number.parseFloat(outlineWidth) + Number.parseFloat(outlineOffset);
    expect(ring).toBe(6);
    // It is the last one, so it is the closest to the corners of the card.
    const box = boxOf(link);
    expect(box.left - boxOf(container.firstElementChild!).left).toBeGreaterThanOrEqual(ring);
    expect(card.right - box.right).toBeGreaterThanOrEqual(ring);
    expect(boxOf(container.firstElementChild!).bottom - box.bottom).toBeGreaterThanOrEqual(ring);
    // Above the next row, whose background would cover it.
    expect(zIndex).toBe("1");
    for (let it = link.parentElement; it !== container; it = it!.parentElement) {
      expect(getComputedStyle(it!).overflow).toBe("visible");
    }
  });
});

describe("a screen that is 320px wide", () => {
  const LONG = "가나다라마바사아자차카타파하가나다라마바사아자차카타파하";
  const HUGE = 1_234_567_890_000;
  const cases = {
    "a long name": { name: LONG, amount: 8500 },
    "a huge amount": { name: "새벽김밥", amount: HUGE },
    "a long name and a huge amount": { name: LONG, amount: HUGE },
    "a long name of several words": { name: "모퉁이 식당 세 번째 골목 안쪽 지점", amount: 2850000 },
  };

  describe.each([100, 200])("with text at %i%%", (size) => {
    test.each(Object.entries(cases))("%s", async (_name, { name, amount }) => {
      await page.viewport(320, 664);
      document.documentElement.style.fontSize = `${size}%`;
      render(
        <MessagesProvider messages={koMessages}>
          <div style={{ padding: 16 }}>
            <Card>
              <CardTitle size="small" end="지출 1,234,567,890,000원">
                12월 26일 토요일
              </CardTitle>
              <ListItemGroup>
                <ListItem
                  startIcon={<Plus />}
                  category={1}
                  description="식비"
                  amount={amount}
                  amountSign="minus"
                  render={<a href="#lunch" />}
                >
                  {name}
                </ListItem>
              </ListItemGroup>
            </Card>
          </div>
        </MessagesProvider>,
      );
      await expect.element(page.getByRole("link")).toBeVisible();
      await loadFont();
      expect(document.documentElement.scrollWidth).toBe(320);

      const link = page.getByRole("link").element();
      const [title, sum] = [part(name), link.lastElementChild!];
      const inside = boxOf(link);
      for (const text of [title, part("식비"), sum]) {
        for (const line of linesOf(text)) {
          expect(line.left).toBeGreaterThanOrEqual(inside.left + 12 - 0.5);
          expect(line.right).toBeLessThanOrEqual(inside.right - 12 + 0.5);
          expect(line.bottom).toBeLessThanOrEqual(inside.bottom);
        }
      }
      const [one, other] = [boxOf(link.querySelector("span:nth-child(2)")!), boxOf(sum)];
      const overlaps =
        one.left < other.right &&
        other.left < one.right &&
        one.top < other.bottom &&
        other.top < one.bottom;
      expect(overlaps).toBe(false);
      if (name === LONG) expect(linesOf(title).length).toBeGreaterThan(1);
      // Of these four cases, only the two with the huge amount need a second line, in huge text.
      expect(linesOf(sum)).toHaveLength(size === 200 && amount === HUGE ? 2 : 1);
      for (const line of linesOf(sum)) {
        expect(Math.abs(line.right - (inside.right - 12))).toBeLessThan(1);
      }
    });
  });

  test("an amount in the millions stays in the line of a short name", async () => {
    await page.viewport(320, 664);
    render(
      <div style={{ padding: 16 }}>
        <History />
      </div>,
    );
    await expect.element(row(/12월 월급/)).toBeVisible();
    await loadFont();
    const [name, sum] = [part("12월 월급"), part("+2,850,000원")].map(boxOf);
    expect(sum!.top).toBeLessThan(name!.bottom);
  });
});

test("`className`, `style` and `hidden` go to the <li>, and the rest to what is pressed", async () => {
  const [list, link] = [createRef<HTMLUListElement>(), createRef<HTMLElement>()];
  render(
    <ListItemGroup ref={list} className="list">
      <ListItem
        ref={link}
        className="mine"
        style={{ marginTop: 4 }}
        id="lunch"
        aria-current="page"
        render={<a href="#lunch" className="theirs" />}
      >
        Lunch
      </ListItem>
      <ListItem hidden onClick={() => {}}>
        Gone
      </ListItem>
    </ListItemGroup>,
  );
  await expect.element(page.getByRole("link")).toBeVisible();
  expect(list.current).toBe(container.querySelector("ul.list"));
  expect(link.current).toBe(container.querySelector("li.mine > a.theirs#lunch[aria-current]"));
  expect(link.current!.parentElement!.style.marginTop).toBe("4px");
  expect(page.getByRole("listitem").elements()).toHaveLength(1);
  expect(boxOf(container.querySelector("li:last-child")!).height).toBe(0);
});

test("the list itself can be hidden", async () => {
  render(
    <Card>
      <ListItemGroup hidden>
        <ListItem>Lunch</ListItem>
      </ListItemGroup>
      <p>Below</p>
    </Card>,
  );
  await expect.element(page.getByText("Below")).toBeVisible();
  expect(container.querySelector("ul")!.checkVisibility()).toBe(false);
});

test.each([
  ["history", <History />, 7],
  ["rows", <Rows />, 8],
] as const)(
  "server HTML of %s has no inline styles and hydrates without a warning",
  async (name, ui, count) => {
    const html = await commands.renderOnServer(name);
    expect(html).not.toMatch(/<[^>]+\sstyle="(?!display:grid)|<style/);
    expect(html.match(/<li/g)).toHaveLength(count);
    expect(await hydrateFully(html, ui)).toEqual([]);
  },
);
