import {
  Button,
  Field,
  SegmentedControl,
  SegmentedControlItem,
  type SegmentedControlProps,
  TextField,
} from "@tidebase-ui/react";
import { Plus } from "lucide-react";
import {
  Activity,
  type ComponentProps,
  createRef,
  type ReactNode,
  useActionState,
  useEffect,
  useRef,
  useState,
} from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, test, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { expectAccessible } from "./axe.ts";
import { Choices } from "./fixture.tsx";
import { SHIFT_TAB, TAB } from "./keys.ts";
import { container, hydrate, render, watchProblems } from "./render.tsx";

const group = (name = "Kind") => page.getByRole("radiogroup", { name, exact: true });
const radio = (name: string) => page.getByRole("radio", { name, exact: true });
const areaOf = (element: Element) => element.getBoundingClientRect();
const chosen = () =>
  [...container.querySelectorAll('[role="radio"][aria-checked="true"]')]
    .map((it) => it.textContent)
    .join();
const focused = () => document.activeElement?.textContent;
const errorOf = () => container.querySelector("[id$=-error]")?.textContent ?? "";
/** Longer than anything here waits before it does something. */
const settle = () => new Promise((done) => setTimeout(done, 80));

type Props = Partial<Omit<SegmentedControlProps, "value" | "defaultValue">> & {
  value?: string;
  defaultValue?: string;
};
const Items = () => (
  <>
    <SegmentedControlItem value="out">Out</SegmentedControlItem>
    <SegmentedControlItem value="in">In</SegmentedControlItem>
    <SegmentedControlItem value="moved">Moved</SegmentedControlItem>
  </>
);
const Kind = ({ children = <Items />, ...props }: Props) => (
  <SegmentedControl
    {...((props.value === undefined ? { defaultValue: "out" } : {}) as { defaultValue: string })}
    {...(props as object)}
  >
    {children}
  </SegmentedControl>
);
const inField = (props: Props = {}, field: Partial<ComponentProps<typeof Field>> = {}) => (
  <Field label="Kind" {...field}>
    <Kind {...props} />
  </Field>
);
const Save = () => <Button type="submit">Save</Button>;
/** Safari does not give focus to a button that is clicked, so this uses the keyboard. */
async function save() {
  (page.getByRole("button", { name: "Save" }).element() as HTMLElement).focus();
  await userEvent.keyboard("{Enter}");
}
const dataOf = () => [...new FormData(container.querySelector("form")!)];

afterEach(() => {
  document.querySelector("[data-tide-announcer]")?.remove();
  document.documentElement.removeAttribute("data-theme");
  (document.activeElement as HTMLElement | null)?.blur();
});

test.each(["light", "dark"])("axe finds nothing in any state, %s", async (theme) => {
  document.documentElement.dataset.theme = theme;
  render(<Choices />);
  await expect.element(group("normal chips")).toBeVisible();
  await expectAccessible(container);
});

describe("choosing", () => {
  test("it reads as a radiogroup with radios", async () => {
    render(inField());
    await expect.element(group()).toBeVisible();
    await expect.element(radio("Out")).toBeChecked();
    await expect.element(radio("In")).not.toBeChecked();
    expect(container.querySelectorAll("[role=radio]")).toHaveLength(3);
  });

  test("going back before the product has answered goes back, and the form has that too", async () => {
    const asked: string[] = [];
    function Late() {
      const [value, setValue] = useState("out");
      return (
        <form>
          {inField({
            value,
            name: "kind",
            onValueChange(next) {
              asked.push(next);
              setTimeout(() => setValue(next), 150);
            },
          })}
        </form>
      );
    }
    render(<Late />);
    await expect.element(radio("Out")).toBeVisible();
    (radio("Out").element() as HTMLElement).focus();
    await userEvent.keyboard("{ArrowRight}{ArrowLeft}");
    expect([focused(), asked]).toEqual(["Out", ["in", "out"]]);
    await new Promise((done) => setTimeout(done, 400));
    expect([focused(), chosen(), dataOf()]).toEqual(["Out", "Out", [["kind", "out"]]]);
  });

  test("going back leaves nothing that would count as a change once it is hidden", async () => {
    const ui = (mode: "visible" | "hidden") => (
      <form>
        <Activity mode={mode}>
          {inField(
            { value: "out", name: "kind", onValueChange: () => {} },
            { error: "From the server" },
          )}
        </Activity>
      </form>
    );
    render(ui("visible"));
    await expect.element(radio("Out")).toBeVisible();
    const onInput = vi.fn();
    container.addEventListener("input", onInput);
    (radio("Out").element() as HTMLElement).focus();
    await userEvent.keyboard("{ArrowRight}{ArrowLeft}");
    render(ui("hidden"));
    await expect
      .poll(() => container.querySelector("[role=radiogroup]")!.checkVisibility())
      .toBe(false);
    await settle();
    expect(onInput).not.toHaveBeenCalled();
    render(ui("visible"));
    await expect.element(radio("Out")).toBeVisible();
    expect([chosen(), errorOf(), dataOf()]).toEqual(["Out", "From the server", [["kind", "out"]]]);
  });

  test("a press chooses, and `onValueChange` hears of it once", async () => {
    const onValueChange = vi.fn();
    render(inField({ onValueChange }));
    await radio("In").click();
    await expect.element(radio("In")).toBeChecked();
    expect(chosen()).toBe("In");
    await radio("In").click();
    expect(onValueChange.mock.calls).toEqual([["in"]]);
  });

  test("Tab enters at the chosen item and leaves in one step, in both directions", async () => {
    render(
      <>
        <a href="#before">Before</a>
        {inField({ defaultValue: "in" })}
        <a href="#after">After</a>
      </>,
    );
    await expect.element(radio("In")).toBeVisible();
    (page.getByText("Before").element() as HTMLElement).focus();
    await userEvent.keyboard(TAB);
    await expect.element(radio("In")).toHaveFocus();
    await userEvent.keyboard(TAB);
    expect(focused()).toBe("After");
    await userEvent.keyboard(SHIFT_TAB);
    await expect.element(radio("In")).toHaveFocus();
    await userEvent.keyboard(SHIFT_TAB);
    expect(focused()).toBe("Before");
  });

  test("the arrow keys choose at once and go around, Home and End do nothing", async () => {
    const onValueChange = vi.fn();
    render(inField({ onValueChange }));
    await expect.element(radio("Out")).toBeVisible();
    (radio("Out").element() as HTMLElement).focus();
    for (const [key, name] of [
      ["{ArrowRight}", "In"],
      ["{ArrowDown}", "Moved"],
      ["{ArrowRight}", "Out"],
      ["{ArrowLeft}", "Moved"],
      ["{ArrowUp}", "In"],
      ["{Home}", "In"],
      ["{End}", "In"],
    ] as const) {
      await userEvent.keyboard(key);
      await expect.element(radio(name)).toHaveFocus();
      await expect.element(radio(name)).toBeChecked();
    }
    expect(onValueChange.mock.calls.flat()).toEqual(["in", "moved", "out", "moved", "in"]);
  });

  test("the product can hold the value", async () => {
    function Held() {
      const [value, setValue] = useState("out");
      return inField({ value, onValueChange: setValue });
    }
    render(<Held />);
    await radio("In").click();
    await expect.element(radio("In")).toBeChecked();
    (radio("In").element() as HTMLElement).focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect.element(radio("Moved")).toBeChecked();
    await expect.element(radio("Moved")).toHaveFocus();
  });

  test("a value that the product does not accept is not shown, but focus goes on", async () => {
    const onValueChange = vi.fn();
    render(<form>{inField({ value: "out", name: "kind", onValueChange })}</form>);
    await radio("In").click();
    await settle();
    expect(chosen()).toBe("Out");
    (radio("Out").element() as HTMLElement).focus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    await expect.element(radio("Moved")).toHaveFocus();
    expect(chosen()).toBe("Out");
    expect(dataOf()).toEqual([["kind", "out"]]);
    expect(onValueChange.mock.calls.flat()).toEqual(["in", "in", "moved"]);
  });

  test("a change by the product shows, without `onValueChange`", async () => {
    const onValueChange = vi.fn();
    render(inField({ value: "out", onValueChange }));
    await expect.element(radio("Out")).toBeChecked();
    render(inField({ value: "moved", onValueChange }));
    await expect.element(radio("Moved")).toBeChecked();
    await expect.element(radio("Moved")).toHaveAttribute("tabindex", "0");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  test("a disabled item is skipped", async () => {
    render(
      inField({
        children: (
          <>
            <SegmentedControlItem value="out">Out</SegmentedControlItem>
            <SegmentedControlItem value="in" disabled>
              In
            </SegmentedControlItem>
            <SegmentedControlItem value="moved">Moved</SegmentedControlItem>
          </>
        ),
      }),
    );
    await expect.element(radio("In")).toBeDisabled();
    (radio("Out").element() as HTMLElement).focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect.element(radio("Moved")).toHaveFocus();
    expect(chosen()).toBe("Moved");
  });

  test("read-only: every item can have focus, none can be chosen, and the value is sent", async () => {
    render(<form>{inField({ name: "kind", readOnly: true })}</form>);
    await radio("In").click();
    (radio("Out").element() as HTMLElement).focus();
    await userEvent.keyboard("{ArrowRight} ");
    await expect.element(radio("In")).toHaveFocus();
    expect(chosen()).toBe("Out");
    await expect.element(group()).toHaveAttribute("aria-readonly", "true");
    expect(dataOf()).toEqual([["kind", "out"]]);
  });
});

test("read-only: nothing stops the form, because nobody could fix it", async () => {
  const onSubmit = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
  const form = (readOnly: boolean) => (
    <form onSubmit={onSubmit}>
      {inField({
        name: "kind",
        defaultValue: "",
        readOnly,
        required: true,
        validate: () => "Not today.",
        children: <SegmentedControlItem value="">Later</SegmentedControlItem>,
      })}
      <Save />
    </form>
  );
  render(form(false));
  await expect.element(radio("Later")).toBeVisible();
  await save();
  await expect.poll(errorOf).not.toBe("");
  // An error that shows already goes away too.
  render(form(true));
  await expect.poll(errorOf).toBe("");
  await expect.element(group()).toHaveAttribute("aria-required", "true");
  await save();
  expect(onSubmit).toHaveBeenCalledTimes(1);
  expect(errorOf()).toBe("");
  expect(dataOf()).toEqual([["kind", ""]]);
});

describe("in a field", () => {
  test("the group has the label, the description and the error", async () => {
    render(
      inField({ required: true }, { description: "Money in or out.", error: "Pick another one." }),
    );
    await expect.element(group()).toHaveAccessibleName("Kind");
    await expect.element(group()).toHaveAccessibleDescription("Money in or out. Pick another one.");
    await expect.element(group()).toHaveAttribute("aria-invalid", "true");
    await expect.element(group()).toHaveAttribute("aria-required", "true");
    await expect.element(page.getByText("Required")).toBeVisible();
  });

  test("sending checks the value, shows the error, and focuses the chosen item", async () => {
    const onSubmit = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        {inField({
          defaultValue: "in",
          validate: (value) => (value === "in" ? "Not today." : undefined),
        })}
        <Save />
      </form>,
    );
    await expect.element(group()).toBeVisible();
    await save();
    expect(onSubmit).not.toHaveBeenCalled();
    await expect.poll(errorOf).toBe("Not today.");
    await expect.element(radio("In")).toHaveFocus();
    await expectAccessible(container);
    await userEvent.keyboard("{ArrowRight}");
    await expect.poll(errorOf).toBe("");
    await save();
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  test("required: an item with an empty value does not count as an answer", async () => {
    render(
      <form onSubmit={(event) => event.preventDefault()}>
        {inField({
          defaultValue: "",
          required: true,
          errorMessages: { valueMissing: "Pick one." },
          children: (
            <>
              <SegmentedControlItem value="">Later</SegmentedControlItem>
              <Items />
            </>
          ),
        })}
        <Save />
      </form>,
    );
    await expect.element(radio("Later")).toBeChecked();
    await save();
    await expect.poll(errorOf).toBe("Pick one.");
    await expect.element(radio("Later")).toHaveFocus();
    await radio("In").click();
    await expect.poll(errorOf).toBe("");
    await radio("Later").click();
    await save();
    await expect.poll(errorOf).toBe("Pick one.");
  });

  test("without a field the browser shows its bubble, and any key leads back to the items", async () => {
    render(
      <form onSubmit={(event) => event.preventDefault()}>
        <Kind aria-label="Kind" defaultValue="" required>
          <SegmentedControlItem value="">Later</SegmentedControlItem>
          <Items />
        </Kind>
        <Save />
      </form>,
    );
    await expect.element(radio("Later")).toBeVisible();
    await save();
    await expect.poll(() => document.activeElement?.localName).toBe("select");
    await userEvent.keyboard("{Shift}");
    await expect.element(radio("Later")).toHaveFocus();
    // The hidden tag is a <select>, and Space would open its list in the middle of nowhere.
    const isPrevented = (key: string) =>
      !container
        .querySelector("select")!
        .dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    expect([" ", "ArrowDown", "Tab"].map(isPrevented)).toEqual([true, true, false]);
  });

  test("another choice takes back what the server said, also when the product holds it", async () => {
    function Held() {
      const [value, setValue] = useState("out");
      return inField({ value, onValueChange: setValue }, { error: "Not that one." });
    }
    for (const ui of [inField({}, { error: "Not that one." }), <Held key="held" />]) {
      render(ui);
      await expect.element(page.getByText("Not that one.")).toBeVisible();
      await radio("In").click();
      await expect.poll(errorOf).toBe("");
      await expect.element(group()).not.toHaveAttribute("aria-invalid");
    }
  });

  test("another field that depends on it is checked again", async () => {
    function Form() {
      const form = useRef<HTMLFormElement>(null);
      return (
        <form ref={form} onSubmit={(event) => event.preventDefault()}>
          {inField({ name: "kind" })}
          <Field label="Shop">
            <TextField
              validate={() =>
                new FormData(form.current!).get("kind") === "out" ? "Only for income." : undefined
              }
            />
          </Field>
          <Save />
        </form>
      );
    }
    render(<Form />);
    await expect.element(group()).toBeVisible();
    await save();
    await expect.poll(errorOf).toBe("Only for income.");
    await radio("In").click();
    await expect.poll(errorOf).toBe("");
  });

  test("disabled, by itself and by a <fieldset>: no focus, no press, not sent", async () => {
    for (const ui of [
      <form key="own">{inField({ name: "kind", disabled: true })}</form>,
      <form key="fieldset">
        <fieldset disabled>{inField({ name: "kind" })}</fieldset>
      </form>,
    ]) {
      render(ui);
      await expect.element(radio("In")).toBeDisabled();
      await expect.element(radio("Out")).toBeDisabled();
      (radio("In").element() as HTMLElement).click();
      await userEvent.keyboard(TAB);
      expect(container.contains(document.activeElement)).toBe(false);
      expect(chosen()).toBe("Out");
      expect(dataOf()).toEqual([]);
      const label = page.getByText("Kind", { exact: true }).element().parentElement!;
      const probe = container.appendChild(document.createElement("i"));
      probe.style.color = "var(--tide-color-text-disabled)";
      expect(getComputedStyle(label).color).toBe(getComputedStyle(probe).color);
      probe.remove();
    }
  });
});

test("the label is faded when the whole group is disabled, and not for a single item", async () => {
  const items = (
    <>
      <SegmentedControlItem value="out">Out</SegmentedControlItem>
      <SegmentedControlItem value="in" disabled>
        In
      </SegmentedControlItem>
    </>
  );
  const field = (label: string, props: Props = {}) => (
    <Field label={label}>
      <Kind {...props}>{items}</Kind>
    </Field>
  );
  render(
    <>
      {field("One item")}
      {field("Read-only", { readOnly: true })}
      {field("All", { disabled: true })}
      <fieldset disabled>{field("Fieldset")}</fieldset>
    </>,
  );
  await expect.element(group("Fieldset")).toBeVisible();
  const colorOf = (token: string) => {
    const probe = container.appendChild(document.createElement("i"));
    probe.style.color = `var(--tide-color-${token})`;
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  };
  const labelColor = (name: string) =>
    getComputedStyle(page.getByText(name, { exact: true }).element().parentElement!).color;
  expect(colorOf("text-disabled")).not.toBe(colorOf("text-neutral"));
  for (const name of ["One item", "Read-only"])
    expect(labelColor(name)).toBe(colorOf("text-neutral"));
  for (const name of ["All", "Fieldset"]) expect(labelColor(name)).toBe(colorOf("text-disabled"));
});

describe("what screen readers are told", () => {
  /** Everything that is said from now on, also what is taken back again. */
  function listen(): string[] {
    const heard: string[] = [];
    const observer = new MutationObserver((records) => {
      for (const { target, addedNodes } of records) {
        if (!(target as Element).matches("[data-tide-announcer]")) continue;
        for (const it of addedNodes) heard.push(it.textContent!);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return heard;
  }
  /** Longer than it takes until something is said. */
  const wait = () => new Promise((done) => setTimeout(done, 250));

  test("an error is said once when the chosen item has focus already", async () => {
    const onSubmit = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        {inField({ defaultValue: "in", validate: () => "Not today." })}
      </form>,
    );
    await expect.element(group()).toBeVisible();
    const heard = listen();
    (radio("In").element() as HTMLElement).focus();
    container.querySelector("form")!.requestSubmit();
    await expect.poll(errorOf).toBe("Not today.");
    await wait();
    expect(heard).toEqual(["Not today."]);
    await expect.element(radio("In")).toHaveFocus();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test("an error is not said on top of the focus that moves to the chosen item", async () => {
    render(
      <form onSubmit={(event) => event.preventDefault()}>
        {inField({ validate: () => "Not today." })}
        <Save />
      </form>,
    );
    await expect.element(group()).toBeVisible();
    const heard = listen();
    await save();
    await expect.element(radio("Out")).toHaveFocus();
    await wait();
    expect(heard).toEqual([]);
  });

  test("an error of an item that the product does not take is not said once that is gone", async () => {
    const validate = vi.fn((value: string) => (value === "in" ? "Not today." : undefined));
    const onValueChange = () => container.querySelector("form")!.requestSubmit();
    render(
      <form onSubmit={(event) => event.preventDefault()}>
        {inField({ value: "out", onValueChange, validate })}
      </form>,
    );
    await expect.element(group()).toBeVisible();
    const heard = listen();
    (radio("Out").element() as HTMLElement).focus();
    await userEvent.keyboard("{ArrowRight}");
    await wait();
    expect(validate).toHaveBeenCalledWith("in");
    expect([chosen(), errorOf()]).toEqual(["Out", ""]);
    expect(heard).toEqual([]);
    expect(document.querySelector("[data-tide-announcer]")?.textContent ?? "").toBe("");
  });

  test("what the server said is not said on top of the focus that the product moves there", async () => {
    function Answered({ error, moves }: { error?: string; moves: boolean }) {
      useEffect(() => {
        if (error && moves) (radio("Out").element() as HTMLElement).focus();
      }, [error, moves]);
      return inField({}, { error });
    }
    render(<Answered moves={false} />);
    await expect.element(group()).toBeVisible();
    const heard = listen();
    render(<Answered moves={false} error="Not that one." />);
    await wait();
    expect(heard).toEqual(["Kind: Not that one."]);
    // On the page first: an answer comes later. React also runs effects twice when it mounts
    // something in development, and the second time focus would not move any more.
    render(<Answered moves={true} key="other" />);
    await expect.element(group()).not.toHaveAttribute("aria-invalid");
    render(<Answered moves={true} key="other" error="Not this one." />);
    await expect.element(radio("Out")).toHaveFocus();
    await wait();
    expect(heard).toEqual(["Kind: Not that one."]);
  });
});

describe("in a form", () => {
  const Form = (props: Props) => (
    <form>
      {inField({ name: "kind", ...props })}
      <button type="reset">Reset</button>
    </form>
  );

  test("it sends its value, and hears of no key that would send the form", async () => {
    const onSubmit = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
    render(<form onSubmit={onSubmit}>{inField({ name: "kind" })}</form>);
    await expect.element(group()).toBeVisible();
    expect(dataOf()).toEqual([["kind", "out"]]);
    await radio("In").click();
    await expect.poll(dataOf).toEqual([["kind", "in"]]);
    (radio("In").element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter} ");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test("Enter in a text field still sends a form that has no button for it", async () => {
    const onSubmit = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <TextField aria-label="Shop" />
        {inField({ name: "kind" })}
      </form>,
    );
    await expect.element(group()).toBeVisible();
    (page.getByRole("textbox", { name: "Shop", exact: true }).element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  test("`onInput` of the form hears of a choice, with the new value, and `onChange` does not", async () => {
    const heard: unknown[] = [];
    render(
      <form onInput={() => heard.push(...dataOf())} onChange={() => heard.push("change")}>
        {inField({ name: "kind" })}
      </form>,
    );
    await radio("In").click();
    await settle();
    expect(heard).toEqual([["kind", "in"]]);
  });

  test("it can belong to a form somewhere else", async () => {
    render(
      <>
        <form id="far" />
        {inField({ name: "kind", form: "far", defaultValue: "in" })}
      </>,
    );
    await expect.element(group()).toBeVisible();
    expect(dataOf()).toEqual([["kind", "in"]]);
  });

  test("a reset goes back to the first value, on the page and in the form", async () => {
    const onValueChange = vi.fn();
    render(<Form onValueChange={onValueChange} />);
    await radio("Moved").click();
    await expect.poll(dataOf).toEqual([["kind", "moved"]]);
    await page.getByText("Reset").click();
    await expect.element(radio("Out")).toBeChecked();
    expect(chosen()).toBe("Out");
    expect(dataOf()).toEqual([["kind", "out"]]);
    expect(onValueChange.mock.calls).toEqual([["moved"]]);
  });

  test("a reset that the product stops changes nothing", async () => {
    render(
      <form onReset={(event) => event.preventDefault()}>
        {inField({ name: "kind" })}
        <button type="reset">Reset</button>
      </form>,
    );
    await radio("In").click();
    await page.getByText("Reset").click();
    await settle();
    expect(chosen()).toBe("In");
    expect(dataOf()).toEqual([["kind", "in"]]);
  });

  test("a reset leaves a value that the product holds, on the page and in the form", async () => {
    function Held() {
      const [value, setValue] = useState("out");
      return <Form value={value} onValueChange={setValue} />;
    }
    render(<Held />);
    await radio("In").click();
    await expect.element(radio("In")).toBeChecked();
    await page.getByText("Reset").click();
    await settle();
    expect(chosen()).toBe("In");
    expect(dataOf()).toEqual([["kind", "in"]]);
  });

  test("a reset inside of a shadow root, which the event does not leave", async () => {
    const shadow = container.attachShadow({ mode: "open" });
    const root = createRoot(shadow.appendChild(document.createElement("div")));
    try {
      root.render(<form>{inField({ name: "kind" })}</form>);
      const shown = () => shadow.querySelector('[aria-checked="true"]')?.textContent;
      await expect.poll(shown).toBe("Out");
      const form = shadow.querySelector("form")!;
      await userEvent.click(shadow.querySelectorAll("[role=radio]")[1]!);
      await expect.poll(shown).toBe("In");
      expect(new FormData(form).get("kind")).toBe("in");
      form.reset();
      await expect.poll(shown).toBe("Out");
      expect(new FormData(form).get("kind")).toBe("out");
    } finally {
      root.unmount();
    }
  });

  test("a reset of another form changes nothing", async () => {
    render(
      <>
        <Form />
        <form>
          <button type="reset">Reset the other</button>
        </form>
      </>,
    );
    await radio("In").click();
    await page.getByText("Reset the other").click();
    await settle();
    expect(chosen()).toBe("In");
    expect(dataOf()).toEqual([["kind", "in"]]);
  });

  test("a server action: its answer stays, and so does what it gives back", async () => {
    function Saved() {
      const [answer, action] = useActionState(
        async (_before: object, data: FormData) => ({
          kind: String(data.get("kind")),
          error: "Not that one.",
        }),
        { kind: "out" } as { kind: string; error?: string },
      );
      return (
        <form action={action}>
          {inField({ name: "kind", defaultValue: answer.kind }, { error: answer.error })}
          <Save />
        </form>
      );
    }
    render(<Saved />);
    await radio("In").click();
    await save();
    await expect.poll(errorOf).toBe("Not that one.");
    await settle();
    expect(errorOf()).toBe("Not that one.");
    expect(chosen()).toBe("In");
    expect(dataOf()).toEqual([["kind", "in"]]);
  });
});

describe("a form that is read or sent from inside `onValueChange`", () => {
  const read = (form: HTMLFormElement | null) => new FormData(form!).get("kind");
  const forbidden = (value: string) => (value === "in" ? "No income." : undefined);

  /** `keeps` is what the product makes of the new value. `undefined` does not accept it. */
  function Instant({
    isHeld,
    keeps = (next) => next,
    onChoose,
    onSent,
    noValidate,
    action,
    ...props
  }: Props & {
    isHeld: boolean;
    keeps?: (next: string) => string | undefined;
    onChoose: (form: HTMLFormElement, next: string) => void;
    onSent?: (value: unknown) => void;
    noValidate?: boolean;
    action?: (data: FormData) => void;
  }) {
    const [value, setValue] = useState("out");
    const form = useRef<HTMLFormElement>(null);
    return (
      <form
        ref={form}
        noValidate={noValidate}
        {...(action
          ? { action }
          : {
              onSubmit: (event: { preventDefault(): void }) => {
                event.preventDefault();
                onSent?.(read(form.current));
              },
            })}
      >
        {inField({
          name: "kind",
          ...(isHeld && { value }),
          onValueChange(next) {
            const kept = keeps(next);
            if (kept !== undefined) setValue(kept);
            onChoose(form.current!, next);
          },
          ...props,
        })}
      </form>
    );
  }
  const send = (form: HTMLFormElement) => form.requestSubmit();
  const ways = {
    press: (name: string) => radio(name).click(),
    key: async () => {
      (radio("Out").element() as HTMLElement).focus();
      await userEvent.keyboard("{ArrowRight}");
    },
  };

  describe.each([
    ["held by the product", true],
    ["kept by the component", false],
  ])("%s", (_name, isHeld) => {
    test.each(["press", "key"] as const)("the form has the new value, %s", async (way) => {
      const seen: unknown[] = [];
      render(<Instant isHeld={isHeld} onChoose={(form) => seen.push(read(form))} />);
      await expect.element(group()).toBeVisible();
      await ways[way]("In");
      expect(seen).toEqual(["in"]);
      await settle();
      expect(dataOf()).toEqual([["kind", "in"]]);
    });

    test.each(["press", "key"] as const)(
      "`validate` gets the value that is about to be sent, %s",
      async (way) => {
        const onSent = vi.fn();
        const validate = vi.fn(forbidden);
        render(<Instant isHeld={isHeld} onChoose={send} onSent={onSent} validate={validate} />);
        await expect.element(group()).toBeVisible();
        await ways[way]("In");
        await expect.poll(errorOf).toBe("No income.");
        expect(onSent).not.toHaveBeenCalled();
        expect(validate).not.toHaveBeenCalledWith("out");
        await radio("Moved").click();
        await expect.poll(() => onSent.mock.calls).toEqual([["moved"]]);
      },
    );

    test("a form that checks nothing sends the new value", async () => {
      const onSent = vi.fn();
      render(<Instant isHeld={isHeld} onChoose={send} onSent={onSent} noValidate />);
      await radio("In").click();
      expect(onSent.mock.calls).toEqual([["in"]]);
    });

    test("so does a server action", async () => {
      const got: unknown[] = [];
      render(
        <Instant
          isHeld={isHeld}
          onChoose={send}
          noValidate
          action={(data) => void got.push(data.get("kind"))}
        />,
      );
      await radio("In").click();
      await expect.poll(() => got).toEqual(["in"]);
    });

    test("`onValueChange` that throws leaves what shows in the form", async () => {
      const thrown: string[] = [];
      const onError = (event: ErrorEvent) => {
        event.preventDefault();
        thrown.push(event.message);
      };
      window.addEventListener("error", onError);
      const onChoose = () => {
        throw new Error("a bug of the product");
      };
      render(<Instant isHeld={isHeld} keeps={() => undefined} onChoose={onChoose} />);
      await radio("In").click();
      await settle();
      window.removeEventListener("error", onError);
      expect(thrown.join()).toContain("a bug of the product");
      expect(chosen()).toBe(isHeld ? "Out" : "In");
      expect(dataOf()).toEqual([["kind", isHeld ? "out" : "in"]]);
    });
  });

  test("a value that is not accepted does not stay in the form", async () => {
    const seen: unknown[] = [];
    render(<Instant isHeld keeps={() => undefined} onChoose={(form) => seen.push(read(form))} />);
    await radio("In").click();
    await settle();
    expect(seen).toEqual(["in"]);
    expect(chosen()).toBe("Out");
    expect(dataOf()).toEqual([["kind", "out"]]);
  });

  test("a value that is sent before it is accepted is the one that is checked", async () => {
    const onSent = vi.fn();
    const validate = vi.fn(forbidden);
    render(
      <Instant
        isHeld
        keeps={() => undefined}
        onChoose={send}
        onSent={onSent}
        validate={validate}
      />,
    );
    await radio("In").click();
    await settle();
    expect(validate.mock.calls[0]).toEqual(["in"]);
    expect(onSent).not.toHaveBeenCalled();
    // The item from before is back, and nothing is wrong with that one.
    expect(chosen()).toBe("Out");
    expect(dataOf()).toEqual([["kind", "out"]]);
    expect(errorOf()).toBe("");
    await expect.element(group()).not.toHaveAttribute("aria-invalid");
    await expect.element(group()).not.toHaveAttribute("data-invalid");
    await radio("Moved").click();
    expect(onSent.mock.calls).toEqual([["moved"]]);
    await settle();
    expect(dataOf()).toEqual([["kind", "out"]]);
  });

  test("if the item from before is wrong as well, what is wrong with that one shows", async () => {
    const onSent = vi.fn();
    const validate = (value: string) => `Not ${value}.`;
    const props = { keeps: () => undefined, onChoose: send, onSent, validate };
    render(<Instant isHeld {...props} />);
    await radio("In").click();
    await settle();
    expect(onSent).not.toHaveBeenCalled();
    expect([chosen(), errorOf()]).toEqual(["Out", "Not out."]);
    await expect.element(group()).toHaveAttribute("aria-invalid", "true");
  });

  test("what the server said about the item from before is there again", async () => {
    const onSent = vi.fn();
    const Answered = () => {
      const form = useRef<HTMLFormElement>(null);
      const onValueChange = () => form.current!.requestSubmit();
      return (
        <form ref={form} onSubmit={(event) => [event.preventDefault(), onSent()]}>
          {inField(
            { value: "out", onValueChange, validate: forbidden },
            { error: "Not that one." },
          )}
        </form>
      );
    };
    render(<Answered />);
    await expect.poll(errorOf).toBe("Not that one.");
    await radio("In").click();
    await settle();
    expect(onSent).not.toHaveBeenCalled();
    expect([chosen(), errorOf()]).toEqual(["Out", "Not that one."]);
  });

  test("drawing something else meanwhile does not put the old value back", async () => {
    const onSent = vi.fn();
    function Saving() {
      const [isSaving, setIsSaving] = useState(false);
      const form = useRef<HTMLFormElement>(null);
      const onValueChange = () => {
        setIsSaving(true);
        form.current!.requestSubmit();
      };
      const onSubmit = (event: { preventDefault(): void }) => {
        event.preventDefault();
        onSent(container.querySelector("form")!.className, read(form.current));
      };
      return (
        <form ref={form} className={isSaving ? "saving" : ""} onSubmit={onSubmit}>
          {inField({ name: "kind", value: "out", onValueChange })}
        </form>
      );
    }
    render(<Saving />);
    await radio("In").click();
    expect(onSent.mock.calls).toEqual([["saving", "in"]]);
  });

  test("a value that the product replaces is checked and sent as what it became", async () => {
    const onSent = vi.fn();
    const props = { isHeld: true, onChoose: send, onSent, validate: forbidden };
    render(<Instant {...props} keeps={(next) => (next === "moved" ? "in" : next)} />);
    await radio("Moved").click();
    await expect.poll(errorOf).toBe("No income.");
    expect(onSent).not.toHaveBeenCalled();
    expect(dataOf()).toEqual([["kind", "in"]]);
  });

  test("so it is in a form that checks nothing", async () => {
    const onSent = vi.fn();
    const props = { isHeld: true, onChoose: send, onSent, noValidate: true };
    render(<Instant {...props} keeps={(next) => (next === "moved" ? "in" : next)} />);
    await radio("Moved").click();
    expect(onSent.mock.calls).toEqual([["in"]]);
    await expect.poll(chosen).toBe("In");
  });

  test("a value that is accepted later gets there then", async () => {
    const onValueChange = vi.fn();
    let accept!: (value: string) => void;
    function Late() {
      const [value, setValue] = useState("out");
      accept = setValue;
      return <form>{inField({ name: "kind", value, onValueChange })}</form>;
    }
    render(<Late />);
    await radio("In").click();
    expect(onValueChange.mock.calls).toEqual([["in"]]);
    expect(dataOf()).toEqual([["kind", "out"]]);
    expect(chosen()).toBe("Out");
    accept("in");
    await expect.poll(dataOf).toEqual([["kind", "in"]]);
    expect(chosen()).toBe("In");
  });
});

/**
 * What a function of the product does, in this order. `other` changes something else, and
 * `later` waits until everything that is not a timer is over.
 */
type Step = "take" | "reset" | "send" | "read" | "other" | "later";

describe("a reset counts from the next line on", () => {
  type Way = "a field" | "no field" | "form=id" | "a shadow root";
  interface ProductProps extends Props {
    steps: Step[];
    isHeld: boolean;
    onLog: (what: string, value: unknown) => void;
    way?: Way;
    noValidate?: boolean;
    hasAction?: boolean;
    onReset?: (event: { preventDefault(): void }) => void;
  }
  /** Does all `steps` in `onValueChange`. */
  function Product({
    steps,
    isHeld,
    onLog,
    way = "a field",
    noValidate,
    hasAction,
    onReset,
    ...props
  }: ProductProps) {
    const [value, setValue] = useState("out");
    const [times, setTimes] = useState(0);
    const form = useRef<HTMLFormElement>(null);
    const kindOf = (data: FormData) => data.get("kind");
    const own: Props = {
      name: "kind",
      ...(isHeld && { value }),
      ...(way === "form=id" && { form: "far" }),
      async onValueChange(next) {
        for (const step of steps) {
          if (step === "take") setValue(next);
          if (step === "other") setTimes((it) => it + 1);
          if (step === "reset") form.current!.reset();
          if (step === "send") form.current!.requestSubmit();
          if (step === "read") onLog("read", kindOf(new FormData(form.current!)));
          if (step === "later") for (let i = 0; i < 20; i++) await undefined;
        }
      },
      ...props,
    };
    const control = way === "no field" ? <Kind aria-label="Kind" {...own} /> : inField(own);
    return (
      <>
        <form
          id="far"
          ref={form}
          noValidate={noValidate}
          data-times={times}
          onReset={onReset}
          {...(hasAction
            ? { action: (data: FormData) => onLog("sent", kindOf(data)) }
            : {
                onSubmit(event) {
                  event.preventDefault();
                  onLog("sent", kindOf(new FormData(event.currentTarget)));
                },
              })}
        >
          {way !== "form=id" && control}
        </form>
        {way === "form=id" && control}
      </>
    );
  }
  /** Chooses "In", and returns what the product got to see until everything was over. */
  async function chooseIn(props: Omit<ProductProps, "onLog">) {
    const log: unknown[] = [];
    const ui = <Product {...props} onLog={(what, value) => log.push(`${what} ${value}`)} />;
    if (props.way !== "a shadow root") {
      render(ui);
      await radio("In").click();
      await settle();
      const form = container.querySelector("form")!;
      return { log, shown: chosen(), now: new FormData(form).get("kind") };
    }
    const shadow = container.attachShadow({ mode: "open" });
    const root = createRoot(shadow.appendChild(document.createElement("div")));
    try {
      root.render(ui);
      const shown = () => shadow.querySelector('[aria-checked="true"]')?.textContent;
      await expect.poll(shown).toBe("Out");
      await userEvent.click(shadow.querySelectorAll("[role=radio]")[1]!);
      await settle();
      const now = new FormData(shadow.querySelector("form")!).get("kind");
      return { log, shown: shown(), now };
    } finally {
      root.unmount();
    }
  }
  const holders = [
    ["held by the product", true],
    ["kept by the component", false],
  ] as const;
  const places: [string, Partial<ProductProps>][] = [
    ["in a field", {}],
    ["in a form that checks nothing", { noValidate: true }],
    ["with an action", { hasAction: true }],
    ["with an action that checks nothing", { hasAction: true, noValidate: true }],
    ["without a field", { way: "no field" }],
    ["with form=id", { way: "form=id" }],
    ["in a shadow root", { way: "a shadow root" }],
  ];

  describe.each(holders)("%s", (_name, isHeld) => {
    test.each(places)("it is read and sent, %s", async (_place, props) => {
      const steps: Step[] = ["reset", "read", "send", "later", "read"];
      expect(await chooseIn({ steps, isHeld, ...props })).toEqual({
        log: expect.arrayContaining(["sent out"]),
        shown: "Out",
        now: "out",
      });
    });

    test("what is read does not change until the screen has followed", async () => {
      const steps: Step[] = ["reset", "read", "other", "send", "read", "later", "read"];
      const { log } = await chooseIn({ steps, isHeld });
      expect(log).toEqual(["read out", "sent out", "read out", "read out"]);
    });

    test("`validate` gets the value that is sent", async () => {
      const validate = vi.fn((value: string) => (value === "in" ? "No income." : undefined));
      const { log } = await chooseIn({ steps: ["other", "reset", "send"], isHeld, validate });
      expect(log).toEqual(["sent out"]);
      expect(new Set(validate.mock.calls.flat())).toEqual(new Set(["out"]));
      expect(errorOf()).toBe("");
    });

    // The handler of the product runs after everything that listens on the way down.
    test.each(places)("the product can still stop it, %s", async (_place, props) => {
      const steps: Step[] = ["take", "reset", "read", "send"];
      const onReset = (event: { preventDefault(): void }) => event.preventDefault();
      const { log, shown } = await chooseIn({ steps, isHeld, onReset, ...props });
      expect(log.slice(0, 2)).toEqual(["read in", "sent in"]);
      // After an action React resets the form by itself, and the product stops that as well.
      expect(shown).toBe("In");
    });

    test("nobody listens to a reset that is stopped at the very end", async () => {
      const stop = (event: Event) => event.preventDefault();
      window.addEventListener("reset", stop);
      try {
        const steps: Step[] = ["take", "reset", "read", "send"];
        expect(await chooseIn({ steps, isHeld })).toEqual({
          log: ["read in", "sent in"],
          shown: "In",
          now: "in",
        });
      } finally {
        window.removeEventListener("reset", stop);
      }
    });

    test("later as well, outside of `onValueChange`", async () => {
      render(<Product steps={["take"]} isHeld={isHeld} onLog={() => {}} />);
      await radio("In").click();
      await expect.poll(dataOf).toEqual([["kind", "in"]]);
      container.querySelector("form")!.reset();
      const expected = isHeld ? "in" : "out";
      expect(dataOf()).toEqual([["kind", expected]]);
      await settle();
      expect(dataOf()).toEqual([["kind", expected]]);
      expect(chosen()).toBe(isHeld ? "In" : "Out");
    });
  });

  test.each(places)("a value that is taken after the reset is sent, %s", async (_place, props) => {
    const steps: Step[] = ["reset", "take", "send"];
    const { log, shown, now } = await chooseIn({ steps, isHeld: true, ...props });
    expect({ log, shown, now }).toEqual({ log: ["sent in"], shown: "In", now: "in" });
  });

  test("the product can put another value there after the reset", async () => {
    const log: unknown[] = [];
    function Replacing() {
      const [value, setValue] = useState("out");
      const form = useRef<HTMLFormElement>(null);
      const onValueChange = () => {
        form.current!.reset();
        setValue("moved");
        form.current!.requestSubmit();
      };
      return (
        <form
          ref={form}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            log.push(...new FormData(event.currentTarget));
          }}
        >
          {inField({ name: "kind", value, onValueChange })}
        </form>
      );
    }
    render(<Replacing />);
    await radio("In").click();
    await expect.poll(chosen).toBe("Moved");
    expect(log).toEqual([["kind", "moved"]]);
  });

  // Without the error nobody would know why nothing was sent.
  describe("the value that is back is wrong: its error stays", () => {
    const validate = (value: string) => (value === "out" ? "No spending." : undefined);
    const checked = places.filter(
      // These show no error of ours. Nothing outside of a shadow root hears of a `submit`.
      ([, { way, noValidate }]) => way !== "no field" && !noValidate && way !== "a shadow root",
    );

    describe.each(holders)("%s", (_name, isHeld) => {
      test.each(checked)("reset and sent in `onValueChange`, %s", async (_place, props) => {
        const steps: Step[] = ["reset", "send"];
        const result = await chooseIn({ steps, isHeld, validate, ...props });
        expect(result).toEqual({ log: [], shown: "Out", now: "out" });
        expect(errorOf()).toBe("No spending.");
        await expect.element(group()).toHaveAttribute("aria-invalid", "true");
      });
    });

    test.each(["showed before", "is new"])("sent later, the error %s", async (which) => {
      const log: unknown[] = [];
      const onLog = (what: string, value: unknown) => log.push(`${what} ${value}`);
      const both = (value: string) =>
        validate(value) ?? (value === "in" ? "No income." : undefined);
      const isWrong = which === "showed before";
      render(
        <Product steps={[]} isHeld={false} onLog={onLog} validate={isWrong ? both : validate} />,
      );
      await radio("In").click();
      await expect.poll(dataOf).toEqual([["kind", "in"]]);
      const form = container.querySelector("form")!;
      if (isWrong) {
        form.requestSubmit();
        await expect.poll(errorOf).toBe("No income.");
      }
      form.reset();
      form.requestSubmit();
      await settle();
      expect([chosen(), errorOf(), log]).toEqual(["Out", "No spending.", []]);
      expect(dataOf()).toEqual([["kind", "out"]]);
      // Another reset takes that one back too.
      form.reset();
      await expect.poll(errorOf).toBe("");
      // And so does an item that nothing is wrong with.
      form.requestSubmit();
      await expect.poll(errorOf).toBe("No spending.");
      await radio("Moved").click();
      await expect.poll(errorOf).toBe("");
    });
  });

  test("an empty first value: `required` stops the form right after the reset", async () => {
    const onSubmit = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        {inField({
          name: "kind",
          defaultValue: "",
          required: true,
          children: (
            <>
              <SegmentedControlItem value="">Later</SegmentedControlItem>
              <Items />
            </>
          ),
        })}
      </form>,
    );
    await radio("In").click();
    await expect.poll(dataOf).toEqual([["kind", "in"]]);
    const form = container.querySelector("form")!;
    form.reset();
    expect([dataOf(), form.checkValidity()]).toEqual([[["kind", ""]], false]);
  });

  test("`required` stops an empty value that is not the first one, and it is sent otherwise", async () => {
    const form = (required: boolean) => (
      <form>
        {inField({
          name: "kind",
          required,
          children: (
            <>
              <Items />
              <SegmentedControlItem value="">Later</SegmentedControlItem>
            </>
          ),
        })}
      </form>
    );
    render(form(true));
    await radio("Later").click();
    await expect.poll(dataOf).toEqual([["kind", ""]]);
    const isValid = () => container.querySelector("form")!.checkValidity();
    expect(isValid()).toBe(false);
    render(form(false));
    await expect.poll(isValid).toBe(true);
    expect(dataOf()).toEqual([["kind", ""]]);
    container.querySelector("form")!.reset();
    expect(dataOf()).toEqual([["kind", "out"]]);
  });

  test("a first value that no item has any more is not sent", async () => {
    watchProblems();
    const form = (values: string[]) => (
      <form>
        {inField({
          name: "kind",
          children: values.map((value) => (
            <SegmentedControlItem key={value} value={value}>
              {value}
            </SegmentedControlItem>
          )),
        })}
      </form>
    );
    render(form(["out", "in"]));
    await radio("in").click();
    render(form(["in", "moved"]));
    await expect.element(radio("moved")).toBeVisible();
    await expect.poll(dataOf).toEqual([["kind", "in"]]);
    container.querySelector("form")!.reset();
    expect(dataOf()).toEqual([]);
    await expect.poll(chosen).toBe("");
    expect(dataOf()).toEqual([]);
    // It is back, and it is what the form was reset to.
    render(form(["out", "in"]));
    await expect.poll(chosen).toBe("out");
    await expect.poll(dataOf).toEqual([["kind", "out"]]);
  });
});

describe("saving, clearing and choosing the same item once more", () => {
  const seen: string[] = [];
  /** The product clears everything once it has the value, as an app does after saving. */
  function Saving({ isHeld, by }: { isHeld: boolean; by: "onSubmit" | "action" }) {
    const [value, setValue] = useState("out");
    const save = (data: FormData) => seen.push(`sent ${data.get("kind")}, shown ${chosen()}`);
    return (
      <form
        {...(by === "action"
          ? {
              action(data: FormData) {
                save(data);
                setValue("out");
              },
            }
          : {
              onSubmit(event) {
                event.preventDefault();
                save(new FormData(event.currentTarget));
                event.currentTarget.reset();
                setValue("out");
              },
            })}
      >
        {inField({
          name: "kind",
          ...(isHeld && { value }),
          onValueChange(next) {
            seen.push(`heard ${next}`);
            setValue(next);
          },
          validate: (next) => void seen.push(`checked ${next}`),
        })}
        <Save />
      </form>
    );
  }
  const ways = {
    async mouse() {
      await radio("In").click();
      await expect.element(radio("In")).toBeChecked();
      await page.getByRole("button", { name: "Save" }).click();
    },
    async keyboard() {
      (radio("Out").element() as HTMLElement).focus();
      await userEvent.keyboard("{ArrowRight}");
      await expect.element(radio("In")).toBeChecked();
      await save();
    },
  };

  describe.each(["onSubmit", "action"] as const)("%s", (by) => {
    describe.each([
      ["held by the product", true],
      ["kept by the component", false],
    ])("%s", (_name, isHeld) => {
      test.each(["mouse", "keyboard"] as const)(
        "both times what shows is sent, %s",
        async (way) => {
          seen.length = 0;
          render(<Saving isHeld={isHeld} by={by} />);
          await expect.element(radio("Out")).toBeChecked();
          for (const _time of ["first", "second"]) {
            await ways[way]();
            await expect.poll(() => seen).toEqual(["heard in", "checked in", "sent in, shown In"]);
            await expect.element(radio("Out")).toBeChecked();
            expect(dataOf()).toEqual([["kind", "out"]]);
            seen.length = 0;
          }
        },
      );
    });
  });
});

describe("the chosen item is not on the page any more", () => {
  const lists = { spending: ["food", "bus"], income: ["pay", "gift"] };
  type List = keyof typeof lists;
  const items = (values: string[]) =>
    values.map((value) => (
      <SegmentedControlItem key={value} value={value}>
        {value}
      </SegmentedControlItem>
    ));
  const Form = ({
    values,
    onSend,
    ...props
  }: Props & { values: string[]; onSend?: () => void }) => (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSend?.();
      }}
    >
      {inField({ name: "kind", defaultValue: "food", children: items(values), ...props })}
      <Save />
    </form>
  );

  test.each([
    ["held by the product", { value: "food" }],
    ["kept by the component", {}],
  ])("nothing is sent, and `required` stops the form, %s", async (_name, props) => {
    watchProblems();
    const onSubmit = vi.fn();
    const form = (list: List, more: Props = {}) => (
      <Form values={lists[list]} onSend={onSubmit} {...props} {...more} />
    );
    const required = { required: true, errorMessages: { valueMissing: "Pick one." } };
    render(form("spending", required));
    await expect.element(radio("food")).toBeChecked();
    expect(dataOf()).toEqual([["kind", "food"]]);
    render(form("income", required));
    await expect.element(radio("pay")).toBeVisible();
    expect(chosen()).toBe("");
    expect(dataOf()).toEqual([]);
    await save();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(errorOf()).toBe("Pick one.");
    // It is back, so what was chosen counts again, and the error goes by itself.
    render(form("spending", required));
    await expect.element(radio("food")).toBeChecked();
    expect(dataOf()).toEqual([["kind", "food"]]);
    await expect.poll(errorOf).toBe("");
    render(form("income"));
    await expect.element(radio("pay")).toBeVisible();
    await save();
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  test("choosing one of the new items sends it, also at once", async () => {
    watchProblems();
    const seen: unknown[] = [];
    const onValueChange = () => seen.push(...dataOf());
    render(<Form values={lists.spending} onValueChange={onValueChange} />);
    await expect.element(radio("food")).toBeChecked();
    render(<Form values={lists.income} onValueChange={onValueChange} />);
    await radio("gift").click();
    await expect.poll(dataOf).toEqual([["kind", "gift"]]);
    expect(seen).toEqual([["kind", "gift"]]);
  });

  test("a reset does not bring it back", async () => {
    watchProblems();
    // Without a `Field`, which would draw it again after a reset.
    render(
      <form>
        <Kind aria-label="Kind" name="kind" defaultValue="food">
          {items(lists.income)}
        </Kind>
      </form>,
    );
    await expect.element(radio("pay")).toBeVisible();
    // Until React has run every effect a second time, as it does in development.
    await settle();
    expect(dataOf()).toEqual([]);
    container.querySelector("form")!.reset();
    await settle();
    expect(dataOf()).toEqual([]);
  });

  test("items that change without the control around them count too", async () => {
    watchProblems();
    let show = (_list: List) => {};
    function Changing() {
      const [list, setList] = useState<List>("income");
      show = setList;
      // Without a `key` the same tags get other values.
      return lists[list].map((value, index) => (
        <SegmentedControlItem key={index} value={value}>
          {value}
        </SegmentedControlItem>
      ));
    }
    render(
      <form onSubmit={(event) => event.preventDefault()}>
        {inField({
          name: "kind",
          defaultValue: "food",
          required: true,
          errorMessages: { valueMissing: "Pick one." },
          children: <Changing />,
        })}
        <Save />
      </form>,
    );
    for (const _time of ["first", "second"]) {
      await expect.element(radio("pay")).toBeVisible();
      expect(dataOf()).toEqual([]);
      await save();
      await expect.poll(errorOf).toBe("Pick one.");
      show("spending");
      await expect.element(radio("food")).toBeChecked();
      expect(dataOf()).toEqual([["kind", "food"]]);
      await expect.poll(errorOf).toBe("");
      show("income");
    }
  });

  test("an item that comes back in the same moment never leaves the form", async () => {
    const problems = watchProblems();
    // Another `key` takes the tag away and puts a new one there. Another option of the item
    // connects the same tag again.
    const form = (key: string, disabled: boolean) => (
      <form>
        {inField({
          name: "kind",
          children: (
            <>
              <SegmentedControlItem key={key} value="out" disabled={disabled}>
                Out
              </SegmentedControlItem>
              <SegmentedControlItem value="in">In</SegmentedControlItem>
            </>
          ),
        })}
      </form>
    );
    render(form("a", false));
    await expect.element(radio("Out")).toBeChecked();
    const seen = new Set<string>();
    const observer = new MutationObserver(() => seen.add(String(dataOf())));
    observer.observe(container, { childList: true, subtree: true, attributes: true });
    render(form("b", false));
    await settle();
    render(form("b", true));
    await expect.element(radio("Out")).toBeDisabled();
    await settle();
    observer.disconnect();
    expect([...seen]).toEqual(["kind,out"]);
    expect(problems).toEqual([]);
  });

  test("no items at all are still on their way, so the value stays", async () => {
    render(<Form values={[]} />);
    await expect.element(group()).toBeInTheDocument();
    await settle();
    expect(dataOf()).toEqual([["kind", "food"]]);
  });
});

describe("the look", () => {
  const widths = () =>
    [...container.querySelectorAll("[role=radio]")].map((it) => areaOf(it).width.toFixed(2));
  const chips = (items: ReactNode, props: Props = {}) => (
    <Kind aria-label="Kind" variant="chips" {...props}>
      {items}
    </Kind>
  );

  test("segments are equally wide, fill the line, and are 44px high", async () => {
    render(<div style={{ width: 318 }}>{inField()}</div>);
    await expect.element(group()).toBeVisible();
    // Browsers round to a fraction of a pixel.
    expect(Math.max(...widths().map(Number)) - Math.min(...widths().map(Number))).toBeLessThan(0.1);
    expect(areaOf(radio("Moved").element()).right).toBeCloseTo(areaOf(group().element()).right, 0);
    expect(areaOf(radio("Out").element()).height).toBeCloseTo(44, 0);
  });

  test("what is chosen has a check mark, in place of the icon", async () => {
    render(
      chips(
        <>
          <SegmentedControlItem value="out">Out</SegmentedControlItem>
          <SegmentedControlItem value="in" startIcon={<Plus />}>
            In
          </SegmentedControlItem>
        </>,
      ),
    );
    const shown = (name: string) =>
      [...radio(name).element().querySelectorAll("svg")]
        .filter((it) => it.checkVisibility())
        .map((it) => (it.classList.contains("lucide") ? "icon" : "mark"));
    await expect.element(radio("Out")).toBeVisible();
    expect([shown("Out"), shown("In")]).toEqual([["mark"], ["icon"]]);
    await radio("In").click();
    await expect.poll(() => [shown("Out"), shown("In")]).toEqual([[], ["mark"]]);
  });

  test("choosing changes no width, with an icon and without", async () => {
    render(
      chips(
        <>
          <Items />
          <SegmentedControlItem value="more" startIcon={<Plus />}>
            More
          </SegmentedControlItem>
        </>,
      ),
    );
    await expect.element(radio("More")).toBeVisible();
    const before = widths();
    for (const name of ["In", "More", "Out"]) {
      await radio(name).click();
      await expect.element(radio(name)).toBeChecked();
      expect(widths()).toEqual(before);
    }
  });

  test("five chips fit on a screen that is 320px wide, on more than one line", async () => {
    const names = ["식비", "생활", "여가", "교통", "기타"];
    render(
      // What is left of 320px next to the edge of the screen and inside of a card.
      <div style={{ width: 320 - 2 * 16 - 2 * 20 }}>
        {chips(
          names.map((name) => (
            <SegmentedControlItem key={name} value={name} startIcon={<Plus />}>
              {name}
            </SegmentedControlItem>
          )),
          { defaultValue: "식비" },
        )}
      </div>,
    );
    await expect.element(radio("기타")).toBeVisible();
    const areas = names.map((name) => areaOf(radio(name).element()));
    const edge = areaOf(group().element());
    expect(new Set(areas.map(({ top }) => top)).size).toBe(2);
    for (const { left, right, height } of areas) {
      expect(left).toBeGreaterThanOrEqual(edge.left);
      expect(right).toBeLessThanOrEqual(edge.right);
      expect(height).toBeCloseTo(44, 0);
    }
    expect(edge.height).toBeCloseTo(44 * 2 + 6, 0);
  });

  test("long words stay inside, in both shapes", async () => {
    const long = "가나다라마바사아자차카타파하".repeat(3);
    for (const variant of ["segments", "chips"] as const) {
      render(
        <div style={{ width: 288 }}>
          <Kind aria-label="Kind" variant={variant} defaultValue="long">
            <SegmentedControlItem value="long">{long}</SegmentedControlItem>
            <SegmentedControlItem value="icon" startIcon={<Plus />}>
              {long}
            </SegmentedControlItem>
          </Kind>
        </div>,
      );
      await expect.element(group()).toBeVisible();
      for (const element of container.querySelectorAll("[role=radio], [role=radio] span")) {
        expect(areaOf(element).right).toBeLessThanOrEqual(areaOf(container).left + 288.5);
      }
    }
  });

  test("`hidden`, `className`, `ref` and HTML attributes reach the outermost tag", async () => {
    const ref = createRef<HTMLDivElement>();
    render(<Kind aria-label="Kind" className="mine" id="own" data-mine="" hidden ref={ref} />);
    await expect.poll(() => ref.current).not.toBeNull();
    expect(ref.current!.matches("#own.mine[data-mine][role=radiogroup]")).toBe(true);
    expect(ref.current!.checkVisibility()).toBe(false);
  });
});

test("HTML attributes of an item reach its button", async () => {
  render(
    inField({
      children: (
        <SegmentedControlItem value="out" id="own" title="Money out" data-mine="">
          Out
        </SegmentedControlItem>
      ),
    }),
  );
  await expect.element(radio("Out")).toHaveAttribute("title", "Money out");
  expect(radio("Out").element().matches("button#own[data-mine]")).toBe(true);
});

describe("warnings", () => {
  test("a group without a name", async () => {
    const problems = watchProblems();
    render(<Kind />);
    await expect.poll(() => String(problems)).toContain("no name for screen readers");
    expect(problems).toHaveLength(1);
  });

  test("a value that no item has", async () => {
    const problems = watchProblems();
    render(inField({ defaultValue: "gone" }));
    await expect.poll(() => String(problems)).toContain('no item has the value "gone"');
  });

  test("none in a field", async () => {
    const problems = watchProblems();
    render(<Choices />);
    await expect.element(group("normal chips")).toBeVisible();
    await settle();
    expect(problems).toEqual([]);
  });
});

test("HTML of the server is complete, has no inline styles, and hydrates", async () => {
  const html = await commands.renderOnServer("choices");
  expect(html.replace(/<div style="[^"]*">/, "")).not.toMatch(/<[^>]+\sstyle=|<style/);
  // Before any JavaScript runs, everything already belongs together, also in a form.
  container.innerHTML = html;
  const values = () => [...container.querySelectorAll("select")].map((it) => it.value);
  expect(new Set(values())).toEqual(new Set(["out"]));
  await expect.element(group("invalid chips")).toHaveAccessibleDescription("Pick another one.");
  expect(group("normal chips").element().querySelectorAll('[aria-checked="true"]')).toHaveLength(1);
  expect(group("normal chips").element().querySelectorAll('[tabindex="0"]')).toHaveLength(1);

  let problems: unknown[] = [];
  await new Promise<void>((done) => {
    problems = hydrate(html, <Choices />, done);
  });
  expect(new Set(values())).toEqual(new Set(["out"]));
  const inside = group("normal chips").getByRole("radio", { name: "In" });
  await inside.click();
  await expect.element(inside).toBeChecked();
  expect(problems).toEqual([]);
});
