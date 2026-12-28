import { koMessages, MessagesProvider, Skeleton, SkeletonGroup } from "@tidebase-ui/react";
import { Activity, createRef, Suspense, use } from "react";
import { afterEach, expect, test } from "vitest";
import { commands, page } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { expectAccessible } from "./axe.ts";
import { Loading } from "./fixture.tsx";
import { container, hydrateFully, render, watchProblems } from "./render.tsx";

const said = () => document.querySelector("[data-tide-announcer]")?.textContent ?? "";
const wait = (time: number) => new Promise((done) => setTimeout(done, time));

afterEach(async () => {
  delete document.documentElement.dataset.theme;
  document.querySelector("[data-tide-announcer]")?.remove();
  await commands.emulateMedia({ reducedMotion: "no-preference" });
});

test.each(["light", "dark"])("axe finds nothing while it loads, %s", async (theme) => {
  document.documentElement.dataset.theme = theme;
  render(<Loading />);
  await expect.poll(said).toBe("불러오는 중");
  await expectAccessible(container);
});

test("screen readers get one word from the region, and nothing from the shapes", async () => {
  render(
    <SkeletonGroup data-testid="group">
      <Skeleton />
      <Skeleton variant="box" />
    </SkeletonGroup>,
  );
  await expect.poll(said).toBe("Loading");
  const group = page.getByTestId("group").element();
  const read = [...group.children].filter((it) => it.getAttribute("aria-hidden") !== "true");
  expect(read.map((it) => it.textContent)).toEqual(["Loading"]);
});

test("the word can be replaced", async () => {
  render(
    <MessagesProvider messages={koMessages}>
      <SkeletonGroup label="내역 불러오는 중">
        <Skeleton />
      </SkeletonGroup>
    </MessagesProvider>,
  );
  await expect.poll(said).toBe("내역 불러오는 중");
  await expect.element(page.getByText("내역 불러오는 중").first()).toBeInTheDocument();
});

test("once it is there, nothing is left of the loading", async () => {
  let arrive = (_text: string) => {};
  const list = new Promise<string>((done) => {
    arrive = done;
  });
  const List = () => <p>{use(list)}</p>;
  render(
    <Suspense
      fallback={
        <SkeletonGroup>
          <Skeleton />
        </SkeletonGroup>
      }
    >
      <List />
    </Suspense>,
  );
  await expect.poll(said).toBe("Loading");
  arrive("Lunch");
  await expect.element(page.getByText("Lunch")).toBeVisible();
  expect(said()).toBe("");
  expect(container.textContent).toBe("Lunch");
});

test("what is over at once is not mentioned", async () => {
  const group = (
    <SkeletonGroup>
      <Skeleton />
    </SkeletonGroup>
  );
  render(group);
  await expect.poll(() => container.textContent).toBe("Loading");
  render(<p>Lunch</p>);
  await wait(200);
  expect(said()).toBe("");
});

test("a region that nobody sees is not mentioned until it shows", async () => {
  const ui = (mode: "hidden" | "visible") => (
    <Activity mode={mode}>
      <SkeletonGroup>
        <Skeleton />
      </SkeletonGroup>
    </Activity>
  );
  render(ui("hidden"));
  await wait(250);
  expect(said()).toBe("");
  render(ui("visible"));
  await expect.poll(said).toBe("Loading");
  render(ui("hidden"));
  await expect.poll(said).toBe("");
});

test("less motion stops it, and otherwise it moves", async () => {
  render(<Loading />);
  await expect.poll(said).toBe("불러오는 중");
  const running = () =>
    document.getAnimations().filter((it) => {
      const { target } = it.effect as KeyframeEffect;
      return container.contains(target) && it.playState === "running";
    }).length;
  expect(running()).toBe(3);
  const box = container.querySelector('[class*="variants_box"]')!;
  const line = container.querySelector('[class*="variants_text"]')!;
  const look = () => [getComputedStyle(box).opacity, getComputedStyle(line, "::before").opacity];
  const before = look();
  await expect.poll(look).not.toEqual(before);
  await commands.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(running).toBe(0);
  for (let times = 0; times < 5; times++) {
    expect(look()).toEqual(["1", "1"]);
    await wait(120);
  }
});

test("a line is as high as the text that comes in its place", async () => {
  render(
    <div style={{ font: "20px/1.6 sans-serif", width: 200 }}>
      <SkeletonGroup>
        <Skeleton data-testid="line" />
      </SkeletonGroup>
      <div data-testid="text">Lunch</div>
    </div>,
  );
  await expect.element(page.getByTestId("text")).toBeVisible();
  const heightOf = (name: string) =>
    page.getByTestId(name).element().getBoundingClientRect().height;
  expect(heightOf("line")).toBeCloseTo(heightOf("text"), 0);
});

test("the product sets the size of a box", async () => {
  render(
    <SkeletonGroup>
      <Skeleton variant="box" data-testid="plain" />
      <Skeleton variant="box" data-testid="own" style={{ width: 100, height: 40 }} />
    </SkeletonGroup>,
  );
  await expect.element(page.getByTestId("own")).toBeVisible();
  const sizeOf = (name: string) => {
    const { width, height } = page.getByTestId(name).element().getBoundingClientRect();
    return { width, height };
  };
  expect(sizeOf("plain")).toEqual({
    width: container.getBoundingClientRect().width,
    height: 80,
  });
  expect(sizeOf("own")).toEqual({ width: 100, height: 40 });
});

test("a shape that nobody tells screen readers of is reported", async () => {
  const problems = watchProblems();
  render(<Skeleton />);
  await expect.poll(() => problems.join()).toContain("<Skeleton>: screen readers skip it");
});

test("a region of the product is as good", async () => {
  const problems = watchProblems();
  render(
    <section aria-busy="true" aria-label="Loading">
      <Skeleton data-testid="line" />
    </section>,
  );
  await expect.element(page.getByTestId("line")).toBeVisible();
  expect(problems).toEqual([]);
});

test("refs, classes and `hidden`", async () => {
  const [group, shape] = [createRef<HTMLDivElement>(), createRef<HTMLSpanElement>()];
  render(
    <>
      <SkeletonGroup ref={group} className="mine">
        <Skeleton ref={shape} className="line" />
        <Skeleton hidden data-testid="shape" />
      </SkeletonGroup>
      <SkeletonGroup hidden data-testid="group" label="Hidden">
        <Skeleton />
      </SkeletonGroup>
    </>,
  );
  await expect.poll(said).toBe("Loading");
  expect(group.current).toBe(container.querySelector("div.mine"));
  expect(shape.current).toBe(container.querySelector("span.line"));
  for (const name of ["shape", "group"]) {
    expect(page.getByTestId(name).element().checkVisibility()).toBe(false);
  }
});

test("server HTML has no inline styles and hydrates without a warning", async () => {
  const html = await commands.renderOnServer("loading");
  expect(html).not.toMatch(/<[^>]+\sstyle=|<style/);
  expect(await hydrateFully(html, <Loading />)).toEqual([]);
});
