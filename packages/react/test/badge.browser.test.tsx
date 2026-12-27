import { Badge } from "@tidebase-ui/react";
import { Plus } from "lucide-react";
import { createRef } from "react";
import { afterEach, expect, test } from "vitest";
import { commands, page } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { expectAccessible } from "./axe.ts";
import { Badges, tones } from "./fixture.tsx";
import { container, hydrateFully, render, watchProblems } from "./render.tsx";

afterEach(() => {
  delete document.documentElement.dataset.theme;
});

test.each(["light", "dark"])("axe finds nothing in any tone, %s", async (theme) => {
  document.documentElement.dataset.theme = theme;
  render(<Badges />);
  await expect.element(page.getByText("info icon")).toBeVisible();
  await expectAccessible(container);
});

test("each tone looks different, and neutral is the one without `tone`", async () => {
  render(
    <>
      <Badges />
      <Badge data-testid="plain">plain</Badge>
    </>,
  );
  await expect.element(page.getByTestId("plain")).toBeVisible();
  const look = (element: Element) => {
    const { color, backgroundColor } = getComputedStyle(element);
    return `${color} ${backgroundColor}`;
  };
  const looks = tones.map((tone) =>
    look(page.getByText(tone, { exact: true }).element().parentElement!),
  );
  expect(new Set(looks).size).toBe(tones.length);
  expect(look(page.getByTestId("plain").element())).toBe(looks[0]);
});

test("screen readers get the text and not the icon", async () => {
  render(
    <Badge startIcon={<svg aria-label="Plus" role="img" viewBox="0 0 24 24" />}>Income</Badge>,
  );
  await expect.element(page.getByText("Income")).toBeVisible();
  expect(page.getByRole("img").elements()).toHaveLength(0);
});

test.each([
  ["false", false],
  ["null", null],
  ["an empty text", ""],
])("no room is kept for an icon that is %s", async (_name, startIcon) => {
  render(<Badge startIcon={startIcon}>Income</Badge>);
  await expect.element(page.getByText("Income")).toBeVisible();
  expect(container.firstElementChild!.childElementCount).toBe(1);
});

test.each([
  ["nothing", undefined],
  ["only an icon", <Plus />],
  ["only a space", " "],
])("a badge that says %s is reported", async (_name, children) => {
  const problems = watchProblems();
  render(<Badge>{children}</Badge>);
  await expect.poll(() => problems.join()).toContain("<Badge>: it has no text.");
});

test("a word that is too long breaks instead of sticking out", async () => {
  render(
    <div style={{ width: 120 }}>
      <Badge startIcon={<Plus />}>가나다라마바사아자차카타파하</Badge>
    </div>,
  );
  await expect.element(page.getByText("가나다라마바사아자차카타파하")).toBeVisible();
  const box = container.firstElementChild!;
  expect(box.scrollWidth).toBe(120);
  expect(box.getBoundingClientRect().height).toBeGreaterThan(40);
});

test("a ref, a class and `hidden`", async () => {
  const ref = createRef<HTMLSpanElement>();
  render(
    <>
      <Badge ref={ref} className="mine">
        Income
      </Badge>
      <Badge hidden data-testid="hidden">
        Hidden
      </Badge>
    </>,
  );
  await expect.element(page.getByText("Income")).toBeVisible();
  expect(ref.current).toBe(container.querySelector("span.mine"));
  expect(page.getByTestId("hidden").element().checkVisibility()).toBe(false);
});

test("server HTML has no inline styles and hydrates without a warning", async () => {
  const html = await commands.renderOnServer("badges");
  expect(html).not.toMatch(/<[^>]+\sstyle=|<style/);
  expect(await hydrateFully(html, <Badges />)).toEqual([]);
});
