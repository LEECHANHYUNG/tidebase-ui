import { Icon, koMessages, MessagesProvider, ProgressBar } from "@tidebase-ui/react";
import { type ComponentProps, createRef } from "react";
import { afterEach, expect, test } from "vitest";
import { commands, page } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { expectAccessible } from "./axe.ts";
import { Bars } from "./fixture.tsx";
import { container, hydrateFully, render, watchProblems } from "./render.tsx";

type Props = ComponentProps<typeof ProgressBar>;

afterEach(async () => {
  delete document.documentElement.dataset.theme;
  await commands.emulateMedia({ reducedMotion: "no-preference" });
});

const bar = () => container.querySelector('[role="meter"], [role="progressbar"]')!;
/** How much of the bar is filled, in pixels, and how long all of it is. */
function measure(element: Element = bar()) {
  const drawing = element.querySelector("svg")!;
  const widths = [...drawing.querySelectorAll("rect")].map(
    (it) => it.getBoundingClientRect().width,
  );
  return { filled: Math.max(0, ...widths), all: drawing.getBoundingClientRect().width };
}

test.each(["light", "dark"])("axe finds nothing in any state, %s", async (theme) => {
  document.documentElement.dataset.theme = theme;
  render(<Bars />);
  await expect.element(page.getByText("over nothing")).toBeVisible();
  await expectAccessible(container);
});

test("the product decides whether it is a progress bar or a meter", async () => {
  render(
    <>
      <ProgressBar kind="progress" label="Upload" value={40} />
      <ProgressBar kind="meter" label="Spent" value={1184300} max={1500000} />
    </>,
  );
  const upload = page.getByRole("progressbar", { name: "Upload", exact: true });
  await expect.element(upload).toHaveAttribute("aria-valuetext", "40%");
  const spent = page.getByRole("meter", { name: "Spent", exact: true });
  await expect.element(spent).toHaveAttribute("aria-valuetext", "79%");
  for (const text of ["Upload", "40%", "Spent", "79%"]) {
    await expect.element(page.getByText(text, { exact: true })).toBeVisible();
  }
});

test("the filled part is as long as the value", async () => {
  render(
    <div style={{ width: 300 }}>
      <ProgressBar kind="meter" label="Days" min={10} max={20} value={15} />
    </div>,
  );
  await expect.element(page.getByText("50%")).toBeVisible();
  expect(measure()).toEqual({ filled: 150, all: 300 });
  expect(bar().querySelector("svg")!.getBoundingClientRect().height).toBe(18);
});

/** What shows and what screen readers get has to be the same, and never `NaN` or `Infinity`. */
const values: [name: string, props: Omit<Props, "kind">, text: string, now: string, px: number][] =
  [
    ["empty", { value: 0 }, "0%", "0", 0],
    ["almost empty", { value: 0.2 }, "1%", "1", 18],
    ["almost full", { value: 99.7 }, "99%", "99", 299.1],
    ["full", { value: 100 }, "100%", "100", 300],
    ["a tiny bit off, as sums are", { value: 0.1 + 0.2, max: 0.3 }, "100%", "100", 300],
    ["just above the maximum", { value: 100.2 }, "101%", "100", 300],
    ["above the maximum", { value: 1_800_000, max: 1_500_000 }, "120%", "100", 300],
    ["below the minimum", { value: -30, max: 300 }, "−10%", "0", 0],
    ["nothing spent of a budget of 0", { value: 0, max: 0 }, "0%", "0", 0],
    ["spent from a budget of 0", { value: 5000, max: 0 }, "Over 100%", "100", 300],
    ["paid back into a budget of 0", { value: -5000, max: 0 }, "0%", "0", 0],
  ];
test.each(values)("%s", async (_name, props, text, now, px) => {
  const problems = watchProblems();
  render(
    <div style={{ width: 300 }}>
      <ProgressBar kind="meter" label="Spent" {...(props as { value: number })} />
    </div>,
  );
  await expect.element(page.getByText(text, { exact: true })).toBeVisible();
  const at = ["valuemin", "valuemax", "valuenow", "valuetext"].map((it) =>
    bar().getAttribute(`aria-${it}`),
  );
  expect(at).toEqual(["0", "100", now, text]);
  expect(measure().filled).toBeCloseTo(px, 0);
  expect(container.innerHTML).not.toMatch(/NaN|Infinity/);
  expect(problems).toEqual([]);
});

test.each([
  ["`value` is NaN", { value: Number.NaN }],
  ["`value` is Infinity", { value: Number.POSITIVE_INFINITY }],
  ["`value` is null", { value: null }],
  ["`value` is undefined", { value: undefined }],
  ['`value` is "50"', { value: "50" }],
  ["`max` is null", { value: 50, max: null }],
  ["`min` is 20, `max` is 10", { value: 15, min: 20, max: 10 }],
  ["`min` is NaN", { value: 15, min: Number.NaN }],
])("%s: the bar is empty, says so, and it is reported", async (name, props) => {
  const problems = watchProblems();
  render(<ProgressBar kind="meter" label="Spent" {...(props as unknown as { value: number })} />);
  await expect.element(page.getByText("Unknown")).toBeVisible();
  expect(bar().getAttribute("aria-valuetext")).toBe("Unknown");
  expect(bar().getAttribute("aria-valuenow")).toBe("0");
  expect(measure().filled).toBe(0);
  expect(container.innerHTML).not.toMatch(/NaN|Infinity/);
  await expect.poll(() => problems.join()).toContain(name);
});

test("the text can be replaced, on the screen and for screen readers", async () => {
  render(<ProgressBar kind="meter" label="Spent" value={3} max={5} valueText="3 of 5" />);
  await expect.element(page.getByText("3 of 5")).toBeVisible();
  expect(bar().getAttribute("aria-valuetext")).toBe("3 of 5");
  expect(container.textContent).not.toContain("60%");
});

test("the built-in words come from the provider", async () => {
  render(
    <MessagesProvider messages={koMessages}>
      <ProgressBar kind="meter" label="여행" value={5000} max={0} />
      <ProgressBar kind="progress" label="올리기" indeterminate />
    </MessagesProvider>,
  );
  await expect.element(page.getByText("100% 넘음")).toBeVisible();
  await expect.element(page.getByText("처리 중")).toBeVisible();
});

test("nobody knows how much is left: there is no value, and something moves", async () => {
  render(<ProgressBar kind="progress" label="Upload" value={40} indeterminate />);
  await expect.element(page.getByText("In progress")).toBeVisible();
  expect(bar().hasAttribute("aria-valuenow")).toBe(false);
  expect(bar().getAttribute("aria-valuetext")).toBe("In progress");
  expect(bar().hasAttribute("data-indeterminate")).toBe(true);
  expect(container.textContent).not.toContain("40%");
  const left = () => bar().querySelector("rect")!.getBoundingClientRect().left;
  const before = left();
  await expect.poll(left).not.toBe(before);
});

test("what is being done can be said also while nobody knows how much is left", async () => {
  const ui = (indeterminate: boolean) => (
    <ProgressBar
      kind="progress"
      label="Upload"
      value={40}
      valueText="Reading the receipt"
      indeterminate={indeterminate}
    />
  );
  render(ui(true));
  await expect.element(page.getByText("Reading the receipt")).toBeVisible();
  expect(bar().getAttribute("aria-valuetext")).toBe("Reading the receipt");
  expect(container.textContent).not.toContain("In progress");
  render(ui(false));
  await expect.poll(() => bar().getAttribute("aria-valuenow")).toBe("40");
  expect(bar().hasAttribute("data-indeterminate")).toBe(false);
});

test("with less motion nothing slides, and it does not look like a value", async () => {
  await commands.emulateMedia({ reducedMotion: "reduce" });
  render(<ProgressBar kind="progress" label="Upload" indeterminate />);
  await expect.element(page.getByText("In progress")).toBeVisible();
  const drawing = bar().querySelector("svg")!;
  const [animation] = drawing.getAnimations();
  animation!.pause();
  const { left } = drawing.getBoundingClientRect();
  for (const time of [400, 1000, 1500]) {
    animation!.currentTime = time;
    expect(drawing.getBoundingClientRect().left).toBe(left);
  }
  expect(measure()).toEqual({ filled: measure().all, all: measure().all });
});

test("a meter that is indeterminate is reported and shows its value", async () => {
  const problems = watchProblems();
  const props = { kind: "meter", value: 40, indeterminate: true } as unknown as Props;
  render(<ProgressBar {...props} label="Spent" />);
  await expect.element(page.getByText("40%")).toBeVisible();
  await expect.poll(() => problems.join()).toContain('a "meter" cannot be `indeterminate`');
});

test("without a label only the bar is drawn, named by another text on the page", async () => {
  const problems = watchProblems();
  render(
    <>
      <h2 id="spent">Spent this month</h2>
      <ProgressBar kind="meter" aria-labelledby="spent" value={79} />
    </>,
  );
  const meter = page.getByRole("meter", { name: "Spent this month" });
  await expect.element(meter).toHaveAttribute("aria-valuetext", "79%");
  expect(meter.element().textContent).toBe("");
  expect(problems).toEqual([]);
});

test("a picture that says something is a name as well", async () => {
  const problems = watchProblems();
  render(
    <>
      <h2 id="icon">
        <Icon label="Spent">
          <svg viewBox="0 0 24 24" />
        </Icon>
      </h2>
      <img id="picture" alt="Saved" />
      <span id="empty">
        <img alt="" />
      </span>
      <ProgressBar kind="meter" aria-labelledby="icon" value={79} />
      <ProgressBar kind="meter" aria-labelledby="picture" value={79} />
    </>,
  );
  await expect.element(page.getByRole("meter", { name: "Spent" })).toBeInTheDocument();
  await expect.element(page.getByRole("meter", { name: "Saved" })).toBeInTheDocument();
  // The bar looks for its name a moment after it is drawn.
  await new Promise((done) => setTimeout(done, 50));
  expect(problems).toEqual([]);
  render(<ProgressBar kind="meter" aria-labelledby="empty" value={79} />);
  await expect.poll(() => problems.join()).toContain("<ProgressBar>: it has no name");
});

test.each([
  ["nothing", {}],
  ["an empty label", { label: " " }],
  ["an id that is not there", { "aria-labelledby": "gone" }],
])("a bar that is named by %s is reported", async (_name, props) => {
  const problems = watchProblems();
  render(<ProgressBar kind="meter" value={79} {...props} />);
  await expect.poll(() => problems.join()).toContain("<ProgressBar>: it has no name");
});

test("a long label and a long value fit on a narrow screen", async () => {
  render(
    <div style={{ width: 160 }}>
      <ProgressBar
        kind="meter"
        label="가나다라마바사아자차카타파하가나다라마바"
        value={79}
        valueText="1,234,567,890,000원 중 1,184,300원"
      />
    </div>,
  );
  await expect.element(page.getByText("1,234,567,890,000원 중 1,184,300원")).toBeVisible();
  expect(container.firstElementChild!.scrollWidth).toBe(160);
});

test("where text runs from right to left, the bar fills from the right", async () => {
  render(
    <div dir="rtl" style={{ width: 300 }}>
      <ProgressBar kind="meter" label="Spent" value={50} />
    </div>,
  );
  await expect.element(page.getByText("50%")).toBeVisible();
  const track = bar().querySelector("svg")!.getBoundingClientRect();
  const filled = bar().querySelector("rect:last-child")!.getBoundingClientRect();
  expect(filled.right).toBeCloseTo(track.right, 0);
  expect(filled.left).toBeCloseTo(track.left + 150, 0);
});

test("a ref, a class and `hidden`", async () => {
  const ref = createRef<HTMLDivElement>();
  render(
    <>
      <ProgressBar ref={ref} className="mine" kind="meter" label="Spent" value={1} />
      <ProgressBar hidden data-testid="hidden" kind="meter" label="Hidden" value={1} />
    </>,
  );
  await expect.element(page.getByText("Spent")).toBeVisible();
  expect(ref.current).toBe(container.querySelector("div.mine"));
  expect(page.getByTestId("hidden").element().checkVisibility()).toBe(false);
});

test("the HTML of the server has the right length already, without inline styles", async () => {
  const html = await commands.renderOnServer("bars");
  expect(html).not.toMatch(/<[^>]+\sstyle="(?!display:grid)|<style/);
  container.innerHTML = html;
  const spent = [...container.querySelectorAll('[role="meter"]')].find(
    (it) => it.getAttribute("aria-label") === "most",
  )!;
  const { filled, all } = measure(spent);
  expect(filled / all).toBeCloseTo(1184300 / 1500000, 2);
  expect(await hydrateFully(html, <Bars />)).toEqual([]);
});
