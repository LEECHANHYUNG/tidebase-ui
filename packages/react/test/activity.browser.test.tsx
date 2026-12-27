import {
  Button,
  Field,
  FilterChips,
  FilterChipsItem,
  SegmentedControl,
  SegmentedControlItem,
  TextField,
} from "@tidebase-ui/react";
import { Activity, useState } from "react";
import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { container, render, watchProblems } from "./render.tsx";
// Without it, what only screen readers get takes up room and moves everything below it.
import "@tidebase-ui/react/styles.css";

/**
 * Forms with several steps, where the step before is hidden and not gone. React runs no
 * effect of what is hidden, so only what the tags do by themselves goes on. A `TextField` in
 * the same step shows how it has to be.
 */

const radio = (name: string) => page.getByRole("radio", { name, exact: true });
const press = async (name: string) => {
  await page.getByRole("button", { name, exact: true }).click();
  await settle();
};
const settle = () => new Promise((done) => setTimeout(done, 80));
const form = () => container.querySelector("form")!;
const dataOf = () => {
  const data = new FormData(form());
  return { kind: data.get("kind"), shop: data.get("shop") };
};
/** Also what is hidden. */
const chosen = () =>
  [...container.querySelectorAll('[role="radio"][aria-checked="true"]')].map(
    (it) => it.textContent,
  );

/** What the test does to the product from outside. */
let product: {
  set(value: string): void;
  list(values: string[]): void;
  draw(): void;
};

function Steps({
  isHeld,
  action,
  onReset,
  onInput,
  isLeaving = false,
  error,
}: {
  isHeld: boolean;
  action?: (data: FormData) => void;
  onReset?: (event: { preventDefault(): void }) => void;
  onInput?: () => void;
  /** Goes on to the next step as soon as something is chosen. */
  isLeaving?: boolean;
  error?: string;
}) {
  const [step, setStep] = useState(1);
  const [value, setValue] = useState("out");
  const [shop, setShop] = useState("old");
  const [list, setList] = useState(["out", "in", "moved"]);
  const [times, setTimes] = useState(0);
  product = {
    set(next) {
      setValue(next);
      setShop(next);
    },
    list: setList,
    draw: () => setTimes(times + 1),
  };
  const held = isHeld ? { value } : { defaultValue: "out" };
  const text = isHeld ? { value: shop, onValueChange: setShop } : { defaultValue: "old" };
  return (
    <form action={action} onReset={onReset} onInput={onInput}>
      <Activity mode={step === 1 ? "visible" : "hidden"}>
        <Field label="Kind" description={`Drawn ${times} times`} error={error}>
          <SegmentedControl
            name="kind"
            {...(held as { defaultValue: string })}
            onValueChange={(next) => {
              setValue(next);
              if (isLeaving) setStep(2);
            }}
          >
            {list.map((it) => (
              <SegmentedControlItem key={it} value={it}>
                {it}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        </Field>
        <TextField aria-label="Shop" name="shop" {...text} />
      </Activity>
      <Button onClick={() => setStep(1)}>Back</Button>
      <Button onClick={() => setStep(2)}>Next</Button>
      <Button type="submit">Save</Button>
    </form>
  );
}

const choose = async () => {
  await radio("in").click();
  await page.getByRole("textbox", { name: "Shop" }).fill("new");
};

describe.each([
  ["held by the product", true],
  ["kept by the component", false],
])("a hidden step, %s", (_name, isHeld) => {
  test("what was chosen is sent, also after it is drawn again", async () => {
    const sent: unknown[] = [];
    const action = () => void sent.push(dataOf());
    render(<Steps isHeld={isHeld} action={action} />);
    await choose();
    await press("Next");
    await expect.element(page.getByRole("button", { name: "Next" })).toBeVisible();
    expect(container.querySelector("[role=radio]")!.checkVisibility()).toBe(false);
    product.draw();
    await settle();
    await press("Save");
    expect(sent).toEqual([{ kind: "in", shop: "new" }]);
  });

  test("a second time after React has reset the form, and back again", async () => {
    const problems = watchProblems();
    const sent: unknown[] = [];
    const action = (data: FormData) =>
      void sent.push({ kind: data.get("kind"), shop: data.get("shop") });
    render(<Steps isHeld={isHeld} action={action} />);
    await choose();
    await press("Next");
    await press("Save");
    await press("Save");
    const kept = { kind: "in", shop: "new" };
    const second = isHeld ? kept : { kind: "out", shop: "old" };
    expect(sent).toEqual([kept, second]);
    await press("Back");
    expect(chosen()).toEqual([second.kind]);
    expect(dataOf()).toEqual(second);
    // It works as before.
    await radio("moved").click();
    await expect.poll(chosen).toEqual(["moved"]);
    expect(dataOf().kind).toBe("moved");
    (radio("moved").element() as HTMLElement).focus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect.poll(chosen).toEqual(["in"]);
    expect(dataOf().kind).toBe("in");
    await settle();
    expect(problems).toEqual([]);
  });

  test.each([false, true])("`form.reset()`, stopped by the product: %s", async (isStopped) => {
    const onReset = (event: { preventDefault(): void }) => {
      if (isStopped) event.preventDefault();
    };
    render(<Steps isHeld={isHeld} onReset={onReset} />);
    await choose();
    await press("Next");
    form().reset();
    const expected =
      isHeld || isStopped ? { kind: "in", shop: "new" } : { kind: "out", shop: "old" };
    // From the next line on, and it stays that way.
    expect(dataOf()).toEqual(expected);
    await settle();
    expect(dataOf()).toEqual(expected);
    product.draw();
    await settle();
    expect(dataOf()).toEqual(expected);
    await press("Back");
    expect(chosen()).toEqual([expected.kind]);
    expect(dataOf()).toEqual(expected);
  });

  test("choosing can hide the step itself", async () => {
    const onInput = vi.fn();
    render(<Steps isHeld={isHeld} isLeaving onInput={onInput} error="Not that one." />);
    await expect.element(page.getByText("Not that one.")).toBeVisible();
    await radio("in").click();
    await expect.poll(() => dataOf().kind).toBe("in");
    await settle();
    expect(dataOf().kind).toBe("in");
    expect(onInput).toHaveBeenCalledTimes(1);
    // The answer of the server to the next one arrives while it is hidden, and has to show.
    render(<Steps isHeld={isHeld} isLeaving onInput={onInput} error="Not this one either." />);
    await settle();
    await press("Back");
    expect(onInput).toHaveBeenCalledTimes(1);
    expect(chosen()).toEqual(["in"]);
    await expect.element(page.getByText("Not this one either.")).toBeVisible();
    await radio("moved").click();
    await press("Back");
    await expect.element(page.getByText("Not this one either.")).not.toBeInTheDocument();
  });

  test("a press reaches the item while a screen reader is told of the error", async () => {
    render(<Steps isHeld={isHeld} isLeaving error="Not that one." />);
    const region = () => document.querySelector("[data-tide-announcer]");
    await expect.poll(() => region()?.textContent).toBe("Kind: Not that one.");
    // Where it is for everything that is drawn after the first message. The words go as soon
    // as focus arrives, in the middle of the press. If they took up room, the item would move
    // away before the mouse is let go, and there would be no click on it.
    document.body.prepend(region()!);
    await radio("in").click();
    await expect.poll(() => dataOf().kind).toBe("in");
    await press("Back");
    expect(chosen()).toEqual(["in"]);
  });

  test("an item that goes away meanwhile takes its value along, and brings it back", async () => {
    watchProblems();
    render(<Steps isHeld={isHeld} />);
    await choose();
    await press("Next");
    product.list(["out", "moved"]);
    await expect.poll(() => dataOf().kind).toBe(null);
    product.list(["out", "in"]);
    await expect.poll(() => dataOf().kind).toBe("in");
    await press("Back");
    expect(chosen()).toEqual(["in"]);
    expect(dataOf().kind).toBe("in");
  });
});

test("a reset goes back to a value whose item is gone meanwhile: nothing is sent", async () => {
  watchProblems();
  render(<Steps isHeld={false} />);
  await choose();
  await press("Next");
  product.list(["in", "moved"]);
  await settle();
  expect(dataOf().kind).toBe("in");
  form().reset();
  expect(dataOf().kind).toBe(null);
  await settle();
  expect(dataOf().kind).toBe(null);
  product.list(["out", "in"]);
  await expect.poll(() => dataOf().kind).toBe("out");
  await press("Back");
  expect(chosen()).toEqual(["out"]);
  expect(dataOf().kind).toBe("out");
});

test("a value that the product changes meanwhile is sent, and shows later", async () => {
  const problems = watchProblems();
  render(<Steps isHeld />);
  await choose();
  await press("Next");
  product.set("moved");
  await expect.poll(dataOf).toEqual({ kind: "moved", shop: "moved" });
  await press("Back");
  expect(chosen()).toEqual(["moved"]);
  expect(dataOf()).toEqual({ kind: "moved", shop: "moved" });
  await settle();
  expect(problems).toEqual([]);
});

test("the same together with other items, also when nothing was chosen before", async () => {
  watchProblems();
  render(<Steps isHeld />);
  await expect.element(radio("out")).toBeChecked();
  product.list(["pay", "gift"]);
  await expect.poll(() => dataOf().kind).toBe(null);
  await press("Next");
  product.set("gift");
  await expect.poll(() => dataOf().kind).toBe("gift");
  product.list(["food", "bus"]);
  product.set("bus");
  await expect.poll(() => dataOf().kind).toBe("bus");
  await settle();
  expect(dataOf().kind).toBe("bus");
  await press("Back");
  expect(chosen()).toEqual(["bus"]);
  expect(dataOf().kind).toBe("bus");
});

test("a step that starts hidden sends its first value", async () => {
  function Later() {
    const [isShown, setIsShown] = useState(false);
    return (
      <form>
        <Activity mode={isShown ? "visible" : "hidden"}>
          <SegmentedControl aria-label="Kind" name="kind" defaultValue="in">
            <SegmentedControlItem value="out">out</SegmentedControlItem>
            <SegmentedControlItem value="in">in</SegmentedControlItem>
          </SegmentedControl>
        </Activity>
        <Button onClick={() => setIsShown(true)}>Show</Button>
      </form>
    );
  }
  const problems = watchProblems();
  render(<Later />);
  await expect.poll(() => container.querySelector("select")).not.toBeNull();
  form().reset();
  await settle();
  expect(dataOf().kind).toBe("in");
  await press("Show");
  await radio("out").click();
  await expect.poll(() => dataOf().kind).toBe("out");
  expect(problems).toEqual([]);
});

test.each(["visible", "hidden"] as const)("nothing listens once it is gone, %s", async (mode) => {
  const listening = new Set<unknown>();
  for (const place of [window, document] as EventTarget[]) {
    const add = place.addEventListener.bind(place);
    const remove = place.removeEventListener.bind(place);
    vi.spyOn(place, "addEventListener").mockImplementation((...args: Parameters<typeof add>) => {
      if (args[0] === "reset") listening.add(args[1]);
      add(...args);
    });
    vi.spyOn(place, "removeEventListener").mockImplementation(
      (...args: Parameters<typeof remove>) => {
        if (args[0] === "reset") listening.delete(args[1]);
        remove(...args);
      },
    );
  }
  const step = (mode: "visible" | "hidden") => (
    <form>
      <Activity mode={mode}>
        <SegmentedControl aria-label="Kind" name="kind" defaultValue="out">
          <SegmentedControlItem value="out">out</SegmentedControlItem>
        </SegmentedControl>
      </Activity>
    </form>
  );
  render(step("visible"));
  await expect.element(radio("out")).toBeVisible();
  render(step(mode));
  await settle();
  expect(listening.size).toBeGreaterThan(0);
  render(<form />);
  await settle();
  expect(listening.size).toBe(0);
});

test("filter chips that are on stay on", async () => {
  const problems = watchProblems();
  const chips = (mode: "visible" | "hidden") => (
    <Activity mode={mode}>
      <FilterChips aria-label="Letters" defaultValue={["a"]}>
        <FilterChipsItem value="a">a</FilterChipsItem>
        <FilterChipsItem value="b">b</FilterChipsItem>
      </FilterChips>
    </Activity>
  );
  const on = () =>
    [...container.querySelectorAll('[aria-pressed="true"]')].map((it) => it.textContent).join("");
  render(chips("visible"));
  await page.getByRole("button", { name: "b" }).click();
  await expect.poll(on).toBe("ab");
  render(chips("hidden"));
  await settle();
  render(chips("visible"));
  await settle();
  expect(on()).toBe("ab");
  await page.getByRole("button", { name: "a" }).click();
  await expect.poll(on).toBe("b");
  expect(problems).toEqual([]);
});
