import { Banner, Skeleton, SkeletonGroup } from "@tidebase-ui/react";
import { type ReactNode, Suspense, use, useEffect, useLayoutEffect, useRef } from "react";
import { afterEach, describe, expect, onTestFinished, test } from "vitest";
import { page } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { container, render } from "./render.tsx";

// What is drawn before it shows: in a dialog that opens a moment later, or in a closed <details>.

const wait = (time: number) => new Promise((done) => setTimeout(done, time));
const alerts = () => [...document.querySelectorAll('[role="alert"]')].map((it) => it.textContent);

afterEach(() => {
  for (const it of document.querySelectorAll("[data-tide-announcer]")) it.remove();
});

/** Everything that is said politely from now on, and in what tag. */
function listen() {
  const said: string[] = [];
  const observer = new MutationObserver((changes) => {
    for (const { target, addedNodes } of changes) {
      if (!(target as Element).matches("[data-tide-announcer]")) continue;
      for (const it of addedNodes)
        said.push(`${target.parentElement!.localName}: ${it.textContent}`);
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });
  onTestFinished(() => observer.disconnect());
  return said;
}

const news = (
  <>
    <Banner tone="success">Saved</Banner>
    <Banner tone="danger">Over budget</Banner>
    <SkeletonGroup>
      <Skeleton />
    </SkeletonGroup>
  </>
);

async function openPage(isStrict = true) {
  render(<p>Page</p>, { isStrict });
  await expect.element(page.getByText("Page")).toBeVisible();
}

describe.each([
  ["useEffect", useEffect],
  ["useLayoutEffect", useLayoutEffect],
])("a modal dialog that opens in %s", (_name, useSomeEffect) => {
  function Modal({ children }: { children: ReactNode }) {
    const dialog = useRef<HTMLDialogElement>(null);
    useSomeEffect(() => {
      const { current } = dialog;
      current!.showModal();
      return () => current!.close();
    }, []);
    return <dialog ref={dialog}>{children}</dialog>;
  }

  test.each([true, false])("everything in it is told in it, once, strict=%s", async (isStrict) => {
    await openPage(isStrict);
    const said = listen();
    render(
      <>
        <p>Page</p>
        <Modal>{news}</Modal>
      </>,
      { isStrict },
    );
    await expect.poll(() => [...said].sort()).toEqual(["dialog: Loading", "dialog: Success Saved"]);
    await wait(200);
    expect(said).toHaveLength(2);
    expect(alerts()).toEqual(["Important Over budget"]);
  });
});

describe("in a <details>", () => {
  const ui = (children: ReactNode, above = 0) => (
    <>
      <p>Page</p>
      <div style={{ height: above }} />
      <details>
        <summary>More</summary>
        {children}
      </details>
    </>
  );
  const toggle = () => container.querySelector("summary")!.click();

  test.each([
    ["on the screen", 0],
    ["below the screen", 3000],
  ])("it is told when that opens the first time, %s", async (_name, above) => {
    await openPage();
    const said = listen();
    render(ui(news, above));
    await wait(250);
    expect(said).toEqual([]);
    toggle();
    await expect.poll(() => [...said].sort()).toEqual(["body: Loading", "body: Success Saved"]);
    expect(alerts()).toEqual(["Important Over budget"]);
    // Browsers would read an alert again each time it shows.
    toggle();
    await expect.poll(alerts).toEqual([]);
    toggle();
    await wait(250);
    expect(said).toHaveLength(2);
    expect(alerts()).toEqual([]);
  });

  test("what is over at once after that is not mentioned", async () => {
    await openPage();
    const said = listen();
    const group = (
      <SkeletonGroup>
        <Skeleton />
      </SkeletonGroup>
    );
    render(ui(group));
    await wait(150);
    toggle();
    await wait(30);
    render(ui(<p>Lunch</p>));
    await wait(250);
    expect(said).toEqual([]);
  });
});

test("what is below the screen is told without scrolling there, and once", async () => {
  await openPage();
  const said = listen();
  render(
    <>
      <p>Page</p>
      <div style={{ height: 3000 }} />
      {news}
    </>,
  );
  await expect.poll(() => [...said].sort()).toEqual(["body: Loading", "body: Success Saved"]);
  window.scrollTo(0, 3000);
  await wait(250);
  window.scrollTo(0, 0);
  expect(said).toHaveLength(2);
  expect(alerts()).toHaveLength(1);
});

test("a banner that a <Suspense> hides while it waits again is no news after that", async () => {
  await openPage();
  let arrive = () => {};
  const more = new Promise<string>((done) => {
    arrive = () => done("More");
  });
  const More = () => use(more);
  const ui = (isWaiting: boolean) => (
    <Suspense fallback={<p>Waiting</p>}>
      <p>Page</p>
      <Banner tone="danger">Over budget</Banner>
      {isWaiting && <More />}
    </Suspense>
  );
  render(ui(false));
  await expect.poll(alerts).toHaveLength(1);
  render(ui(true));
  await expect.element(page.getByText("Waiting")).toBeVisible();
  arrive();
  await expect.element(page.getByText("Over budget")).toBeVisible();
  expect(alerts()).toEqual([]);
});
