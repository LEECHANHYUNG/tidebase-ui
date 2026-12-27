import { Button, Checkbox, CheckboxGroup, Field } from "@tidebase-ui/react";
import { type ComponentProps, type ReactNode, useActionState, useEffect, useState } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { cdp, page, server, userEvent } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { expectAccessible } from "./axe.ts";
import { TAB } from "./keys.ts";
import { container, render, watchProblems } from "./render.tsx";

const box = (name: string) => page.getByRole("checkbox", { name, exact: true });
const tag = (name: string) => box(name).element() as HTMLInputElement;
const group = (name = "Days") => page.getByRole("group", { name, exact: true });
const settle = () => new Promise((done) => setTimeout(done, 100));
const sent = () => new FormData(container.querySelector("form")!).getAll("days");
const press = (name: string) => page.getByRole("button", { name, exact: true }).click();
const said = () => document.querySelector("[data-tide-announcer]")?.textContent ?? "";
/**
 * The button moves up when the error goes away. If that is between pressing the mouse and
 * letting go, there is no click. So a test that fixes the group waits for this first.
 */
const isFixed = (name: string) => expect.element(box(name)).not.toHaveAccessibleDescription();
const week = ["Monday", "Tuesday", "Wednesday"];

const onSubmit = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
beforeEach(() => {
  onSubmit.mockClear();
});
afterEach(() => {
  document.querySelector("[data-tide-announcer]")?.remove();
});

const form = (children: ReactNode) => (
  <form onSubmit={onSubmit}>
    {children}
    <button>Save</button>
    <button type="reset">Reset</button>
  </form>
);
type GroupProps = Partial<ComponentProps<typeof CheckboxGroup>>;
const Items = ({ days = week, ...props }: { days?: string[] } & ComponentProps<typeof Checkbox>) =>
  days.map((day) => (
    <Field key={day} label={day}>
      <Checkbox value={day} {...props} />
    </Field>
  ));
const Days = ({
  error,
  description,
  ...props
}: GroupProps & { error?: string | undefined; description?: string }) => (
  <Field label="Days" error={error} description={description}>
    <CheckboxGroup name="days" {...props}>
      {props.children ?? <Items />}
    </CheckboxGroup>
  </Field>
);
/** Whoever holds the values, a form has to treat them the same. */
function Held({
  by,
  start = [],
  onValueChange,
  ...props
}: GroupProps & { by: "the product" | "the tags"; start?: string[]; error?: string | undefined }) {
  const [value, setValue] = useState<readonly string[]>(start);
  return by === "the tags" ? (
    <Days defaultValue={start} onValueChange={onValueChange} {...props} />
  ) : (
    <Days
      value={value}
      onValueChange={(it) => {
        setValue(it);
        onValueChange?.(it);
      }}
      {...props}
    />
  );
}

describe("some of it is on", () => {
  test("it is read as mixed, and shows a line instead of a check mark", async () => {
    render(
      <Field label="All">
        <Checkbox indeterminate />
      </Field>,
    );
    await expect.element(box("All")).toBePartiallyChecked();
    const marks = () =>
      [...tag("All").parentElement!.querySelectorAll("svg")].map((it) => it.checkVisibility());
    expect(marks()).toEqual([false, true]);
    if (server.browser === "chromium") expect(await readAloud("All")).toBe("mixed");
    render(
      <Field label="All">
        <Checkbox />
      </Field>,
    );
    await expect.element(box("All")).not.toBePartiallyChecked();
    expect(marks()).toEqual([false, false]);
    if (server.browser === "chromium") expect(await readAloud("All")).toBe("false");
  });

  test("a press is heard, but it lasts as long as the product says", async () => {
    const onCheckedChange = vi.fn();
    render(<Checkbox aria-label="All" indeterminate onCheckedChange={onCheckedChange} />);
    await box("All").click();
    await settle();
    expect(onCheckedChange.mock.calls).toEqual([[true]]);
    await expect.element(box("All")).toBePartiallyChecked();
    render(<Checkbox aria-label="All" />);
    await expect.element(box("All")).toBeChecked();
    await expect.element(box("All")).not.toBePartiallyChecked();
  });

  test.each([{ indeterminate: true }, { indeterminate: true, readOnly: true }])(
    "without a handler too: %o",
    async (props) => {
      render(<Checkbox aria-label="All" {...props} />);
      await box("All").click();
      await settle();
      await expect.element(box("All")).toBePartiallyChecked();
    },
  );

  test("the product works out the one for all of them itself", async () => {
    function All() {
      const [value, setValue] = useState<string[]>([]);
      const isAll = value.length === week.length;
      return (
        <Days value={value} onValueChange={setValue}>
          <Field label="All">
            <Checkbox
              checked={isAll}
              indeterminate={value.length > 0 && !isAll}
              onCheckedChange={(on) => setValue(on ? week : [])}
            />
          </Field>
          <Items />
        </Days>
      );
    }
    const problems = watchProblems();
    render(<form>{<All />}</form>);
    await box("Monday").click();
    await expect.element(box("All")).toBePartiallyChecked();
    await box("All").click();
    await expect.element(box("All")).toBeChecked();
    await expect.element(box("All")).not.toBePartiallyChecked();
    expect(sent()).toEqual(week);
    await box("Tuesday").click();
    await expect.element(box("All")).toBePartiallyChecked();
    expect(sent()).toEqual(["Monday", "Wednesday"]);
    await expectAccessible(container);
    expect(problems).toEqual([]);
  });
});

/** What the browser itself tells screen readers. */
async function readAloud(name: string): Promise<string | undefined> {
  interface Node {
    role?: { value: string };
    name?: { value: string };
    properties?: { name: string; value: { value: string } }[];
  }
  interface Frame {
    frame: { id: string };
    childFrames?: Frame[];
  }
  const session = cdp() as unknown as {
    send(method: string, params?: object): Promise<{ nodes: Node[]; frameTree: Frame }>;
  };
  const { frameTree } = await session.send("Page.getFrameTree");
  for (const { frame } of [frameTree, ...(frameTree.childFrames ?? [])]) {
    const { nodes } = await session.send("Accessibility.getFullAXTree", { frameId: frame.id });
    const node = nodes.find((it) => it.role?.value === "checkbox" && it.name?.value === name);
    if (node) return node.properties?.find((it) => it.name === "checked")?.value.value;
  }
  return undefined;
}

describe("a group", () => {
  test("its title is its name, and each checkbox keeps its own", async () => {
    render(<Days description="When the shop is closed." />);
    await expect.element(page.getByText("Days", { exact: true })).toBeVisible();
    await expect.element(group()).toHaveAccessibleName("Days");
    await expect.element(group()).toHaveAccessibleDescription("When the shop is closed.");
    for (const day of week) await expect.element(box(day)).toHaveAccessibleName(day);
    expect(page.getByRole("checkbox").elements()).toHaveLength(3);
    await expectAccessible(container);
  });

  test("it says that an answer is needed, which no attribute can", async () => {
    render(<Days required />);
    await expect.element(group()).toHaveAccessibleDescription("Required");
    expect(
      page
        .getByText("Required")
        .elements()
        .filter((it) => it.checkVisibility()),
    ).toHaveLength(1);
  });

  test("the title stays as it is when only one of them is disabled or required", async () => {
    render(
      <Days>
        <Items days={["Monday"]} disabled required />
        <Items days={["Tuesday"]} />
      </Days>,
    );
    await expect.element(box("Monday")).toBeDisabled();
    const color = (name: string) =>
      getComputedStyle(page.getByText(name, { exact: true }).element()).color;
    expect(color("Days")).toBe(color("Tuesday"));
    expect(color("Monday")).not.toBe(color("Tuesday"));
    await expect.element(group()).not.toHaveAccessibleDescription();
  });

  describe.each(["the product", "the tags"] as const)("held by %s", (by) => {
    test("one name sends several values, and the product hears of all that are on", async () => {
      const onValueChange = vi.fn();
      render(form(<Held by={by} start={["Tuesday"]} onValueChange={onValueChange} />));
      await expect.element(box("Tuesday")).toBeChecked();
      expect(sent()).toEqual(["Tuesday"]);
      await page.getByText("Wednesday").click();
      await box("Monday").click();
      tag("Tuesday").focus();
      await userEvent.keyboard(" ");
      expect(onValueChange.mock.calls.map(([it]) => it)).toEqual([
        ["Tuesday", "Wednesday"],
        ["Tuesday", "Wednesday", "Monday"],
        ["Wednesday", "Monday"],
      ]);
      await expect.element(box("Tuesday")).not.toBeChecked();
      expect(sent()).toEqual(["Monday", "Wednesday"]);
    });

    test("required: at least one, and focus goes to the first that can be pressed", async () => {
      render(
        form(
          <Held by={by} required errorMessages={{ valueMissing: "Pick a day." }}>
            <Items days={["Monday"]} disabled />
            <Items days={["Tuesday", "Wednesday"]} />
          </Held>,
        ),
      );
      await press("Save");
      expect(onSubmit).not.toHaveBeenCalled();
      await expect.element(box("Tuesday")).toHaveFocus();
      await expect.element(box("Tuesday")).toHaveAccessibleDescription("Pick a day.");
      await expect.element(box("Tuesday")).toHaveAttribute("aria-invalid", "true");
      await expect.element(group()).toHaveAccessibleDescription("Required Pick a day.");
      await settle();
      expect(said()).toBe("");
      await expectAccessible(container);
      await box("Wednesday").click();
      await expect.element(box("Tuesday")).not.toHaveAccessibleDescription();
      await press("Save");
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    test("`validate` gets the values, and runs again on every change while an error shows", async () => {
      const validate = (it: string[]) => (it.length > 1 ? `Not both: ${it.join()}.` : undefined);
      render(form(<Held by={by} start={["Monday", "Tuesday"]} validate={validate} />));
      await press("Save");
      await expect.element(box("Monday")).toHaveAccessibleDescription("Not both: Monday,Tuesday.");
      await box("Wednesday").click();
      await expect
        .element(box("Monday"))
        .toHaveAccessibleDescription("Not both: Monday,Tuesday,Wednesday.");
      await box("Wednesday").click();
      await box("Tuesday").click();
      await expect.element(box("Monday")).not.toHaveAccessibleDescription();
      await press("Save");
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    test("a reset: what the tags hold goes back, what the product holds stays, errors go", async () => {
      const onValueChange = vi.fn();
      const start = ["Monday"];
      render(form(<Held by={by} required start={start} onValueChange={onValueChange} />));
      await box("Monday").click();
      await press("Save");
      await expect.element(box("Monday")).toHaveAttribute("aria-invalid", "true");
      await press("Reset");
      await expect.element(box("Monday")).not.toHaveAttribute("aria-invalid", "true");
      const now = by === "the tags" ? start : [];
      await expect.poll(sent).toEqual(now);
      expect(onValueChange).toHaveBeenCalledTimes(1);
      await box("Tuesday").click();
      expect(onValueChange).toHaveBeenLastCalledWith([...now, "Tuesday"]);
      expect(sent()).toEqual([...now, "Tuesday"]);
    });

    test("an action: what the server says stays, goes with a change, and comes back", async () => {
      function ActionForm() {
        const [answer, save, pending] = useActionState<
          { days: string[]; count: number; error?: string },
          FormData
        >(
          async (before, data) => ({
            days: data.getAll("days") as string[],
            count: before.count + 1,
            error: "Closed then.",
          }),
          { days: [], count: 0 },
        );
        return (
          <form action={save}>
            <Held
              by={by}
              error={answer.error}
              {...(by === "the tags" && { defaultValue: answer.days })}
            />
            <Button type="submit" pending={pending}>
              Save
            </Button>
            <output>{answer.count}</output>
          </form>
        );
      }
      render(<ActionForm />);
      await box("Monday").click();
      await box("Wednesday").click();
      for (const [count, days] of [
        ["1", ["Monday", "Wednesday"]],
        ["2", ["Wednesday"]],
      ] as const) {
        await press("Save");
        await expect.element(page.getByRole("status")).toHaveTextContent(count);
        await settle();
        await expect.element(group()).toHaveAccessibleDescription("Closed then.");
        await expect.poll(said).toContain("Days: Closed then.");
        expect(sent()).toEqual(days);
        await box("Monday").click();
        await expect.element(group()).not.toHaveAccessibleDescription();
      }
    });
  });

  test("the browser has no rule for it, but it has words", async () => {
    render(form(<Days required />));
    await press("Save");
    await expect.element(box("Monday")).toHaveFocus();
    const error = container.querySelector("[id$=-error]")!;
    expect(error.textContent!.length).toBeGreaterThan(5);
  });

  test("what code turned on counts at the moment of sending", async () => {
    render(form(<Days required />));
    await expect.element(box("Monday")).toBeVisible();
    tag("Monday").checked = true;
    await press("Save");
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  test("a value that has no checkbox right now is not lost", async () => {
    const onValueChange = vi.fn();
    render(
      <Days value={["Friday", "Monday"]} onValueChange={onValueChange}>
        <Items days={["Monday", "Tuesday"]} />
      </Days>,
    );
    await box("Tuesday").click();
    await box("Monday").click();
    expect(onValueChange.mock.calls.map(([it]) => it)).toEqual([
      ["Friday", "Monday", "Tuesday"],
      ["Friday"],
    ]);
    // The product took neither.
    await expect.element(box("Tuesday")).not.toBeChecked();
    await expect.element(box("Monday")).toBeChecked();
  });

  describe("a checkbox that goes away while it is on", () => {
    const errorOf = () => container.querySelector("[id$=-error]")?.textContent ?? "";
    const missing = { valueMissing: "Pick a day." };

    describe.each(["the product", "the tags"] as const)("held by %s", (by) => {
      const heard = vi.fn();
      const validate = vi.fn((_value: string[]): string | undefined => undefined);
      beforeEach(() => {
        heard.mockClear();
        validate.mockClear();
      });
      const show = (days: string[], start: string[], props: GroupProps = {}) =>
        render(
          form(
            <Held by={by} start={start} onValueChange={heard} validate={validate} {...props}>
              <Items days={days} />
            </Held>,
          ),
        );

      test("required: the form waits, because it would send nothing", async () => {
        const props = { required: true, errorMessages: missing };
        show(week, ["Monday"], props);
        await expect.element(box("Monday")).toBeChecked();
        show(["Tuesday"], ["Monday"], props);
        await expect.element(box("Monday")).not.toBeInTheDocument();
        await press("Save");
        expect(sent()).toEqual([]);
        expect(onSubmit).not.toHaveBeenCalled();
        await expect.poll(errorOf).toBe("Pick a day.");
        await expect.element(box("Tuesday")).toHaveFocus();
        await box("Tuesday").click();
        await expect.poll(errorOf).toBe("");
        await press("Save");
        expect(onSubmit).toHaveBeenCalledTimes(1);
      });

      test("required, and all of them are gone: focus goes to the group", async () => {
        const props = { required: true, errorMessages: missing };
        show(week, ["Monday"], props);
        await expect.element(box("Monday")).toBeChecked();
        show([], ["Monday"], props);
        await expect.element(box("Monday")).not.toBeInTheDocument();
        await press("Save");
        expect(onSubmit).not.toHaveBeenCalled();
        await expect.poll(errorOf).toBe("Pick a day.");
        await expect.element(group()).toHaveFocus();
      });

      test("`validate` gets what is sent", async () => {
        show(week, ["Monday", "Tuesday"]);
        await expect.element(box("Monday")).toBeChecked();
        show(["Tuesday", "Wednesday"], ["Monday", "Tuesday"]);
        await expect.element(box("Monday")).not.toBeInTheDocument();
        await press("Save");
        expect(sent()).toEqual(["Tuesday"]);
        expect(validate.mock.calls).toEqual([[["Tuesday"]]]);
      });

      test("the product still hears of it, and it comes back as it was", async () => {
        show(week, ["Monday", "Tuesday"]);
        await box("Tuesday").click();
        await box("Wednesday").click();
        show(["Tuesday"], ["Monday", "Tuesday"]);
        await expect.element(box("Monday")).not.toBeInTheDocument();
        await box("Tuesday").click();
        expect(heard).toHaveBeenLastCalledWith(["Monday", "Wednesday", "Tuesday"]);
        await box("Tuesday").click();
        expect(heard).toHaveBeenLastCalledWith(["Monday", "Wednesday"]);
        show(week, ["Monday", "Tuesday"]);
        await expect.element(box("Monday")).toBeChecked();
        await expect.element(box("Tuesday")).not.toBeChecked();
        await expect.element(box("Wednesday")).toBeChecked();
        expect(sent()).toEqual(["Monday", "Wednesday"]);
      });

      test("a reset in between also counts for it", async () => {
        show(week, ["Monday"]);
        await box("Monday").click();
        await box("Wednesday").click();
        show(["Tuesday"], ["Monday"]);
        await expect.element(box("Monday")).not.toBeInTheDocument();
        await press("Reset");
        await settle();
        show(week, ["Monday"]);
        await expect.element(box("Monday")).toBeVisible();
        await expect.poll(sent).toEqual(by === "the tags" ? ["Monday"] : ["Wednesday"]);
      });
    });

    test("one that arrives together with its value is on", async () => {
      const days = (all: string[]) => (
        <Days value={all}>
          <Items days={all} />
        </Days>
      );
      render(days(["Monday"]));
      await expect.element(box("Monday")).toBeChecked();
      render(days(["Monday", "Tuesday"]));
      await expect.element(box("Tuesday")).toBeChecked();
      expect(tag("Tuesday").defaultChecked).toBe(true);
    });

    test("hidden instead of gone, it is still sent", async () => {
      render(
        form(
          <Days defaultValue={["Monday"]} required>
            <Field label="Monday" hidden>
              <Checkbox value="Monday" />
            </Field>
            <Items days={["Tuesday"]} />
          </Days>,
        ),
      );
      await expect.element(box("Tuesday")).toBeVisible();
      await press("Save");
      expect(onSubmit).toHaveBeenCalledTimes(1);
      expect(sent()).toEqual(["Monday"]);
    });
  });

  test("one that is disabled is not sent either, so it is not enough", async () => {
    const validate = vi.fn();
    render(
      form(
        <Days required defaultValue={["Monday"]} validate={validate}>
          <Items days={["Monday"]} disabled />
          <Items days={["Tuesday"]} />
        </Days>,
      ),
    );
    await press("Save");
    expect(onSubmit).not.toHaveBeenCalled();
    await expect.element(box("Tuesday")).toHaveFocus();
    await box("Tuesday").click();
    await isFixed("Tuesday");
    await press("Save");
    expect(sent()).toEqual(["Tuesday"]);
    expect(validate).toHaveBeenLastCalledWith(["Tuesday"]);
  });

  test("focus goes to the first one on the page, not the first one that was drawn", async () => {
    const Late = () => {
      const [isThere, setThere] = useState(false);
      useEffect(() => setThere(true), []);
      return isThere && <Items days={["Monday"]} />;
    };
    render(
      form(
        <Days required>
          <Late />
          <Items days={["Tuesday"]} />
        </Days>,
      ),
    );
    await expect.element(box("Monday")).toBeVisible();
    await press("Save");
    await expect.element(box("Monday")).toHaveFocus();
  });

  test("read-only: all are sent, none can be changed, and nothing is checked", async () => {
    const onValueChange = vi.fn();
    const props = { readOnly: true, required: true, onValueChange };
    render(form(<Days {...props} defaultValue={["Monday"]} />));
    await box("Monday").click();
    await page.getByText("Tuesday").click();
    expect(sent()).toEqual(["Monday"]);
    expect(onValueChange).not.toHaveBeenCalled();
    await expect.element(box("Tuesday")).toHaveAttribute("aria-readonly", "true");
    render(form(<Days key="empty" {...props} />));
    await expect.element(box("Monday")).not.toBeChecked();
    await press("Save");
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  test.each([
    ["the group", <Days required disabled defaultValue={["Monday"]} />],
    [
      "a fieldset",
      <fieldset disabled>
        <Days required defaultValue={["Monday"]} />
      </fieldset>,
    ],
    [
      "each by itself",
      <Days required>
        <Items disabled />
      </Days>,
    ],
  ])("disabled by %s: nothing is sent or checked", async (_name, ui) => {
    render(form(ui));
    await expect.element(box("Monday")).toBeDisabled();
    await press("Save");
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(sent()).toEqual([]);
  });

  test("a group outside of the form that names it with `form` belongs to it", async () => {
    render(
      <>
        <Days form="far" required errorMessages={{ valueMissing: "Pick a day." }} />
        <form id="far" onSubmit={onSubmit}>
          <button>Save</button>
        </form>
      </>,
    );
    await press("Save");
    expect(onSubmit).not.toHaveBeenCalled();
    await expect.element(box("Monday")).toHaveFocus();
    await box("Tuesday").click();
    expect(sent()).toEqual(["Tuesday"]);
    await isFixed("Tuesday");
    await press("Save");
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  test("the error of the server is not said when the product moves focus there", async () => {
    function Moves() {
      const [error, setError] = useState<string>();
      useEffect(() => {
        if (error) tag("Monday").focus();
      }, [error]);
      return (
        <>
          <Days error={error} />
          <button onClick={() => setError("Closed then.")}>Save</button>
        </>
      );
    }
    render(<Moves />);
    await press("Save");
    await expect.element(box("Monday")).toHaveFocus();
    await expect.element(box("Monday")).toHaveAccessibleDescription("Closed then.");
    await settle();
    expect(said()).toBe("");
  });

  test("Tab stops at every checkbox, and at nothing else", async () => {
    render(<Days required />);
    await expect.element(box("Monday")).toBeVisible();
    for (const day of week) {
      await userEvent.keyboard(TAB);
      await expect.element(box(day)).toHaveFocus();
    }
  });

  test.each<[string, string, ReactNode]>([
    ["without a name", "no name for screen readers", <CheckboxGroup>{null}</CheckboxGroup>],
    [
      "with a checkbox that it cannot know of",
      "does not know of it",
      <CheckboxGroup aria-label="Days">
        <Checkbox aria-label="Monday" />
      </CheckboxGroup>,
    ],
    ...[{ checked: true }, { defaultChecked: true }, { name: "monday" }].map(
      (props): [string, string, ReactNode] => [
        `with a checkbox that has its own ${Object.keys(props)}`,
        `\`${Object.keys(props)}\` has no effect`,
        <CheckboxGroup key="0" aria-label="Days">
          <Checkbox aria-label="Monday" value="Monday" {...props} />
        </CheckboxGroup>,
      ],
    ),
  ])("warns %s", async (_name, warning, ui) => {
    const problems = watchProblems();
    render(ui);
    await expect.poll(() => String(problems)).toContain(warning);
  });

  test("does not warn when everything is there", async () => {
    const problems = watchProblems();
    render(form(<Held by="the product" required />));
    await box("Monday").click();
    await expect.element(box("Monday")).toBeChecked();
    expect(problems).toEqual([]);
  });
});
