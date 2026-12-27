import { Checkbox, CheckboxGroup, Field, Switch, TextField } from "@tidebase-ui/react";
import { Activity, type ReactNode, useState } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { container, render } from "./render.tsx";

// A form in steps keeps the ones before in an <Activity>. While that hides them, React stops
// their effects as if they were gone, but the browser still sends them.

const DAYS = ["mon", "tue", "wed"];
const box = (name: string) => page.getByRole("checkbox", { name, exact: true });
const alerts = () => page.getByRole("switch", { name: "alerts", exact: true });
const settle = () => new Promise((done) => setTimeout(done, 50));
const read = (data: FormData) => [...data].map((it) => it.join("=")).join(" ");
/** What the form would send now. As nothing is disabled here, it is also what shows. */
const now = () => read(new FormData(container.querySelector("form")!));

const sent = vi.fn();
const heard = vi.fn();
beforeEach(() => {
  sent.mockClear();
  heard.mockClear();
});

/** Presses buttons outside of the step, and waits for React to be done with each. */
async function press(...names: string[]) {
  for (const name of names) {
    await page.getByRole("button", { name, exact: true }).click();
    await settle();
  }
}

/** Saves with the action of a form, after which React resets it. */
function Steps({
  children,
  set,
  first = 1,
}: {
  children: ReactNode;
  set?(): void;
  first?: number;
}) {
  const [step, setStep] = useState(first);
  const [count, setCount] = useState(0);
  return (
    <form action={(data) => void sent(read(data))} data-count={count}>
      <Activity mode={step === 1 ? "visible" : "hidden"}>{children}</Activity>
      {[
        <button key="next" type="button" onClick={() => setStep(2)}>
          Next
        </button>,
        <button key="back" type="button" onClick={() => setStep(1)}>
          Back
        </button>,
        <button key="draw" type="button" onClick={() => setCount(count + 1)}>
          Draw
        </button>,
        <button key="set" type="button" onClick={set}>
          Set
        </button>,
      ]}
      <button>Save</button>
      <button type="reset">Reset</button>
    </form>
  );
}
const Days = (props: Partial<Parameters<typeof CheckboxGroup>[0]>) => (
  <Field label="days">
    <CheckboxGroup name="days" {...props}>
      {props.children ??
        DAYS.map((day) => (
          <Field key={day} label={day}>
            <Checkbox value={day} />
          </Field>
        ))}
    </CheckboxGroup>
  </Field>
);
/** `text` is there to compare with: React itself takes care of that one. */
const ByTags = () => (
  <Steps>
    <Field label="text">
      <TextField name="text" defaultValue="old" />
    </Field>
    <Field label="agree">
      <Checkbox name="agree" onCheckedChange={(it) => heard("agree", it)} />
    </Field>
    <Field label="alerts">
      <Switch name="alerts" defaultChecked onCheckedChange={(it) => heard("alerts", it)} />
    </Field>
    <Days defaultValue={["mon"]} onValueChange={(it) => heard("days", it)} />
  </Steps>
);
function ByProduct({ first }: { first?: number }) {
  const [text, setText] = useState("old");
  const [agree, setAgree] = useState(false);
  const [on, setOn] = useState(true);
  const [days, setDays] = useState(["mon"]);
  const set = () => {
    setText("set");
    setAgree((it) => !it);
    setOn((it) => !it);
    setDays(["wed", "mon"]);
  };
  const hear =
    <Value,>(name: string, take: (value: Value) => void) =>
    (value: Value) => {
      heard(name, value);
      take(value);
    };
  return (
    <Steps set={set} {...(first && { first })}>
      <Field label="text">
        <TextField name="text" value={text} onValueChange={setText} />
      </Field>
      <Field label="agree">
        <Checkbox name="agree" checked={agree} onCheckedChange={hear("agree", setAgree)} />
      </Field>
      <Field label="alerts">
        <Switch name="alerts" checked={on} onCheckedChange={hear("alerts", setOn)} />
      </Field>
      <Days value={days} onValueChange={hear("days", setDays)} />
    </Steps>
  );
}

const START = "text=old alerts=on days=mon";
const CHOSEN = "text=new agree=on days=tue days=wed";
/** Everything is another value than at the start, and `wed` was turned on before `tue`. */
async function choose() {
  await page.getByRole("textbox", { name: "text" }).fill("new");
  await box("agree").click();
  await alerts().click();
  for (const day of ["wed", "tue", "mon"]) await box(day).click();
  await expect.poll(now).toBe(CHOSEN);
  heard.mockClear();
}
/** The product has to hear of the very first press, and the form has to send it. */
async function pressAll() {
  await box("agree").click();
  await alerts().click();
  await box("tue").click();
  await settle();
  return heard.mock.calls;
}

describe("the tags hold the values", () => {
  test.each([
    ["saved", ["Save"], [CHOSEN]],
    ["drawn again and saved", ["Draw", "Save"], [CHOSEN]],
    ["saved, drawn again and saved", ["Save", "Draw", "Save"], [CHOSEN, START]],
    ["saved twice", ["Save", "Save"], [CHOSEN, START]],
    ["reset", ["Reset"], []],
  ])(
    "%s while hidden: back at the start, for the user, the form and the product",
    async (_name, steps, expected) => {
      render(<ByTags />);
      await choose();
      await press("Next", ...steps);
      expect(sent.mock.calls.flat()).toEqual(expected);
      expect(now()).toBe(START);
      await press("Back");
      await expect.element(box("mon")).toBeVisible();
      expect(now()).toBe(START);
      expect(heard).not.toHaveBeenCalled();
      expect(await pressAll()).toEqual([
        ["agree", true],
        ["alerts", false],
        ["days", ["mon", "tue"]],
      ]);
      await press("Save");
      expect(sent).toHaveBeenLastCalledWith("text=old agree=on days=mon days=tue");
    },
  );

  test("only hidden and shown again: everything is as it was, also the order", async () => {
    render(<ByTags />);
    await choose();
    await press("Next", "Draw", "Back");
    expect(now()).toBe(CHOSEN);
    await box("mon").click();
    expect(heard.mock.calls).toEqual([["days", ["wed", "tue", "mon"]]]);
  });

  test("what code turned on while hidden is sent, and shows", async () => {
    render(<ByTags />);
    await choose();
    await press("Next");
    const tag = container.querySelector<HTMLInputElement>("input[value=mon]")!;
    tag.checked = true;
    expect(now()).toBe("text=new agree=on days=mon days=tue days=wed");
    await press("Back");
    expect(now()).toBe("text=new agree=on days=mon days=tue days=wed");
    await box("tue").click();
    expect(heard.mock.calls).toEqual([["days", ["wed", "mon"]]]);
  });

  test("a reset while hidden also counts for a checkbox that is not there", async () => {
    const steps = (days: string[]) => (
      <Steps>
        <Days defaultValue={["mon"]}>
          {days.map((day) => (
            <Field key={day} label={day}>
              <Checkbox value={day} />
            </Field>
          ))}
        </Days>
      </Steps>
    );
    render(steps(DAYS));
    await box("tue").click();
    render(steps(["mon"]));
    await expect.element(box("tue")).not.toBeInTheDocument();
    await press("Next", "Save", "Back");
    render(steps(DAYS));
    await expect.element(box("tue")).toBeVisible();
    expect(now()).toBe("days=mon");
  });
});

describe("the product holds the values", () => {
  const SET = "text=set alerts=on days=mon days=wed";
  test.each([
    ["saved", ["Save"], [CHOSEN], CHOSEN],
    ["drawn again and saved", ["Draw", "Save"], [CHOSEN], CHOSEN],
    ["saved twice", ["Save", "Save"], [CHOSEN, CHOSEN], CHOSEN],
    ["reset", ["Reset"], [], CHOSEN],
    ["changed and saved twice", ["Set", "Save", "Save"], [SET, SET], SET],
    ["saved, changed and saved twice", ["Save", "Set", "Save", "Save"], [CHOSEN, SET, SET], SET],
  ])("%s while hidden: the values of the product stay", async (_name, steps, expected, after) => {
    render(<ByProduct />);
    await choose();
    await press("Next", ...steps);
    expect(sent.mock.calls.flat()).toEqual(expected);
    expect(now()).toBe(after);
    await press("Back");
    await expect.element(box("mon")).toBeVisible();
    expect(now()).toBe(after);
    expect(heard).not.toHaveBeenCalled();
    const isSet = after === SET;
    expect(await pressAll()).toEqual([
      ["agree", isSet],
      ["alerts", !isSet],
      ["days", isSet ? ["wed", "mon", "tue"] : ["wed"]],
    ]);
    await press("Save");
    expect(sent).toHaveBeenLastCalledWith(
      isSet ? "text=set agree=on days=mon days=tue days=wed" : "text=new alerts=on days=wed",
    );
  });

  test("a step that nobody has seen so far sends them too, every time", async () => {
    render(<ByProduct first={2} />);
    await press("Set", "Save", "Save");
    const all = "text=set agree=on days=mon days=wed";
    expect(sent.mock.calls.flat()).toEqual([all, all]);
    await press("Back");
    expect(now()).toBe(all);
    expect(heard).not.toHaveBeenCalled();
  });
});

test.each(["the tags", "the product"])("read-only and mixed stay so, held by %s", async (by) => {
  const on = by === "the tags" ? { defaultChecked: true } : { checked: true };
  render(
    <Steps>
      <Field label="locked">
        <Checkbox name="locked" readOnly {...on} />
      </Field>
      <Field label="locked switch">
        <Switch name="switch" readOnly {...on} />
      </Field>
      <Field label="mixed">
        <Checkbox name="mixed" indeterminate {...on} />
      </Field>
    </Steps>,
  );
  const all = "locked=on switch=on mixed=on";
  await press("Next", "Save", "Save", "Back");
  expect(sent.mock.calls.flat()).toEqual([all, all]);
  await expect.element(box("mixed")).toBePartiallyChecked();
  await box("locked").click();
  await page.getByRole("switch", { name: "locked switch" }).click();
  expect(now()).toBe(all);
});

test.each([
  ["TextField", <TextField key="it" required />],
  ["Checkbox", <Checkbox key="it" required />],
  ["Switch", <Switch key="it" required />],
])(
  "required and hidden, %s: the browser keeps the form, as the articles say",
  async (_name, it) => {
    render(
      <Steps first={2}>
        <Field label="it">{it}</Field>
      </Steps>,
    );
    await press("Save");
    expect(sent).not.toHaveBeenCalled();
  },
);

test("required and hidden, a group: the form is sent, as the articles say", async () => {
  render(
    <Steps first={2}>
      <Days required />
    </Steps>,
  );
  await press("Save");
  expect(sent.mock.calls).toEqual([[""]]);
});
