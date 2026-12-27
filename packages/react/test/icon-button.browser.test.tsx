import { IconButton } from "@tidebase-ui/react";
import { Plus } from "lucide-react";
import { createRef } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { expectAccessible } from "./axe.ts";
import { IconButtons, looks, OwnIcon } from "./fixture.tsx";
import { container, hydrateFully, render } from "./render.tsx";

const button = (name = "Add") => page.getByRole("button", { name, exact: true });
const link = (name = "Add") => page.getByRole("link", { name, exact: true });
const focus = (locator: { element(): Element }) => (locator.element() as HTMLElement).focus();
/** Clicks even where Playwright would wait for the element to become enabled. */
const force = { force: true };

afterEach(() => {
  document.querySelector("[data-tide-announcer]")?.remove();
  document.documentElement.removeAttribute("style");
  delete document.documentElement.dataset.theme;
  // Only after a test that followed a link. WebKit refuses more than 100 calls in 10 seconds,
  // and the test files share a page, so a call after every test adds up to too many.
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
});

test.each(["light", "dark"])("axe finds nothing in any look or state, %s", async (theme) => {
  document.documentElement.dataset.theme = theme;
  render(<IconButtons />);
  await expect.element(button("bold brand")).toBeVisible();
  await expectAccessible(container);
});

test("its label is its name, and the icon adds nothing to it", async () => {
  render(
    <IconButton label="Add">
      <svg aria-label="Plus" role="img" viewBox="0 0 24 24" />
    </IconButton>,
  );
  await expect.element(button()).toHaveAccessibleName("Add");
  expect(page.getByRole("img").elements()).toHaveLength(0);
});

test.each(["bold", "subtle"] as const)(
  "%s: it is round, 44px, and as large with any icon",
  async (variant) => {
    render(
      <>
        <IconButton variant={variant} label="Lucide">
          <Plus />
        </IconButton>
        <IconButton variant={variant} label="Own">
          <OwnIcon />
        </IconButton>
      </>,
    );
    await expect.element(button("Own")).toBeVisible();
    const sides = () =>
      ["Lucide", "Own"].map((name) => {
        const { width, height } = button(name).element().getBoundingClientRect();
        return [width, height];
      });
    expect(sides()).toEqual([
      [44, 44],
      [44, 44],
    ]);
    // The icon needs more room now, and the button stays round.
    document.documentElement.style.fontSize = "200%";
    expect(sides()).toEqual([
      [62, 62],
      [62, 62],
    ]);
  },
);

describe("in a flex or grid box that is larger", () => {
  const boxes = {
    row: { display: "flex", height: 76 },
    column: { display: "flex", flexDirection: "column", height: 200 },
    grid: { display: "grid", height: 76 },
  } as const;
  const kinds = [
    { kind: "button", render: undefined },
    { kind: "link", render: <a href="#add" /> },
  ];
  const cases = Object.keys(boxes).flatMap((box) =>
    kinds.map((kind) => ({ box: box as keyof typeof boxes, ...kind })),
  );
  /** Where the button is in its box, and how large. */
  const place = () => {
    const element = container.querySelector("a, button")!;
    const box = element.parentElement!.getBoundingClientRect();
    const { x, y, width, height } = element.getBoundingClientRect();
    return { x: x - box.x, y: y - box.y, width, height };
  };

  test.each(cases)("$box: a $kind does not stretch", async ({ box, render: link }) => {
    render(
      <div style={{ ...boxes[box], width: 300 }}>
        <IconButton label="Add" {...(link && { render: link })}>
          <Plus />
        </IconButton>
      </div>,
    );
    await expect.poll(() => container.querySelector("svg")).not.toBeNull();
    expect(place()).toEqual({ x: 0, y: 0, width: 44, height: 44 });
    // The icon needs more room now, and the button stays round.
    document.documentElement.style.fontSize = "200%";
    expect(place()).toEqual({ x: 0, y: 0, width: 62, height: 62 });
  });

  test.each(cases)("$box: a $kind goes where the box puts it", async ({ box, render: link }) => {
    const free = {
      row: { x: 0, y: 76 - 44 },
      column: { x: 300 - 44, y: 0 },
      grid: { x: 300 - 44, y: 76 - 44 },
    }[box];
    for (const [align, share] of [
      ["start", 0] as const,
      ["center", 0.5] as const,
      ["end", 1] as const,
    ]) {
      const items = { alignItems: align, justifyItems: align };
      render(
        <div key={align} data-align={align} style={{ ...boxes[box], ...items, width: 300 }}>
          <IconButton label="Add" {...(link && { render: link })}>
            <Plus />
          </IconButton>
        </div>,
      );
      await expect.poll(() => container.querySelector(`[data-align=${align}] svg`)).not.toBeNull();
      expect(place()).toEqual({ x: free.x * share, y: free.y * share, width: 44, height: 44 });
    }
  });
});

describe("pressing", () => {
  test.each([
    ["the mouse", () => button().click()],
    ["Enter", () => userEvent.keyboard("{Enter}")],
    ["Space", () => userEvent.keyboard("[Space]")],
  ])("%s runs it once", async (_name, press) => {
    const onClick = vi.fn();
    render(
      <IconButton label="Add" onClick={onClick}>
        <Plus />
      </IconButton>,
    );
    await expect.element(button()).toBeVisible();
    focus(button());
    await press();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test.each(["pending", "disabled"])("while %s nothing runs it", async (state) => {
    const onClick = vi.fn();
    render(
      <IconButton label="Add" onClick={onClick} {...{ [state]: true }}>
        <Plus />
      </IconButton>,
    );
    await expect.element(button()).toBeVisible();
    await button().click(force);
    focus(button());
    await userEvent.keyboard("{Enter}[Space]");
    expect(onClick).not.toHaveBeenCalled();
  });
});

test("while pending it keeps its name and size, and says so in the words of the product", async () => {
  const icon = <Plus />;
  render(<IconButton label="Add">{icon}</IconButton>);
  await expect.element(button()).toBeVisible();
  const { width, height } = button().element().getBoundingClientRect();
  render(
    <IconButton label="Add" pending pendingLabel="Adding">
      {icon}
    </IconButton>,
  );
  await expect.element(button()).toHaveAccessibleDescription("Adding");
  const pending = button().element().getBoundingClientRect();
  expect([pending.width, pending.height]).toEqual([width, height]);
  await expect
    .poll(() => document.querySelector("[data-tide-announcer]")?.textContent)
    .toBe("Adding");
});

describe("the rest works as in Button", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("a form, a ref, a class, and `hidden`", async () => {
    const onSubmit = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
    const ref = createRef<HTMLButtonElement | HTMLAnchorElement>();
    render(
      <form onSubmit={onSubmit}>
        <IconButton label="Add" type="submit" ref={ref} className="mine">
          <Plus />
        </IconButton>
        <IconButton label="Remove" hidden data-testid="hidden">
          <Plus />
        </IconButton>
      </form>,
    );
    await button().click();
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(ref.current).toBe(button().element());
    await expect.element(button()).toHaveClass("mine");
    expect(getComputedStyle(page.getByTestId("hidden").element()).display).toBe("none");
  });

  test("a link, with the icon and the name of the button", async () => {
    render(
      <IconButton label="Add" render={<a href="#add">Not this</a>}>
        <Plus />
      </IconButton>,
    );
    await expect.element(link()).toBeVisible();
    expect(link().element().querySelector("svg")).not.toBeNull();
    await expect.element(link()).not.toHaveTextContent("Not this");
    focus(link());
    await userEvent.keyboard("{Enter}");
    expect(location.hash).toBe("#add");
  });

  test.each(["pending", "disabled"])("a link that is %s goes nowhere", async (state) => {
    render(
      <IconButton label="Add" render={<a href="#add" />} {...{ [state]: true }}>
        <Plus />
      </IconButton>,
    );
    await link().click(force);
    expect(location.hash).toBe("");
    await expect.element(link()).toHaveAttribute("aria-disabled", "true");
  });
});

test("server HTML has no inline styles and hydrates without a warning", async () => {
  const html = await commands.renderOnServer("iconButtons");
  expect(html).not.toMatch(/<[^>]+\sstyle=|<style/);
  expect(html.match(/<button|<a /g)).toHaveLength(looks.length * 4);
  const problems = await hydrateFully(html, <IconButtons />);
  await expect.poll(() => document.querySelector("[data-tide-announcer]")).not.toBeNull();
  expect(problems).toEqual([]);
});

test("the check above does notice a mismatch", async () => {
  const html = await commands.renderOnServer("iconButtons");
  const other = html.replace('aria-label="bold neutral"', 'aria-label="something else"');
  expect(await hydrateFully(other, <IconButtons />)).not.toEqual([]);
});
