import { Card, CardTitle } from "@tidebase-ui/react";
import { createRef } from "react";
import { afterEach, expect, test } from "vitest";
import { page } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { expectAccessible } from "./axe.ts";
import { container, render, watchProblems } from "./render.tsx";

const heading = () => page.getByRole("heading");

afterEach(() => {
  delete document.documentElement.dataset.theme;
});

test.each(["light", "dark"])("axe finds nothing on a card, %s", async (theme) => {
  document.documentElement.dataset.theme = theme;
  render(
    <Card>
      <CardTitle end="40,500 spent">Today</CardTitle>
      <CardTitle size="small" end="40,500 spent">
        Yesterday
      </CardTitle>
      <p>Text</p>
    </Card>,
  );
  await expect.element(page.getByText("Today")).toBeVisible();
  await expectAccessible(container);
});

test("it looks like the card of the design", async () => {
  render(<Card data-testid="card">Text</Card>);
  await expect.element(page.getByTestId("card")).toBeVisible();
  const { borderRadius, padding, boxShadow } = getComputedStyle(page.getByTestId("card").element());
  expect({ borderRadius, padding }).toEqual({ borderRadius: "26px", padding: "20px" });
  expect(boxShadow).not.toBe("none");
});

test("the title is an <h2>, or the heading that the product picks, in the same size", async () => {
  render(<CardTitle>Today</CardTitle>);
  await expect.element(page.getByRole("heading", { level: 2, name: "Today" })).toBeVisible();
  const before = getComputedStyle(heading().element());
  const look = [before.fontSize, before.fontWeight, before.margin];
  expect(look).toEqual(["17px", "700", "0px"]);
  render(<CardTitle render={<h4>Today</h4>} />);
  await expect.element(page.getByRole("heading", { level: 4, name: "Today" })).toBeVisible();
  const after = getComputedStyle(heading().element());
  expect([after.fontSize, after.fontWeight, after.margin]).toEqual(look);
});

test("what is at the end is not part of the heading", async () => {
  render(<CardTitle end="40,500 spent">Today</CardTitle>);
  await expect.element(heading()).toHaveAccessibleName("Today");
  const end = page.getByText("40,500 spent").element();
  expect(end.getBoundingClientRect().right).toBeCloseTo(
    container.firstElementChild!.getBoundingClientRect().right,
    0,
  );
});

test("a `render` that is no heading is reported", async () => {
  const problems = watchProblems();
  render(<CardTitle render={<p>Today</p>} />);
  await expect
    .poll(() => problems.join())
    .toContain(
      "<CardTitle render>: the element has to be a heading, such as `<h3>`, but it is <p>",
    );
});

test("refs, classes and `hidden`", async () => {
  const [card, title] = [createRef<HTMLDivElement>(), createRef<HTMLHeadingElement>()];
  render(
    <>
      <Card ref={card} className="mine">
        <CardTitle ref={title} className="box" id="today">
          Today
        </CardTitle>
        <CardTitle hidden data-testid="gone">
          Gone
        </CardTitle>
      </Card>
      <Card hidden data-testid="hidden">
        Hidden
      </Card>
    </>,
  );
  await expect.element(heading()).toBeVisible();
  expect(card.current).toBe(container.querySelector("div.mine"));
  expect(title.current).toBe(container.querySelector(".box > h2#today"));
  for (const name of ["gone", "hidden"]) {
    expect(page.getByTestId(name).element().checkVisibility()).toBe(false);
  }
});
