import { FilterChips, FilterChipsItem, type FilterChipsProps } from "@tidebase-ui/react";
import { Plus } from "lucide-react";
import { createRef, useState } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { expectAccessible } from "./axe.ts";
import { Choices } from "./fixture.tsx";
import { TAB } from "./keys.ts";
import { container, render, watchProblems } from "./render.tsx";

const chip = (name: string) => page.getByRole("button", { name, exact: true });
const areaOf = (element: Element) => element.getBoundingClientRect();
const on = () =>
  [...container.querySelectorAll('[aria-pressed="true"]')].map((it) => it.textContent).join();
const names = ["식비", "생활", "여가", "교통", "기타"];

const Chips = ({
  items = names,
  off = [],
  ...props
}: Partial<FilterChipsProps> & { items?: string[]; off?: string[] }) => (
  <FilterChips aria-label="분류" {...props}>
    {items.map((name) => (
      <FilterChipsItem key={name} value={name} disabled={off.includes(name)}>
        {name}
      </FilterChipsItem>
    ))}
  </FilterChips>
);

afterEach(() => {
  document.documentElement.removeAttribute("data-theme");
});

test.each(["light", "dark"])("axe finds nothing in any state, %s", async (theme) => {
  document.documentElement.dataset.theme = theme;
  render(<Choices />);
  await expect.element(chip("Food").first()).toBeVisible();
  await expectAccessible(container);
});

describe("turning chips on and off", () => {
  test("it reads as a group of buttons that are pressed or not", async () => {
    render(<Chips defaultValue={["생활"]} />);
    await expect.element(page.getByRole("group", { name: "분류" })).toBeVisible();
    await expect.element(chip("생활")).toHaveAttribute("aria-pressed", "true");
    await expect.element(chip("식비")).toHaveAttribute("aria-pressed", "false");
  });

  test("each press turns one on or off, and `onValueChange` gets all that are on", async () => {
    const onValueChange = vi.fn();
    render(<Chips onValueChange={onValueChange} />);
    await expect.element(chip("식비")).toBeVisible();
    expect(on()).toBe("");
    await chip("여가").click();
    await chip("식비").click();
    await expect.poll(on).toBe("식비,여가");
    await chip("여가").click();
    await expect.poll(on).toBe("식비");
    await chip("식비").click();
    await expect.poll(on).toBe("");
    expect(onValueChange.mock.calls).toEqual([[["여가"]], [["여가", "식비"]], [["식비"]], [[]]]);
  });

  test("Tab goes from chip to chip, Space and Enter press, arrow keys do nothing", async () => {
    render(<Chips off={["생활"]} />);
    await expect.element(chip("식비")).toBeVisible();
    await userEvent.keyboard(`${TAB} `);
    await expect.element(chip("식비")).toHaveFocus();
    await expect.poll(on).toBe("식비");
    await userEvent.keyboard("{ArrowRight}{ArrowDown}{End}");
    await expect.element(chip("식비")).toHaveFocus();
    await userEvent.keyboard(`${TAB}{Enter}`);
    await expect.element(chip("여가")).toHaveFocus();
    await expect.poll(on).toBe("식비,여가");
    await userEvent.keyboard("{Enter}");
    await expect.poll(on).toBe("식비");
  });

  test("the product can hold the value, and turn all of them off", async () => {
    function Held() {
      const [value, setValue] = useState<string[]>(["식비"]);
      return (
        <>
          <Chips value={value} onValueChange={setValue} />
          <button onClick={() => setValue([])}>All</button>
        </>
      );
    }
    render(<Held />);
    await chip("교통").click();
    await expect.poll(on).toBe("식비,교통");
    await chip("All").click();
    await expect.poll(on).toBe("");
    await chip("교통").click();
    await expect.poll(on).toBe("교통");
  });

  test("a value that the product does not accept is not shown", async () => {
    const onValueChange = vi.fn();
    render(<Chips value={["식비"]} onValueChange={onValueChange} />);
    await chip("생활").click();
    await chip("생활").click();
    expect(on()).toBe("식비");
    expect(onValueChange.mock.calls).toEqual([[["식비", "생활"]], [["식비", "생활"]]]);
  });

  test("disabled: a single chip, all of them, and a <fieldset> around them", async () => {
    render(<Chips defaultValue={["식비"]} off={["식비"]} />);
    await expect.element(chip("식비")).toBeDisabled();
    await expect.element(chip("생활")).toBeEnabled();
    expect(on()).toBe("식비");
    render(<Chips key="all" disabled />);
    await expect.element(chip("기타")).toBeDisabled();
    await expect
      .element(page.getByRole("group", { name: "분류" }))
      .toHaveAttribute("aria-disabled", "true");
    render(
      <fieldset disabled>
        <Chips />
      </fieldset>,
    );
    await expect.element(chip("기타")).toBeDisabled();
  });

  test("inside a form it sends neither the form nor a value", async () => {
    const onSubmit = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Chips defaultValue={["식비"]} />
      </form>,
    );
    await chip("생활").click();
    expect(onSubmit).not.toHaveBeenCalled();
    expect([...new FormData(container.querySelector("form")!)]).toEqual([]);
  });
});

describe("the look", () => {
  test("five chips fit on a screen that is 320px wide, and pressing them moves none", async () => {
    render(
      <div style={{ width: 320 - 2 * 16 }}>
        <Chips />
      </div>,
    );
    await expect.element(chip("기타")).toBeVisible();
    const places = () =>
      names.map((name) => {
        const { left, top, width, height } = areaOf(chip(name).element());
        return [left, top, width, height].map((it) => it.toFixed(2)).join();
      });
    const before = places();
    expect(new Set(names.map((name) => areaOf(chip(name).element()).top)).size).toBe(2);
    for (const name of names) {
      const { right, height } = areaOf(chip(name).element());
      expect(right).toBeLessThanOrEqual(areaOf(container).left + 288);
      expect(height).toBeCloseTo(44, 0);
    }
    for (const name of names) {
      await chip(name).click();
      expect(places()).toEqual(before);
    }
    expect(on()).toBe(names.join());
  });

  test("`className`, `ref`, `hidden` and HTML attributes reach the tags", async () => {
    const ref = createRef<HTMLDivElement>();
    const itemRef = createRef<HTMLButtonElement>();
    const onClick = vi.fn();
    render(
      <FilterChips aria-label="분류" className="mine" data-mine="" ref={ref}>
        <FilterChipsItem value="a" className="own" onClick={onClick} ref={itemRef}>
          A
        </FilterChipsItem>
        <FilterChipsItem value="b" startIcon={<Plus />} hidden>
          B
        </FilterChipsItem>
      </FilterChips>,
    );
    await chip("A").click();
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(ref.current!.matches(".mine[data-mine][role=group]")).toBe(true);
    expect(itemRef.current!.matches("button.own")).toBe(true);
    expect(ref.current!.lastElementChild!.checkVisibility()).toBe(false);
  });
});

test("a group without a name warns", async () => {
  const problems = watchProblems();
  render(
    <FilterChips>
      <FilterChipsItem value="a">A</FilterChipsItem>
    </FilterChips>,
  );
  await expect.poll(() => String(problems)).toContain("no name for screen readers");
});
