import {
  Banner,
  Button,
  Card,
  Checkbox,
  CheckboxGroup,
  FilterChips,
  FilterChipsItem,
  koMessages,
  MessagesProvider,
  ProgressBar,
  SegmentedControl,
  SegmentedControlItem,
  Skeleton,
} from "@tidebase-ui/react";
import {
  Activity,
  createRef,
  type ReactNode,
  Suspense,
  use,
  useEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { afterEach, describe, expect, onTestFinished, test, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { expectAccessible } from "./axe.ts";
import { Banners, bannerTones } from "./fixture.tsx";
import { TAB } from "./keys.ts";
import { container, hydrateFully, render, watchProblems } from "./render.tsx";

const wait = (time: number) => new Promise((done) => setTimeout(done, time));
/** What is said politely, without an alert. */
const said = () => document.querySelector("[data-tide-announcer]")?.textContent ?? "";
const alerts = () => [...document.querySelectorAll('[role="alert"]')].map((it) => it.textContent);
const close = (index = 0) => page.getByRole("button", { name: "Close" }).nth(index);
/** Presses with a key, because Safari gives a button no focus when the mouse presses it. */
async function closeByKey(index = 0, key = "{Enter}") {
  (close(index).element() as HTMLElement).focus();
  await userEvent.keyboard(key);
}
const focused = () => document.activeElement as HTMLElement;

afterEach(() => {
  delete document.documentElement.dataset.theme;
  document.querySelector("[data-tide-announcer]")?.remove();
});

test.each(["light", "dark"])("axe finds nothing in any tone, %s", async (theme) => {
  document.documentElement.dataset.theme = theme;
  render(<p>Page</p>);
  await expect.element(page.getByText("Page")).toBeVisible();
  // Later, so that the important ones are alerts.
  render(<Banners />);
  await expect.poll(alerts).toHaveLength(2);
  await expectAccessible(container);
});

test("the tones differ in more than color, and screen readers get them as a word", async () => {
  render(<Banners />);
  await expect.element(page.getByText("danger message")).toBeVisible();
  const banners = [...container.children];
  const marks = banners.map((it) => it.querySelector("path")!.getAttribute("d"));
  expect(new Set(marks).size).toBe(bannerTones.length);
  expect(banners.map((it) => it.firstElementChild!.textContent)).toEqual([
    "Info info message",
    "Success success message",
    "Warning warning message",
    "Important danger message",
  ]);
});

test("the words come from the provider, and a prop wins over them", async () => {
  render(
    <MessagesProvider messages={koMessages}>
      <Banner tone="danger">저장하지 못했어요.</Banner>
      <Banner tone="danger" toneLabel="오류" closeLabel="오류 닫기">
        저장하지 못했어요.
      </Banner>
    </MessagesProvider>,
  );
  await expect.element(page.getByRole("button", { name: "닫기", exact: true })).toBeVisible();
  await expect.element(page.getByRole("button", { name: "오류 닫기" })).toBeVisible();
  expect([...container.children].map((it) => it.textContent)).toEqual([
    "중요 저장하지 못했어요.",
    "오류 저장하지 못했어요.",
  ]);
});

test("a banner without text is reported", async () => {
  const problems = watchProblems();
  render(<Banner>{false}</Banner>);
  await expect.poll(() => problems.join()).toContain("<Banner>: it has no text.");
});

describe("whether it is news", () => {
  /** A page that is there already, and what comes to it. */
  async function comeLater(ui: ReactNode, before: ReactNode = null) {
    const draw = (extra: ReactNode) =>
      render(
        <main>
          <input aria-label="Shop" />
          <div>{extra}</div>
        </main>,
      );
    draw(before);
    await page.getByRole("textbox").click();
    draw(ui);
  }

  test.each(["warning", "danger"] as const)("%s that comes later is an alert", async (tone) => {
    await comeLater(<Banner tone={tone}>Over budget</Banner>);
    const word = tone === "warning" ? "Warning" : "Important";
    // Without the name of the button.
    await expect.poll(alerts).toEqual([`${word} Over budget`]);
    expect(focused()).toBe(page.getByRole("textbox").element());
    await wait(200);
    expect(said()).toBe("");
  });

  test.each(["info", "success"] as const)("%s that comes later is said politely", async (tone) => {
    await comeLater(<Banner tone={tone}>Saved</Banner>);
    await expect.poll(said).toBe(`${tone === "info" ? "Info" : "Success"} Saved`);
    expect(alerts()).toEqual([]);
    expect(focused()).toBe(page.getByRole("textbox").element());
  });

  test("what was said politely goes away again, also when the banner closes first", async () => {
    await comeLater(<Banner tone="success">Saved</Banner>);
    await expect.poll(said).toBe("Success Saved");
    await closeByKey();
    await expect.poll(said).toBe("");
    await comeLater(<Banner tone="success">Saved</Banner>);
    await expect.poll(said).toBe("Success Saved");
    await expect.poll(said, { timeout: 7000 }).toBe("");
    await expect.element(close()).toBeVisible();
  });

  async function expectSilence() {
    await expect.element(close()).toBeVisible();
    await wait(250);
    expect(alerts()).toEqual([]);
    expect(said()).toBe("");
  }
  const both = (
    <>
      <Banner tone="danger">Over budget</Banner>
      <Banner>New version</Banner>
    </>
  );

  test("the first screen in the browser is no news", async () => {
    render(
      <main>
        <h1>Budget</h1>
        {both}
      </main>,
    );
    await expectSilence();
  });

  /** An app in a shadow root, with nothing outside of it. */
  function addShadowRoot() {
    const host = document.body.appendChild(document.createElement("div"));
    onTestFinished(() => host.remove());
    return host.attachShadow({ mode: "open" });
  }

  const add = (html: string) => {
    const box = document.body.appendChild(document.createElement("div"));
    onTestFinished(() => box.remove());
    box.innerHTML = html;
  };

  test.each<[string, () => void]>([
    ["a root as high as the screen", () => container.style.setProperty("min-height", "100vh")],
    ["empty tags in each other", () => add("<div><div><section></section></div></div>")],
    ["an empty <main>", () => add('<div role="main" style="height: 300px"></div>')],
    ["only code", () => add("<script>1</script><style>p{}</style><noscript>Turn it on</noscript>")],
    [
      "a shadow root with styles only",
      () => {
        addShadowRoot().innerHTML = "<style>p { color: red }</style><div></div>";
      },
    ],
    [
      "pictures that do not show",
      () =>
        add(
          '<svg width="0" height="0"><symbol id="a"></symbol></svg><svg style="display: none"></svg><img alt="" width="1" height="1"><p hidden>Hidden</p>',
        ),
    ],
  ])("after a page with nothing but %s, it is the first screen", async (_name, prepare) => {
    prepare();
    render(
      <main>
        <h1>Budget</h1>
        {both}
      </main>,
    );
    await expectSilence();
  });

  test("the first screen in a shadow root is no news either, and what comes later is", async () => {
    const shadow = addShadowRoot();
    const ui = (banners: ReactNode) =>
      createPortal(
        <main>
          <h1>Budget</h1>
          {banners}
        </main>,
        shadow,
      );
    render(ui(<div key="first">{both}</div>));
    await expect.poll(() => shadow.querySelectorAll("button")).toHaveLength(2);
    await wait(250);
    expect(shadow.querySelectorAll('[role="alert"]')).toHaveLength(0);
    expect(said()).toBe("");
    render(ui(<div key="later">{both}</div>));
    await expect.poll(said).toBe("Info New version");
    expect(shadow.querySelectorAll('[role="alert"]')).toHaveLength(1);
  });

  // What an app without a server shows before it knows that loading has failed.
  test.each<[string, ReactNode]>([
    ["a bar without a label", <ProgressBar kind="progress" indeterminate aria-label="Loading" />],
    [
      "a drawing",
      <svg width="24" height="24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
      </svg>,
    ],
    [
      "a role that CSS draws",
      <div role="status" aria-label="Loading" style={{ width: 24, height: 24 }} />,
    ],
    ["a line that is loading", <Skeleton />],
    ["a box that is loading", <Skeleton variant="box" />],
  ])("after a screen with only %s, a banner is news", async (_name, loading) => {
    watchProblems();
    render(<main key="loading">{loading}</main>);
    await expect.poll(() => container.querySelector("main")?.childElementCount).toBe(1);
    render(<main key="failed">{both}</main>);
    await expect.poll(said).toBe("Info New version");
    expect(alerts()).toEqual(["Important Over budget"]);
  });

  test("what is said politely is what shows, with a space between paragraphs", async () => {
    await comeLater(
      <Banner tone="success">
        <p>Saved.</p>
        <p>Check it.</p>
        <span hidden>secret</span>
      </Banner>,
    );
    await expect.poll(said).toBe("Success Saved. Check it.");
  });

  // The browser does not tell it from a page of the app. The article says what to do about it.
  test.each([
    [undefined, 1],
    [false, 0],
  ])("after a text in the HTML, the first screen is news with announce=%s", async (it, count) => {
    container.innerHTML = "<p>Loading</p>";
    render(
      <Banner tone="danger" announce={it}>
        Over budget
      </Banner>,
    );
    await expect.element(close()).toBeVisible();
    await wait(50);
    expect(container.textContent).not.toContain("Loading");
    expect(alerts()).toHaveLength(count);
  });

  test("what the server sent is no news", async () => {
    const html = await commands.renderOnServer("banners");
    expect(html).not.toContain('role="alert"');
    expect(html).not.toMatch(/<[^>]+\sstyle=|<style/);
    expect(await hydrateFully(html, <Banners />)).toEqual([]);
    await expect.element(close()).toBeVisible();
    await wait(250);
    expect(alerts()).toEqual([]);
    expect(said()).toBe("");
  });

  test("a banner that belongs to a page that opens is no news, if the product says so", async () => {
    await comeLater(
      <>
        <Banner tone="danger" announce={false}>
          Over budget
        </Banner>
        <Banner announce={false}>New version</Banner>
      </>,
      <p>Another page</p>,
    );
    await expectSilence();
  });

  test("what arrives late in the browser is news, unless the product says otherwise", async () => {
    for (const announce of [undefined, false]) {
      let arrive = () => {};
      const data = new Promise<string>((done) => {
        arrive = () => done("Over budget");
      });
      const Late = () => (
        <Banner tone="danger" announce={announce}>
          {use(data)}
        </Banner>
      );
      await comeLater(
        <Suspense key={String(announce)} fallback="Waiting">
          <Late />
        </Suspense>,
      );
      await expect.element(page.getByText("Waiting")).toBeVisible();
      arrive();
      await expect.element(page.getByText("Over budget")).toBeVisible();
      expect(alerts()).toHaveLength(announce === false ? 0 : 1);
    }
  });

  test("one that opens again is news, also after it was there from the start", async () => {
    const ui = (open: boolean) => (
      <main>
        <h1>Budget</h1>
        <Banner tone="danger" open={open}>
          Over budget
        </Banner>
      </main>
    );
    render(ui(true));
    await expectSilence();
    render(ui(false));
    await expect.poll(() => page.getByText("Over budget").elements()).toHaveLength(0);
    render(ui(true));
    await expect.poll(alerts).toEqual(["Important Over budget"]);
  });

  test("one that was closed from the start is news once it opens", async () => {
    const ui = (open: boolean) => (
      <Banner tone="danger" open={open}>
        Over budget
      </Banner>
    );
    render(ui(false));
    await wait(50);
    render(ui(true));
    await expect.poll(alerts).toEqual(["Important Over budget"]);
  });

  test("one that an <Activity> hid is no news when it shows again", async () => {
    const ui = (mode: "hidden" | "visible", open = true) => (
      <main>
        <h1>Budget</h1>
        <Activity mode={mode}>
          <Banner tone="danger" open={open}>
            Over budget
          </Banner>
          <Banner tone="success" open={open}>
            Saved
          </Banner>
        </Activity>
      </main>
    );
    render(ui("visible", false));
    await expect.element(page.getByText("Budget", { exact: true })).toBeVisible();
    render(ui("visible"));
    await expect.poll(alerts).toEqual(["Important Over budget"]);
    await expect.poll(said).toBe("Success Saved");
    render(ui("hidden"));
    await expect.poll(said).toBe("");
    render(ui("visible"));
    await expectSilence();
    // What opened while nobody saw it is news once they do.
    render(ui("visible", false));
    render(ui("hidden", false));
    await wait(50);
    render(ui("hidden"));
    await wait(200);
    expect(said()).toBe("");
    render(ui("visible"));
    await expect.poll(alerts).toEqual(["Important Over budget"]);
    await expect.poll(said).toBe("Success Saved");
  });
});

describe("closing", () => {
  test.each([
    ["Enter", "{Enter}"],
    ["Space", " "],
  ])("%s closes it, and the product hears why", async (_name, key) => {
    const onOpenChange = vi.fn();
    render(<Banner onOpenChange={onOpenChange}>Saved</Banner>);
    await expect.element(close()).toBeVisible();
    await userEvent.keyboard(TAB);
    expect(focused()).toBe(close().element());
    await userEvent.keyboard(key);
    await expect.poll(() => container.textContent).toBe("");
    expect(onOpenChange.mock.calls).toEqual([[false, { reason: "close-button" }]]);
  });

  test("the button is large enough for a finger, and does not send a form", async () => {
    const onSubmit = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Banner>Saved</Banner>
      </form>,
    );
    await expect.element(close()).toBeVisible();
    const { width, height } = close().element().getBoundingClientRect();
    expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
    await close().click();
    await expect.poll(() => page.getByText("Saved").elements()).toHaveLength(0);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test("it can be closed from the start, and the product can refuse to close it", async () => {
    const onOpenChange = vi.fn();
    render(
      <>
        <Banner defaultOpen={false}>Closed</Banner>
        <Banner open onOpenChange={onOpenChange}>
          Open
        </Banner>
      </>,
    );
    await expect.element(close()).toBeVisible();
    await closeByKey();
    expect(onOpenChange).toHaveBeenCalledOnce();
    await wait(50);
    expect(focused()).toBe(close().element());
    expect(page.getByText("Closed").elements()).toHaveLength(0);
  });

  /** Where focus is, by the `data-testid` there. */
  const place = () => focused().dataset.testid ?? focused().localName;

  test("focus goes to what comes after it, which Tab goes on from", async () => {
    render(
      <main>
        <p data-testid="before">Before</p>
        <Banner>Saved</Banner>
        <section data-testid="after">
          <a href="#more">More</a>
        </section>
      </main>,
    );
    await expect.element(close()).toBeVisible();
    await closeByKey();
    await expect.poll(place).toBe("after");
    await userEvent.keyboard(TAB);
    expect(focused().textContent).toBe("More");
    // It is as it was before.
    expect(page.getByTestId("after").element().hasAttribute("tabindex")).toBe(false);
  });

  test("of several, focus goes to the next one, and to the one before at the end", async () => {
    render(
      ["one", "two", "three"].map((it) => (
        <Banner key={it} data-testid={it}>
          {it}
        </Banner>
      )),
    );
    await expect.element(close(2)).toBeVisible();
    await closeByKey(1);
    await expect.poll(place).toBe("three");
    await userEvent.keyboard(TAB);
    expect(focused()).toBe(close(1).element());
    await userEvent.keyboard("{Enter}");
    await expect.poll(place).toBe("one");
  });

  test("somebody who holds Enter closes one of them, and presses nothing else", async () => {
    const onPress = vi.fn();
    render(
      <main data-testid="main">
        <Banner>one</Banner>
        <button type="button" onClick={onPress}>
          Delete
        </button>
        <input />
      </main>,
    );
    await expect.element(close()).toBeVisible();
    (close().element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter>3/}");
    // Neither the button nor the text field, which would bring up the keyboard of a phone.
    await expect.poll(place).toBe("main");
    expect(onPress).not.toHaveBeenCalled();
  });

  test("what is hidden, empty or gone in the same moment is skipped", async () => {
    function Page() {
      const [isOpen, setOpen] = useState(true);
      return (
        <main>
          <div>
            <Banner open={isOpen} onOpenChange={setOpen}>
              Saved
            </Banner>
          </div>
          {isOpen && <p data-testid="gone">Gone</p>}
          <p data-testid="hidden" hidden>
            Hidden
          </p>
          <p data-testid="empty" />
          <p data-testid="text">Text</p>
        </main>
      );
    }
    render(<Page />);
    await expect.element(close()).toBeVisible();
    await closeByKey();
    await expect.poll(place).toBe("text");
  });

  describe("next to something that hears the arrow keys", () => {
    const kinds = ["out", "in"].map((it) => (
      <SegmentedControlItem key={it} value={it}>
        {it}
      </SegmentedControlItem>
    ));
    const groups: [string, ReactNode, unknown][] = [
      [
        "a segmented control",
        <SegmentedControl aria-label="Kind" name="kind" defaultValue="in">
          {kinds}
        </SegmentedControl>,
        ["in"],
      ],
      [
        "filter chips",
        <FilterChips aria-label="Kind" defaultValue={["in"]}>
          <FilterChipsItem value="out">out</FilterChipsItem>
          <FilterChipsItem value="in">in</FilterChipsItem>
        </FilterChips>,
        [],
      ],
      [
        "checkboxes",
        <CheckboxGroup aria-label="Kind" name="kind" defaultValue={["in"]}>
          <Checkbox value="out" aria-label="out" />
          <Checkbox value="in" aria-label="in" />
        </CheckboxGroup>,
        ["in"],
      ],
    ];

    test.each(groups)("%s: a key changes nothing, and Tab goes there", async (_name, ui, value) => {
      render(
        <form>
          <Banner>Saved</Banner>
          {ui}
          <p>After</p>
          <button type="button">Send</button>
        </form>,
      );
      await expect.element(close()).toBeVisible();
      const form = container.querySelector("form")!;
      const group = form.children[1]!;
      const look = () => [
        new FormData(form).getAll("kind"),
        [...group.querySelectorAll("[aria-checked], [aria-pressed], input")].map((it) =>
          it instanceof HTMLInputElement
            ? it.checked
            : [it.getAttribute("aria-checked"), it.getAttribute("aria-pressed")],
        ),
      ];
      const before = look();
      expect(before[0]).toEqual(value);
      await closeByKey();
      await expect.poll(() => page.getByText("Saved").elements()).toHaveLength(0);
      await expect.poll(focused).not.toBe(document.body);
      for (const key of ["{ArrowDown}", "{ArrowUp}", "{ArrowRight}", " ", "i"]) {
        await userEvent.keyboard(key);
      }
      await wait(50);
      expect(look()).toEqual(before);
      await userEvent.keyboard(TAB);
      expect(group.contains(focused())).toBe(true);
    });

    // Of the same kind as what will be there one day, such as tabs.
    test.each([
      "application",
      "combobox",
      "grid",
      "listbox",
      "menu",
      "menubar",
      "radiogroup",
      "slider",
      "spinbutton",
      "tablist",
      "toolbar",
      "tree",
      "treegrid",
    ])("role=%s is no place for focus, and neither is what is in it", async (role) => {
      const onKeyDown = vi.fn();
      render(
        <main data-testid="main">
          <Banner>one</Banner>
          {/* biome-ignore lint/a11y/noStaticElementInteractions: it has one of the roles above. */}
          <div role={role} onKeyDown={onKeyDown}>
            <Banner>two</Banner>
            <p>Text</p>
          </div>
        </main>,
      );
      await expect.element(close(1)).toBeVisible();
      await closeByKey(0);
      await expect.poll(place).toBe("main");
      await userEvent.keyboard("{ArrowDown}");
      expect(onKeyDown).not.toHaveBeenCalled();
      await closeByKey(0);
      await expect.poll(place).toBe("main");
    });
  });

  test("Tab goes on to the next button, also when a text comes after that", async () => {
    render(
      <main data-testid="main">
        <p data-testid="before">Before</p>
        <Banner>Saved</Banner>
        <button type="button">Next</button>
        <p>After</p>
        <button type="button">Last</button>
      </main>,
    );
    await expect.element(close()).toBeVisible();
    await closeByKey();
    await expect.poll(place).toBe("before");
    await userEvent.keyboard(TAB);
    expect(focused().textContent).toBe("Next");
  });

  test.each<[string, ReactNode]>([
    ["banner", <Banner data-testid="next">two</Banner>],
    ["card", <Card data-testid="next">two</Card>],
  ])("it shows that focus is on the next %s, but only after a key", async (_name, next) => {
    render(
      <main>
        <Banner>one</Banner>
        {next}
      </main>,
    );
    await expect.element(close()).toBeVisible();
    const look = () => {
      const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(
        page.getByTestId("next").element(),
      );
      return [outlineStyle, outlineWidth, outlineColor];
    };
    expect(look()).toEqual(["solid", "1px", "rgba(0, 0, 0, 0)"]);
    await closeByKey();
    await expect.poll(place).toBe("next");
    const [style, width, color] = look();
    expect([style, width]).toEqual(["solid", "3px"]);
    expect(color).not.toBe("rgba(0, 0, 0, 0)");
  });

  test("focus stays close: around the banner rather than in another part of the page", async () => {
    render(
      <>
        <main data-testid="main">
          <Banner>Saved</Banner>
          <input aria-label="Shop" />
        </main>
        <footer data-testid="footer">Footer</footer>
      </>,
    );
    await expect.element(close()).toBeVisible();
    await closeByKey();
    await expect.poll(place).toBe("main");
  });

  test("what only screen readers get, and what they skip, is no place for focus", async () => {
    const ui = (banner: ReactNode) => (
      <main data-testid="main">
        {banner}
        <p aria-hidden="true">Decoration</p>
        <p role="status">Live</p>
        <Button pending>Save</Button>
      </main>
    );
    render(ui(null));
    await expect.poll(said).toBe("In progress");
    render(ui(<Banner>Saved</Banner>));
    await expect.element(close()).toBeVisible();
    await closeByKey();
    await expect.poll(place).toBe("main");
    // The same without <main>, next to the words for screen readers.
    render(<Banner key="alone">Saved</Banner>);
    await expect.element(close()).toBeVisible();
    const words = document.querySelector("[data-tide-announcer]")!;
    words.append("In progress");
    await closeByKey();
    await expect.poll(focused).toBe(container);
  });

  test("with nothing else on the page, focus still does not fall back to <body>", async () => {
    render(<Banner>Saved</Banner>);
    await expect.element(close()).toBeVisible();
    await closeByKey();
    await expect.poll(() => container.textContent).toBe("");
    await expect.poll(focused).toBe(container);
  });

  test("the product can take the banner away itself, now or once it has saved that", async () => {
    let isSaved = () => {};
    function Page({ isLate }: { isLate: boolean }) {
      const [isShown, setShown] = useState(true);
      const hide = () => {
        if (isLate) isSaved = () => setShown(false);
        else setShown(false);
      };
      return (
        <main>
          {isShown && (
            <Banner open onOpenChange={hide}>
              Saved
            </Banner>
          )}
          <p data-testid="after">After</p>
        </main>
      );
    }
    render(<Page key="now" isLate={false} />);
    await expect.element(close()).toBeVisible();
    await closeByKey();
    await expect.poll(place).toBe("after");
    render(<Page key="late" isLate />);
    await expect.element(close()).toBeVisible();
    await closeByKey();
    await wait(50);
    expect(focused()).toBe(close().element());
    isSaved();
    await expect.poll(place).toBe("after");
  });

  test("where the product moves focus, it stays", async () => {
    const target = createRef<HTMLInputElement>();
    render(
      <main>
        <Banner onOpenChange={() => target.current!.focus()}>Saved</Banner>
        <p>After</p>
        <input ref={target} />
      </main>,
    );
    await expect.element(close()).toBeVisible();
    await closeByKey();
    await expect.poll(() => container.textContent).toBe("After");
    await wait(50);
    expect(focused()).toBe(target.current);
  });

  test("where the product moves focus in an effect of its own, it stays too", async () => {
    function Page() {
      const [isOpen, setOpen] = useState(true);
      const target = useRef<HTMLInputElement>(null);
      useEffect(() => {
        if (!isOpen) target.current!.focus();
      }, [isOpen]);
      return (
        <main>
          <Banner open={isOpen} onOpenChange={setOpen}>
            Saved
          </Banner>
          <p>After</p>
          <input ref={target} />
        </main>
      );
    }
    render(<Page />);
    await expect.element(close()).toBeVisible();
    // Everything that had focus after the press, also for a moment.
    const seen: string[] = [];
    const onFocusIn = ({ target }: FocusEvent) => seen.push((target as Element).localName);
    (close().element() as HTMLElement).focus();
    document.addEventListener("focusin", onFocusIn);
    onTestFinished(() => document.removeEventListener("focusin", onFocusIn));
    await userEvent.keyboard("{Enter}");
    await expect.poll(() => container.textContent).toBe("After");
    await wait(50);
    expect(seen).toEqual(["input"]);
  });

  test("focus that is elsewhere stays there", async () => {
    const ui = (open: boolean) => (
      <main>
        <Banner open={open}>Saved</Banner>
        <p>After</p>
        <input />
      </main>
    );
    render(ui(true));
    await page.getByRole("textbox").click();
    render(ui(false));
    await expect.poll(() => container.textContent).toBe("After");
    await wait(50);
    expect(focused().localName).toBe("input");
  });

  test("when all of the page goes away, focus is left to whoever opens the next one", async () => {
    const Shell = ({ children }: { children: ReactNode }) => (
      <>
        <nav>Menu</nav>
        <div>{children}</div>
      </>
    );
    render(
      <Shell>
        <main key="one">
          <Banner>
            <a href="#two">Two</a>
          </Banner>
        </main>
      </Shell>,
    );
    await expect.element(page.getByRole("link")).toBeVisible();
    (page.getByRole("link").element() as HTMLElement).focus();
    render(
      <Shell>
        <main key="two">Next</main>
      </Shell>,
    );
    await expect.element(page.getByText("Next")).toBeVisible();
    await wait(50);
    expect(focused()).toBe(document.body);
  });

  describe("after a press that the product did not follow", () => {
    const Shell = ({ children }: { children: ReactNode }) => (
      <>
        <nav>Menu</nav>
        <div>{children}</div>
      </>
    );
    const Same = ({ children }: { children: ReactNode }) => <main>{children}</main>;
    const One = () => (
      <>
        <h1>One</h1>
        <Banner open>Saved</Banner>
      </>
    );
    const Two = () => <h1>Two</h1>;

    test.each([
      [
        "with a <main> of its own",
        <main key="one">
          <Banner open>Saved</Banner>
        </main>,
        <main key="two">Two</main>,
      ],
      [
        "in the same <main>",
        <Same key="same">
          <One />
        </Same>,
        <Same key="same">
          <Two />
        </Same>,
      ],
      [
        "right in the <body>",
        createPortal(
          <main key="one">
            <Banner open>Saved</Banner>
          </main>,
          document.body,
        ),
        createPortal(<main key="two">Two</main>, document.body),
      ],
    ])("focus is left to the next page, %s", async (_name, one, two) => {
      render(<Shell>{one}</Shell>);
      await expect.element(close()).toBeVisible();
      await closeByKey();
      await wait(50);
      expect(focused()).toBe(close().element());
      render(<Shell>{two}</Shell>);
      await expect.element(page.getByText("Two")).toBeVisible();
      await wait(50);
      expect(focused()).toBe(document.body);
    });
  });

  test("a press counts once: not anymore when the banner has opened again", async () => {
    const ui = (open: boolean | undefined) => (
      <>
        <nav>Menu</nav>
        <div>
          {open !== undefined && (
            <main>
              <Banner open={open}>Saved</Banner>
              <p data-testid="after">After</p>
            </main>
          )}
        </div>
      </>
    );
    render(ui(true));
    await expect.element(close()).toBeVisible();
    await closeByKey();
    render(ui(false));
    await expect.poll(place).toBe("after");
    render(ui(true));
    await expect.element(close()).toBeVisible();
    (close().element() as HTMLElement).focus();
    render(ui(undefined));
    await expect.poll(() => container.textContent).toBe("Menu");
    await wait(50);
    expect(focused()).toBe(document.body);
  });

  test("the product can take away what is around the banner too, now or later", async () => {
    let isSaved = () => {};
    function List({ isLate }: { isLate: boolean }) {
      const [names, setNames] = useState(["one", "two"]);
      const remove = (name: string) => {
        const now = () => setNames((all) => all.filter((it) => it !== name));
        if (isLate) isSaved = now;
        else now();
      };
      return (
        <ul>
          {names.map((name) => (
            <li key={name} data-testid={name}>
              <Banner open onOpenChange={() => remove(name)}>
                {name}
              </Banner>
            </li>
          ))}
        </ul>
      );
    }
    for (const isLate of [false, true]) {
      render(<List key={String(isLate)} isLate={isLate} />);
      await expect.element(close(1)).toBeVisible();
      await closeByKey();
      if (isLate) {
        await wait(50);
        expect(focused()).toBe(close().element());
        isSaved();
      }
      await expect.poll(place).toBe("two");
    }
  });

  test("something that takes its place right after the press does not take focus away", async () => {
    function Page() {
      const [isOpen, setOpen] = useState(true);
      return (
        <main>
          {isOpen ? (
            <Banner open onOpenChange={setOpen}>
              Saved
            </Banner>
          ) : (
            <p>Closed</p>
          )}
          <p data-testid="after">After</p>
        </main>
      );
    }
    render(<Page />);
    await expect.element(close()).toBeVisible();
    await closeByKey();
    await expect.poll(place).toBe("after");
  });

  test("an <Activity> that hides it does not move focus", async () => {
    const ui = (mode: "hidden" | "visible") => (
      <main>
        <Activity mode={mode}>
          <Banner>Saved</Banner>
        </Activity>
        <p data-testid="after">After</p>
      </main>
    );
    render(ui("visible"));
    await expect.element(close()).toBeVisible();
    (close().element() as HTMLElement).focus();
    render(ui("hidden"));
    await expect.poll(() => page.getByText("Saved").element().checkVisibility()).toBe(false);
    await wait(50);
    expect(place()).not.toBe("after");
  });

  test("the page does not jump", async () => {
    render(
      <main>
        <div style={{ height: 900 }}>Above</div>
        <Banner>Saved</Banner>
        <p data-testid="after" style={{ height: 3000 }}>
          After
        </p>
      </main>,
    );
    await expect.element(page.getByText("After")).toBeInTheDocument();
    window.scrollTo(0, 700);
    await wait(50);
    (close().element() as HTMLElement).focus({ preventScroll: true });
    await userEvent.keyboard("{Enter}");
    await expect.poll(place).toBe("after");
    expect(window.scrollY).toBe(700);
    window.scrollTo(0, 0);
  });

  test("in a modal dialog focus stays in it, and the words are said in it", async () => {
    const dialog = createRef<HTMLDialogElement>();
    const ui = (banner: ReactNode) => (
      <>
        <p>Behind</p>
        <dialog ref={dialog} data-testid="dialog">
          {banner}
        </dialog>
      </>
    );
    render(ui(null));
    await expect.poll(() => dialog.current).not.toBeNull();
    dialog.current!.showModal();
    render(ui(<Banner tone="success">Saved</Banner>));
    await expect
      .poll(() => dialog.current!.querySelector("[data-tide-announcer]")?.textContent)
      .toBe("Success Saved");
    await closeByKey();
    await expect.poll(place).toBe("dialog");
  });

  test("a tag that passes focus on to a button in it is no place", async () => {
    const onPress = vi.fn();
    function Own() {
      const host = useRef<HTMLDivElement>(null);
      useEffect(() => {
        if (host.current!.shadowRoot) return;
        const shadow = host.current!.attachShadow({ mode: "open", delegatesFocus: true });
        const button = shadow.appendChild(document.createElement("button"));
        button.textContent = "Delete";
        button.addEventListener("click", onPress);
      }, []);
      return (
        <div ref={host}>
          <span>Text</span>
        </div>
      );
    }
    render(
      <main data-testid="main">
        <Banner>Saved</Banner>
        <Own />
      </main>,
    );
    await expect.element(close()).toBeVisible();
    (close().element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter>3/}");
    await expect.poll(place).toBe("main");
    expect(onPress).not.toHaveBeenCalled();
  });

  test("it works in the document of a frame", async () => {
    const frame = document.body.appendChild(document.createElement("iframe"));
    onTestFinished(() => frame.remove());
    const inside = frame.contentDocument!;
    render(
      createPortal(
        <>
          <Banner>Saved</Banner>
          <p data-testid="after">After</p>
        </>,
        inside.body,
      ),
    );
    await expect.poll(() => inside.querySelector("button")).not.toBeNull();
    inside.querySelector("button")!.focus();
    inside.querySelector("button")!.click();
    await expect
      .poll(() => (inside.activeElement as HTMLElement | null)?.dataset.testid)
      .toBe("after");
  });

  test("it works in a shadow root", async () => {
    // Next to the container, because React empties that first.
    const host = document.body.appendChild(document.createElement("div"));
    onTestFinished(() => host.remove());
    const shadow = host.attachShadow({ mode: "open" });
    render(
      createPortal(
        <>
          <Banner>Saved</Banner>
          <p data-testid="after">After</p>
        </>,
        shadow,
      ),
    );
    const button = () => shadow.querySelector("button");
    await expect.poll(button).not.toBeNull();
    button()!.focus();
    await userEvent.keyboard("{Enter}");
    await expect.poll(() => (shadow.activeElement as HTMLElement)?.dataset.testid).toBe("after");
  });
});

test("the first line, its icon and the button are in the middle of each other", async () => {
  render(
    <div style={{ width: 320 }}>
      <Banner>
        <span data-testid="text">Saved</span>
      </Banner>
    </div>,
  );
  await expect.element(page.getByTestId("text")).toBeVisible();
  const middle = (element: Element) => {
    const { top, height } = element.getBoundingClientRect();
    return top + height / 2;
  };
  const at = middle(close().element());
  expect(Math.abs(middle(page.getByTestId("text").element()) - at)).toBeLessThan(1.5);
  expect(Math.abs(middle(container.querySelector("svg")!) - at)).toBeLessThan(1.5);
});

test("a long word fits on a narrow screen", async () => {
  render(
    <div style={{ width: 200 }}>
      <Banner>가나다라마바사아자차카타파하가나다라마바사아자차카타파하</Banner>
    </div>,
  );
  await expect.element(close()).toBeVisible();
  expect(container.firstElementChild!.scrollWidth).toBe(200);
});

test("a ref, a class and `hidden`", async () => {
  const ref = createRef<HTMLDivElement>();
  render(
    <>
      <Banner ref={ref} className="mine">
        Saved
      </Banner>
      <Banner hidden data-testid="hidden">
        Hidden
      </Banner>
    </>,
  );
  await expect.element(page.getByText("Saved")).toBeVisible();
  expect(ref.current).toBe(container.querySelector("div.mine"));
  expect(page.getByTestId("hidden").element().checkVisibility()).toBe(false);
});
