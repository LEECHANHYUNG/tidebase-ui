import { Button } from "@tidebase-ui/react";
import {
  type ComponentProps,
  createRef,
  forwardRef,
  lazy,
  memo,
  type ReactElement,
  type ReactNode,
  Suspense,
} from "react";
import { flushSync } from "react-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { commands, page, server, userEvent } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { expectAccessible, findViolations } from "./axe.ts";
import { Buttons, looks } from "./fixture.tsx";
import { SHIFT_TAB, TAB } from "./keys.ts";
import { container, hydrate, render, watchProblems } from "./render.tsx";

const button = (name = "Save") => page.getByRole("button", { name, exact: true });
const link = (name = "History") => page.getByRole("link", { name, exact: true });
const styleOf = (locator: { element(): Element }) => getComputedStyle(locator.element());
const focus = (locator: { element(): Element }) => (locator.element() as HTMLElement).focus();
/** Clicks even where Playwright would wait for the element to become enabled. */
const force = { force: true };

afterEach(() => {
  vi.useRealTimers();
  // It outlives the button on purpose, but every test should see how it gets there.
  document.querySelector("[data-tide-announcer]")?.remove();
  document.documentElement.removeAttribute("style");
  document.documentElement.removeAttribute("data-theme");
  history.replaceState(null, "", location.pathname + location.search);
});

describe("accessibility", () => {
  test.each(["light", "dark"])("axe finds nothing in any look or state, %s", async (theme) => {
    document.documentElement.dataset.theme = theme;
    render(<Buttons />);
    await expect.element(button("bold brand medium")).toBeVisible();
    await expectAccessible(container);
  });

  test("the axe check does notice small targets, bad contrast and missing names", async () => {
    render(
      <>
        <button style={{ width: 10, height: 10, padding: 0 }} aria-label="One" />
        <button style={{ width: 10, height: 10, padding: 0 }} aria-label="Two" />
        <Button style={{ color: "#a0609a" }}>Pale</Button>
        <Button />
      </>,
    );
    await expect.element(button("Pale")).toBeVisible();
    const found = (await findViolations(container)).map((it) => it.split(":")[0]);
    expect(new Set(found)).toEqual(new Set(["target-size", "color-contrast", "button-name"]));
  });
});

describe("pressing", () => {
  test.each([
    ["the mouse", () => button().click()],
    ["Enter", () => userEvent.keyboard("{Enter}")],
    ["Space", () => userEvent.keyboard("[Space]")],
  ])("%s runs it once", async (_name, press) => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save</Button>);
    await expect.element(button()).toBeVisible();
    focus(button());
    await press();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test("it shows hover, then the press, and then rests again", async () => {
    const color = (state: string) => {
      const probe = container.appendChild(document.createElement("i"));
      probe.style.backgroundColor = `var(--tide-color-bg-brand-bold${state})`;
      const { backgroundColor } = getComputedStyle(probe);
      probe.remove();
      return backgroundColor;
    };
    await commands.releaseMouse();
    const background = () => styleOf(button()).backgroundColor;
    render(<Button data-testid="target">Save</Button>);
    await expect.element(button()).toBeVisible();
    await expect.poll(background).toBe(color(""));
    await commands.holdMouse("[data-testid=target]", false);
    await expect.poll(background).toBe(color("-hover"));
    await commands.holdMouse("[data-testid=target]", true);
    await expect.poll(background).toBe(color("-pressed"));
    await commands.releaseMouse();
    await expect.poll(background).toBe(color(""));
  });
});

describe("in a form", () => {
  const onSubmit = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
  const form = (children: ReactNode) => (
    <form onSubmit={onSubmit}>
      <input aria-label="Shop" />
      {children}
    </form>
  );
  beforeEach(() => {
    onSubmit.mockClear();
  });

  test("it sends the form only when asked to", async () => {
    render(form(<Button>Save</Button>));
    await button().click();
    expect(onSubmit).not.toHaveBeenCalled();
    render(form(<Button type="submit">Save</Button>));
    await expect.element(button()).toHaveAttribute("type", "submit");
    await button().click();
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  test("while pending, nothing sends it", async () => {
    render(
      form(
        <Button type="submit" pending>
          Save
        </Button>,
      ),
    );
    await button().click(force);
    focus(button());
    await userEvent.keyboard("{Enter}[Space]");
    await page.getByRole("textbox").click();
    await userEvent.keyboard("a{Enter}");
    expect(onSubmit).not.toHaveBeenCalled();

    render(form(<Button type="submit">Save</Button>));
    await expect.element(button()).not.toHaveAttribute("data-pending");
    await page.getByRole("textbox").click();
    await userEvent.keyboard("{Enter}");
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});

describe("pending", () => {
  /** Live regions, without those that are hidden from screen readers too. */
  const regions = () =>
    [...document.querySelectorAll("[aria-live=polite]")].filter(
      (it) =>
        it.checkVisibility({ visibilityProperty: true }) &&
        !it.closest("[aria-hidden=true], [inert]"),
    );
  const said = () =>
    regions()
      .map((it) => it.textContent)
      .join("");

  test.each([
    ["the mouse", () => button().click(force)],
    ["Enter", () => userEvent.keyboard("{Enter}")],
    ["Space", () => userEvent.keyboard("[Space]")],
  ])("%s does not run it again, here or further up", async (_name, press) => {
    const onClick = vi.fn();
    render(
      // biome-ignore lint/a11y: stands for a product that listens further up.
      <div onClick={onClick}>
        <Button pending onClick={onClick}>
          Save
        </Button>
      </div>,
    );
    await expect.element(button()).toBeVisible();
    focus(button());
    await press();
    expect(onClick).not.toHaveBeenCalled();
    await expect.element(button()).toHaveFocus();
  });

  test.each([false, true])(
    "starting in the middle of a press keeps focus, disabled: %s",
    async (disabled) => {
      const onClick = vi.fn();
      render(<Button onClick={onClick}>Save</Button>);
      await expect.element(button()).toBeVisible();
      focus(button());
      await userEvent.keyboard("[Space>]");
      render(
        <Button pending disabled={disabled} onClick={onClick}>
          Save
        </Button>,
      );
      await expect.element(button()).toHaveAttribute("aria-disabled", "true");
      await userEvent.keyboard("[/Space]");
      expect(onClick).not.toHaveBeenCalled();
      await expect.element(button()).toHaveFocus();
    },
  );

  test("it keeps its name and size, says so, and stops saying so", async () => {
    render(<Button aria-describedby="hint">Save</Button>);
    await expect.element(button()).toBeVisible();
    const { width, height } = button().element().getBoundingClientRect();
    expect(said()).toBe("");

    render(
      <>
        <Button aria-describedby="hint" pending>
          Save
        </Button>
        <p id="hint">Keeps a copy.</p>
      </>,
    );
    await expect.element(button()).toHaveAttribute("aria-disabled", "true");
    await expect.element(button()).toHaveAccessibleDescription("Keeps a copy. In progress");
    await expect.poll(said).toBe("In progress");
    const pending = button().element().getBoundingClientRect();
    expect([pending.width, pending.height]).toEqual([width, height]);

    render(<Button>Save</Button>);
    await expect.poll(said).toBe("");
    await expect.element(button()).not.toHaveAttribute("aria-disabled");
    await expect.element(button()).not.toHaveAccessibleDescription();
  });

  test("screen readers know the live region before the words arrive in it", () => {
    // Time stands still, so a slow computer changes nothing. `expect.poll` would move it.
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    flushSync(() => render(<Button pending>Save</Button>));
    expect(regions()).toHaveLength(1);
    expect(said()).toBe("");
    vi.advanceTimersByTime(99);
    expect(said()).toBe("");
    vi.advanceTimersByTime(1000);
    expect(said()).toBe("In progress");
  });

  test("nobody sees the words for screen readers", async () => {
    render(<Button pending>Save</Button>);
    await expect.poll(said).toBe("In progress");
    for (const region of regions()) {
      const { width, height } = region.getBoundingClientRect();
      expect([width, height]).toEqual([1, 1]);
      expect(getComputedStyle(region)).toMatchObject({ overflow: "hidden", position: "absolute" });
    }
  });

  test("the product can change the words", async () => {
    render(
      <Button pending pendingLabel="처리 중">
        저장
      </Button>,
    );
    await expect.element(button("저장")).toHaveAccessibleDescription("처리 중");
    await expect.poll(said).toBe("처리 중");
  });

  test("inside a modal dialog it is said inside, because the rest of the page is silent", async () => {
    render(
      <dialog ref={(it) => it?.showModal()} aria-label="Add">
        <Button pending>Save</Button>
      </dialog>,
    );
    await expect
      .poll(() => page.getByRole("dialog").element().textContent)
      .toContain("In progressIn progress");
    await expectAccessible(container);
  });
});

test("disabled: no press, no focus, also through a fieldset", async () => {
  const onClick = vi.fn();
  render(
    <>
      <a href="#before">Before</a>
      <Button disabled onClick={onClick}>
        Save
      </Button>
      <fieldset disabled>
        <Button onClick={onClick}>Send</Button>
      </fieldset>
      <a href="#after">After</a>
    </>,
  );
  await expect.element(button()).toBeDisabled();
  await button().click(force);
  await button("Send").click(force);
  focus(link("Before"));
  await userEvent.keyboard(TAB);
  await expect.element(link("After")).toHaveFocus();
  await userEvent.keyboard(SHIFT_TAB);
  await expect.element(link("Before")).toHaveFocus();
  expect(onClick).not.toHaveBeenCalled();
  expect(styleOf(button("Send")).backgroundColor).toBe(styleOf(button()).backgroundColor);
});

test("`hidden` takes it off the page, like any other tag", async () => {
  const both = (hidden: boolean) => (
    <>
      <Button hidden={hidden}>Save</Button>
      <Button hidden={hidden} render={<a href="#history" />}>
        History
      </Button>
    </>
  );
  render(both(false));
  await expect.element(button()).toBeVisible();
  await expect.element(link()).toBeVisible();
  render(both(true));
  await expect.poll(() => container.querySelectorAll("[hidden]").length).toBe(2);
  for (const element of container.querySelectorAll("button, a")) {
    expect(getComputedStyle(element).display).toBe("none");
  }
});

test("attributes the product sets itself reach the tag", async () => {
  const own = { "aria-disabled": true, "aria-expanded": false, id: "own", tabIndex: 0 } as const;
  render(
    <>
      <Button {...own}>Save</Button>
      <Button {...own} id="link" render={<a href="#history" />}>
        History
      </Button>
    </>,
  );
  for (const found of [button(), link()]) {
    await expect.element(found).toHaveAttribute("aria-disabled", "true");
    await expect.element(found).toHaveAttribute("aria-expanded", "false");
    await expect.element(found).toHaveAttribute("tabindex", "0");
  }
});

describe("drawn as a link", () => {
  const history = <a href="#history" />;

  test("it is a link with the text and look of the button, and no button attributes", async () => {
    render(
      <Button render={history} type="submit" name="a" value="b" form="c" formAction="/d">
        History
      </Button>,
    );
    await expect.element(link()).toBeVisible();
    const { attributes } = link().element();
    expect([...attributes].map(({ name }) => name).sort()).toEqual([
      "class",
      "data-tide-render",
      "href",
    ]);
    await expect.element(page.getByRole("button")).not.toBeInTheDocument();
    expect(styleOf(link()).minHeight).toBe("58px");
  });

  test("Enter follows it and Space does not", async () => {
    render(<Button render={history}>History</Button>);
    await expect.element(link()).toBeVisible();
    focus(link());
    await userEvent.keyboard("[Space]");
    expect(location.hash).toBe("");
    await userEvent.keyboard("{Enter}");
    expect(location.hash).toBe("#history");
  });

  test.each(["pending", "disabled"])("while %s it goes nowhere and runs nothing", async (state) => {
    const ran = vi.fn();
    const prevented: boolean[] = [];
    const note = (event: Event) => setTimeout(() => prevented.push(event.defaultPrevented));
    window.addEventListener("click", note, true);
    window.addEventListener("auxclick", note, true);
    render(
      <Button {...{ [state]: true }} onClick={ran} render={<a href="#history" onClick={ran} />}>
        History
      </Button>,
    );
    await link().click(force);
    await link().click({ ...force, button: "middle" });
    focus(link());
    await userEvent.keyboard("{Enter}");
    window.removeEventListener("click", note, true);
    window.removeEventListener("auxclick", note, true);
    await expect.poll(() => prevented).toEqual([true, true, true]);
    expect(location.hash).toBe("");
    expect(ran).not.toHaveBeenCalled();
    await expect.element(link()).toHaveAttribute("aria-disabled", "true");
  });

  test("Tab stops at it while pending, but not while disabled", async () => {
    render(
      <>
        <a href="#before">Before</a>
        <Button disabled render={<a href="#one" />}>
          Disabled
        </Button>
        <Button pending render={<a href="#two" />}>
          Pending
        </Button>
      </>,
    );
    await expect.element(link("Before")).toBeVisible();
    focus(link("Before"));
    await userEvent.keyboard(TAB);
    await expect.element(link("Pending")).toHaveFocus();
    await expect.element(link("Pending")).toHaveAccessibleDescription("In progress");
  });
});

describe("render", () => {
  test("joins classes and styles, runs both handlers, and keeps the text of either", async () => {
    const order: string[] = [];
    render(
      <Button
        className="mine"
        style={{ marginTop: 1 }}
        onClick={() => order.push("button")}
        render={
          <a
            href="#history"
            className="theirs"
            style={{ marginBottom: 2 }}
            onClick={() => order.push("link")}
          >
            History
          </a>
        }
      />,
    );
    await link().click();
    expect(order).toEqual(["link", "button"]);
    await expect.element(link()).toHaveClass("mine", "theirs");
    await expect.element(link()).toHaveStyle({ marginTop: "1px", marginBottom: "2px" });
    expect(styleOf(link()).minHeight).toBe("58px");
  });

  test("sets every kind of ref, and clears it", async () => {
    const object = createRef<HTMLButtonElement | HTMLAnchorElement>();
    const calls: (string | null)[] = [];
    const cleanup = vi.fn();
    const withFunction = (ref: ComponentProps<typeof Button>["ref"]) => (
      <Button
        ref={ref}
        render={<a href="#history" ref={(it) => void calls.push(it?.tagName ?? null)} />}
      >
        History
      </Button>
    );
    render(withFunction(object));
    await expect.element(link()).toBeVisible();
    expect(object.current).toBe(link().element());
    expect(calls.at(-1)).toBe("A");

    render(withFunction(() => cleanup));
    await vi.waitFor(() => expect(object.current).toBeNull());
    expect(cleanup).not.toHaveBeenCalledTimes(2);
    render(null);
    await vi.waitFor(() => expect(cleanup).toHaveBeenCalled());
    expect(calls.at(-1)).toBeNull();
  });

  const Good = (props: ComponentProps<"a">) => <a {...props} />;
  const Old = forwardRef<HTMLAnchorElement, ComponentProps<"a">>((props, ref) => (
    <a {...props} ref={ref} />
  ));
  const Late = lazy(async () => ({ default: Good }));

  test.each<[string, ReactElement]>([
    ["a tag", <a href="#history" />],
    ["a component", <Good href="#history" />],
    ["a component with a class of its own", <Good href="#history" className="own" />],
    ["memo and forwardRef", <Old href="#history" />],
    ["a component that loads late", <Late href="#history" />],
  ])("does not warn about %s", async (_name, element) => {
    const problems = watchProblems();
    const Memoized = memo(() => <Button render={element}>History</Button>);
    render(
      <Suspense>
        <Memoized />
      </Suspense>,
    );
    await expect.element(link()).toBeVisible();
    expect(problems).toEqual([]);
  });

  const NoProps = ({ children, ref }: ComponentProps<"a">) => (
    <a href="#history" ref={ref}>
      {children}
    </a>
  );
  const NoRef = ({ ref: _, ...props }: ComponentProps<"a">) => <a {...props} />;
  const NoClass = (props: ComponentProps<"a">) => <a {...props} className="own" />;

  test.each<[string, ReactElement, string]>([
    ["props are lost", <NoProps />, "does not pass on every prop"],
    ["the class is replaced", <NoClass href="#history" />, "does not pass on every prop"],
    ["the ref is lost", <NoRef href="#history" />, "does not pass on `ref`"],
    ["it is a <div>", <div />, "has to be a link with `href`, but it is <div>"],
    ["the link has no href", <a />, "has to be a link with `href`, but it is <a>"],
  ])("warns when %s", async (_name, element, message) => {
    const problems = watchProblems();
    render(<Button render={element}>History</Button>);
    await expect.poll(() => String(problems)).toContain(message);
  });
});

describe("display settings", () => {
  test("Korean breaks between words only, and the button grows with it", async () => {
    render(
      <div style={{ width: 150 }}>
        <Button>이번 달 소비 내역 내보내기</Button>
      </div>,
    );
    const found = button("이번 달 소비 내역 내보내기");
    await expect.element(found).toBeVisible();
    const text = found.element().firstElementChild!.firstChild!;
    const range = document.createRange();
    for (const { index, 0: word } of text.textContent!.matchAll(/\S+/g)) {
      range.setStart(text, index);
      range.setEnd(text, index + word.length);
      expect(range.getClientRects()).toHaveLength(1);
    }
    expect(found.element().getBoundingClientRect().height).toBeGreaterThan(58);
  });

  test("text at 200% fits, also when a word is wider than the screen", async () => {
    document.documentElement.style.fontSize = "200%";
    render(
      <div style={{ width: 300 }}>
        <Button size="small">Save</Button>
        <Button>{"가나다라마바사아자차카타파하".repeat(2)}</Button>
      </div>,
    );
    await expect.element(button()).toHaveStyle({ fontSize: "34px" });
    for (const element of container.querySelectorAll("button")) {
      const { scrollWidth, clientWidth, scrollHeight, clientHeight } = element;
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
      expect(scrollHeight).toBeLessThanOrEqual(clientHeight);
      expect(element.getBoundingClientRect().width).toBeLessThanOrEqual(300);
    }
  });

  test("with less motion, the pending mark fades instead of turning", async () => {
    render(<Button pending>Save</Button>);
    await expect.element(button()).toBeVisible();
    const moves = () =>
      button()
        .element()
        .querySelector("svg")!
        .getAnimations()
        .flatMap((it) => (it.effect as KeyframeEffect).getKeyframes())
        .some((frame) => "rotate" in frame);
    expect(moves()).toBe(true);
    await commands.emulateMedia({ reducedMotion: "reduce" });
    try {
      await expect.poll(moves).toBe(false);
    } finally {
      await commands.emulateMedia({ reducedMotion: "no-preference" });
    }
  });

  // Safari has no high contrast mode, so WebKit cannot turn it on.
  test.skipIf(server.browser === "webkit")(
    "high contrast mode shows the border, the focus ring and the disabled state",
    async () => {
      await commands.emulateMedia({ forcedColors: "active" });
      try {
        render(
          <>
            <Button>Save</Button>
            <Button disabled>Send</Button>
            <Button disabled render={<a href="#history" />}>
              History
            </Button>
          </>,
        );
        await expect.element(button()).toBeVisible();
        expect(matchMedia("(forced-colors: active)").matches).toBe(true);
        const { borderColor, borderStyle, backgroundColor } = styleOf(button());
        expect(borderStyle).toBe("solid");
        expect(borderColor).not.toBe(backgroundColor);
        await userEvent.keyboard(TAB);
        await expect.element(button()).toHaveFocus();
        expect(styleOf(button())).toMatchObject({ outlineStyle: "solid", outlineWidth: "3px" });
        for (const disabled of [button("Send"), link()]) {
          expect(styleOf(disabled).color).not.toBe(styleOf(button()).color);
          expect(styleOf(disabled).borderColor).toBe(styleOf(disabled).color);
        }
      } finally {
        await commands.emulateMedia({ forcedColors: "none" });
      }
    },
  );
});

test("server HTML has no inline styles and hydrates without a warning", async () => {
  const html = await commands.renderOnServer("buttons");
  expect(html).not.toMatch(/<[^>]+\sstyle=|<style/);
  expect(html.match(/<button|<a /g)).toHaveLength(looks.length * 8);
  const styles = document.querySelectorAll("style").length;
  const problems = hydrate(html, <Buttons />);
  await expect.poll(() => document.querySelector("[data-tide-announcer]")).not.toBeNull();
  expect(problems).toEqual([]);
  expect(document.querySelectorAll("style").length).toBe(styles);
});
