import { Button, EmptyState } from "@tidebase-ui/react";
import { Plus } from "lucide-react";
import { createRef } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { commands, page } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { expectAccessible } from "./axe.ts";
import { Nothing } from "./fixture.tsx";
import { container, hydrateFully, render, watchProblems } from "./render.tsx";

const root = () => container.firstElementChild!;

afterEach(() => {
  delete document.documentElement.dataset.theme;
});

test.each(["light", "dark"])("axe finds nothing, %s", async (theme) => {
  document.documentElement.dataset.theme = theme;
  render(<Nothing />);
  await expect.element(page.getByText("No expenses yet")).toBeVisible();
  await expectAccessible(container);
});

test("the title is an <h2>, or the heading that the product picks, in the same size", async () => {
  render(<EmptyState>Nothing yet</EmptyState>);
  const title = (level: number) => page.getByRole("heading", { level, name: "Nothing yet" });
  await expect.element(title(2)).toBeVisible();
  const look = (element: Element) => {
    const { fontSize, fontWeight, margin } = getComputedStyle(element);
    return [fontSize, fontWeight, margin];
  };
  const before = look(title(2).element());
  expect(before).toEqual(["17px", "700", "0px"]);
  render(<EmptyState render={<h4>Nothing yet</h4>} />);
  await expect.element(title(4)).toBeVisible();
  expect(look(title(4).element())).toEqual(before);
});

test("the title wins over the text in `render`, but only if there is one", async () => {
  const problems = watchProblems();
  const title = () => container.querySelector("h3")?.textContent;
  render(<EmptyState render={<h3>Of the heading</h3>}>Its own</EmptyState>);
  await expect.poll(title).toBe("Its own");
  for (const nothing of [false, null, undefined, ""]) {
    render(
      <EmptyState key={String(nothing)} render={<h3>Of the heading</h3>}>
        {nothing}
      </EmptyState>,
    );
    await expect.poll(title).toBe("Of the heading");
  }
  render(<EmptyState render={<h3>Of the heading</h3>}>{0}</EmptyState>);
  await expect.poll(title).toBe("0");
  expect(problems).toEqual([]);
});

test("the button works, and the icon is not read", async () => {
  const onClick = vi.fn();
  render(
    <EmptyState
      icon={<svg aria-label="Plus" role="img" viewBox="0 0 24 24" />}
      action={<Button onClick={onClick}>Add</Button>}
    >
      Nothing yet
    </EmptyState>,
  );
  await page.getByRole("button", { name: "Add" }).click();
  expect(onClick).toHaveBeenCalledOnce();
  expect(page.getByRole("img").elements()).toHaveLength(0);
});

const Silent = () => null;
test.each([
  ["false", false],
  ["null", null],
  ["0", 0],
  ["an empty text", ""],
])("no room is kept for parts that are %s", async (_name, part) => {
  render(<EmptyState>Nothing yet</EmptyState>);
  await expect.element(page.getByText("Nothing yet")).toBeVisible();
  const before = root().getBoundingClientRect().height;
  render(
    <EmptyState icon={part} description={part} action={part} data-again="">
      Nothing yet
    </EmptyState>,
  );
  await expect.poll(() => root().hasAttribute("data-again")).toBe(true);
  expect(root().children).toHaveLength(1);
  expect(root().getBoundingClientRect().height).toBe(before);
  expect(root().textContent).toBe("Nothing yet");
});

test("no room is kept for a part that draws nothing", async () => {
  render(<EmptyState>Nothing yet</EmptyState>);
  await expect.element(page.getByText("Nothing yet")).toBeVisible();
  const before = root().getBoundingClientRect().height;
  render(
    <EmptyState description={<Silent />} action={<Silent />} data-again="">
      Nothing yet
    </EmptyState>,
  );
  await expect.poll(() => root().hasAttribute("data-again")).toBe(true);
  expect(root().getBoundingClientRect().height).toBe(before);
});

test("without a title, or with one that is no heading, it is reported", async () => {
  const problems = watchProblems();
  render(<EmptyState icon={<Plus />} />);
  await expect.poll(() => problems.join()).toContain("<EmptyState>: it has no title.");
  render(<EmptyState render={<p>Nothing yet</p>} />);
  await expect.poll(() => problems.join()).toContain("<EmptyState render>: the element has to be");
});

test("long words and two buttons fit on a narrow screen", async () => {
  render(
    <div style={{ width: 200 }}>
      <EmptyState
        description="가나다라마바사아자차카타파하가나다라마바사아자차카타파하"
        action={
          <>
            <Button>가나다라마바사아자차카타파하</Button>
            <Button>가져오기</Button>
          </>
        }
      >
        가나다라마바사아자차카타파하가나다라
      </EmptyState>
    </div>,
  );
  await expect.element(page.getByText("가져오기")).toBeVisible();
  expect(container.firstElementChild!.scrollWidth).toBe(200);
});

test("a ref, a class and `hidden`", async () => {
  const ref = createRef<HTMLDivElement>();
  render(
    <>
      <EmptyState ref={ref} className="mine">
        Nothing yet
      </EmptyState>
      <EmptyState hidden data-testid="hidden">
        Hidden
      </EmptyState>
    </>,
  );
  await expect.element(page.getByText("Nothing yet")).toBeVisible();
  expect(ref.current).toBe(container.querySelector("div.mine"));
  expect(page.getByTestId("hidden").element().checkVisibility()).toBe(false);
});

test("server HTML has no inline styles and hydrates without a warning", async () => {
  const html = await commands.renderOnServer("nothing");
  expect(html).not.toMatch(/<[^>]+\sstyle=|<style/);
  expect(await hydrateFully(html, <Nothing />)).toEqual([]);
});
