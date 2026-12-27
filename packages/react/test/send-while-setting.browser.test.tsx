import {
  AmountField,
  Checkbox,
  CheckboxGroup,
  Field,
  SegmentedControl,
  SegmentedControlItem,
  Switch,
  Textarea,
  TextField,
} from "@tidebase-ui/react";
import { Activity, type ReactNode, useEffect, useLayoutEffect, useState } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { page, server, userEvent } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { send as sendToBrowser, UNDO } from "./amount.ts";
import { container, render, watchProblems } from "./render.tsx";

// The product holds the value. In one function it sets values, sends the form and changes other
// state, in any order. React draws at some moment in between, and what it draws is what the
// product has said so far. Whatever the order, the value that is sent is the one that was
// checked, and it is never an old one.

interface ControlProps<Value> {
  value: Value;
  onValue(value: Value): void;
  validate?: ((value: Value) => string | undefined) | undefined;
}
interface Kind<Value> {
  View(props: ControlProps<Value>): ReactNode;
  start: Value;
  /** What `start` becomes when the user does `act`. */
  next: Value;
  /** Another one than both, if there is any. */
  other?: Value;
  act(): Promise<void>;
  /** What the form sends for it. */
  sent(value: Value): string;
  /** What the user sees, in the same words. */
  shown(): string;
}

const box = (name: string) => page.getByLabelText(name, { exact: true });
const text = () => box("It").element() as HTMLInputElement;
const type = (letter: string) => async () => {
  await box("It").click();
  text().setSelectionRange(text().value.length, text().value.length);
  await userEvent.keyboard(letter);
};
const asText = {
  start: "a",
  next: "ab",
  other: "xyz",
  act: type("b"),
  sent: (value: string) => value,
  shown: () => text().value,
};
const asCheck = {
  start: false,
  next: true,
  act: () => box("It").click(),
  sent: (value: boolean) => (value ? "on" : ""),
  shown: () => ((box("It").element() as HTMLInputElement).checked ? "on" : ""),
};

// biome-ignore lint/suspicious/noExplicitAny: every kind has a value of another type.
const kinds: Record<string, Kind<any>> = {
  TextField: {
    ...asText,
    View: ({ onValue, ...props }: ControlProps<string>) => (
      <Field label="It">
        <TextField name="it" onValueChange={onValue} {...props} />
      </Field>
    ),
  },
  Textarea: {
    ...asText,
    View: ({ onValue, ...props }: ControlProps<string>) => (
      <Field label="It">
        <Textarea name="it" onValueChange={onValue} {...props} />
      </Field>
    ),
  },
  AmountField: {
    View: ({ onValue, ...props }: ControlProps<number | null>) => (
      <Field label="It">
        <AmountField name="it" onValueChange={onValue} {...props} />
      </Field>
    ),
    start: 123,
    next: 1234,
    other: 5000,
    act: type("4"),
    sent: String,
    shown: () => text().value.replaceAll(",", ""),
  },
  Checkbox: {
    ...asCheck,
    View: ({ value, onValue, validate }: ControlProps<boolean>) => (
      <Field label="It">
        <Checkbox name="it" checked={value} onCheckedChange={onValue} validate={validate} />
      </Field>
    ),
  },
  Switch: {
    ...asCheck,
    View: ({ value, onValue, validate }: ControlProps<boolean>) => (
      <Field label="It">
        <Switch name="it" checked={value} onCheckedChange={onValue} validate={validate} />
      </Field>
    ),
  },
  SegmentedControl: {
    View: ({ value, onValue, validate }: ControlProps<string>) => (
      <Field label="Kind">
        <SegmentedControl name="it" value={value} onValueChange={onValue} validate={validate}>
          {["one", "It", "three"].map((it) => (
            <SegmentedControlItem key={it} value={it}>
              {it}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
      </Field>
    ),
    start: "one",
    next: "It",
    other: "three",
    act: () => page.getByRole("radio", { name: "It", exact: true }).click(),
    sent: (value: string) => value,
    shown: () => container.querySelector("[aria-checked=true]")?.textContent ?? "",
  },
  CheckboxGroup: {
    // A new list every time, as from a product that puts it together while drawing.
    View: ({ value, onValue, ...props }: ControlProps<string[]>) => (
      <Field label="All">
        <CheckboxGroup name="it" value={[...value]} onValueChange={onValue} {...props}>
          {["one", "It", "three"].map((it) => (
            <Field key={it} label={it}>
              <Checkbox value={it} />
            </Field>
          ))}
        </CheckboxGroup>
      </Field>
    ),
    start: ["one"],
    next: ["one", "It"],
    other: ["three"],
    act: () => box("It").click(),
    sent: (value: string[]) => value.join(),
    shown: () =>
      [...container.querySelectorAll<HTMLInputElement>("input[value]")]
        .filter((it) => it.checked)
        .map((it) => it.value)
        .join(),
  },
};

const settle = () => new Promise((done) => setTimeout(done, 100));
const errorOf = () => container.querySelector("[id$=-error]")?.textContent ?? "";
const formTag = () => container.querySelector("form")!;
const now = () => new FormData(formTag()).getAll("it").join();

const sent = vi.fn<(value: string) => void>();
const heard = vi.fn();
beforeEach(() => {
  sent.mockClear();
  heard.mockClear();
});

/** What the product can do in the function that hears of the user. */
interface Steps<Value> {
  take(value: Value): void;
  /** Changes something else, so that React draws the field again. */
  save(): void;
  send(): void;
}
type Order<Value> = (value: Value, steps: Steps<Value>) => void;

function Form<Value>({
  kind: { View },
  start,
  forbidden,
  onValue = (value, { take }) => take(value),
  onFill = () => {},
  by = "onSubmit",
}: {
  kind: Kind<Value>;
  start: Value;
  forbidden?: Value | undefined;
  onValue?: Order<Value>;
  onFill?(steps: Steps<Value>): void;
  by?: "onSubmit" | "action";
}) {
  const [value, setValue] = useState(start);
  const [isSaving, setSaving] = useState(false);
  const steps: Steps<Value> = {
    take: setValue,
    save: () => setSaving(true),
    send: () => formTag().requestSubmit(),
  };
  return (
    <form
      data-saving={isSaving}
      {...(by === "action"
        ? { action: (data: FormData) => sent(data.getAll("it").join()) }
        : {
            onSubmit: (event) => {
              event.preventDefault();
              sent(new FormData(event.currentTarget).getAll("it").join());
            },
          })}
    >
      <View
        value={value}
        onValue={(it) => {
          heard(it);
          onValue(it, steps);
        }}
        validate={(it) =>
          forbidden !== undefined && String(it) === String(forbidden) ? "Taken." : undefined
        }
      />
      <button type="button" onClick={() => onFill(steps)}>
        Fill
      </button>
      <button>Save</button>
    </form>
  );
}
const compose = (text: string) =>
  sendToBrowser("Input.imeSetComposition", { text, selectionStart: 1, selectionEnd: 1 });
const press = (name: string) => page.getByRole("button", { name, exact: true }).click();

describe.each(Object.keys(kinds))("%s", (name) => {
  const kind = kinds[name]!;
  const { start, next, other = start } = kind;
  const hasOther = "other" in kind;
  /** Everything there is to know once it is over. */
  const result = () => ({
    sent: sent.mock.calls.flat(),
    shown: kind.shown(),
    form: now(),
    error: errorOf(),
  });

  describe.each(["onSubmit", "action"] as const)("a button sets a value and sends, %s", (by) => {
    const fill =
      (value: unknown) =>
      ({ take, send }: Steps<unknown>) => {
        take(value);
        send();
      };

    test.each([true, false])("a wrong one is made right, its error shows: %s", async (shows) => {
      render(<Form kind={kind} by={by} start={next} forbidden={next} onFill={fill(start)} />);
      await expect.poll(kind.shown).toBe(kind.sent(next));
      if (shows) {
        await press("Save");
        await expect.poll(errorOf).toBe("Taken.");
      }
      await press("Fill");
      await settle();
      const right = kind.sent(start);
      expect(result()).toEqual({ sent: [right], shown: right, form: right, error: "" });
    });

    test("a right one becomes wrong: it is not sent", async () => {
      render(<Form kind={kind} by={by} start={start} forbidden={next} onFill={fill(next)} />);
      await expect.poll(kind.shown).toBe(kind.sent(start));
      await press("Fill");
      await settle();
      const wrong = kind.sent(next);
      expect(result()).toEqual({ sent: [], shown: wrong, form: wrong, error: "Taken." });
    });

    test("a right one becomes another right one", async () => {
      render(<Form kind={kind} by={by} start={start} onFill={fill(hasOther ? other : next)} />);
      await expect.poll(kind.shown).toBe(kind.sent(start));
      await press("Fill");
      await settle();
      const right = kind.sent(hasOther ? other : next);
      expect(result()).toEqual({ sent: [right], shown: right, form: right, error: "" });
    });
  });

  test.runIf(hasOther).each(["right", "wrong"])(
    "the product makes another value of what the user did, and sends: a %s one",
    async (is) => {
      render(
        <Form
          kind={kind}
          start={start}
          forbidden={is === "wrong" ? other : next}
          onValue={(_value, { take, save, send }) => {
            take(other);
            save();
            send();
          }}
        />,
      );
      await kind.act();
      await settle();
      const value = kind.sent(other);
      expect(result()).toEqual({
        sent: is === "wrong" ? [] : [value],
        shown: value,
        form: value,
        error: is === "wrong" ? "Taken." : "",
      });
      expect(heard).toHaveBeenCalledTimes(1);
    },
  );

  const orders: [string, Order<unknown>][] = [
    ["takes, sends", (value, { take, send }) => [take(value), send()]],
    ["sends, takes", (value, { take, send }) => [send(), take(value)]],
    ["saves, sends, takes", (value, { take, save, send }) => [save(), send(), take(value)]],
    ["saves, takes, sends", (value, { take, save, send }) => [save(), take(value), send()]],
    ["sends, saves, takes", (value, { take, save, send }) => [send(), save(), take(value)]],
  ];
  describe.each(orders)("the user changes it, and the product %s", (_order, go) => {
    test("a right one is sent", async () => {
      render(<Form kind={kind} start={start} onValue={go} />);
      await kind.act();
      await settle();
      const right = kind.sent(next);
      expect(result()).toEqual({ sent: [right], shown: right, form: right, error: "" });
      expect(heard.mock.calls).toEqual([[next]]);
    });

    test("a wrong one is not", async () => {
      render(<Form kind={kind} start={start} forbidden={next} onValue={go} />);
      await kind.act();
      await settle();
      const wrong = kind.sent(next);
      expect(result()).toEqual({ sent: [], shown: wrong, form: wrong, error: "Taken." });
      expect(heard.mock.calls).toEqual([[next]]);
    });
  });

  test.each(["right", "wrong"])(
    "the product saves and sends, but never takes a %s one: its own value stays",
    async (is) => {
      render(
        <Form
          kind={kind}
          start={start}
          forbidden={is === "wrong" ? next : undefined}
          onValue={(_value, { save, send }) => [save(), send()]}
        />,
      );
      for (const times of [1, 2]) {
        await kind.act();
        await settle();
        const old = kind.sent(start);
        expect(result()).toEqual({
          sent: is === "wrong" ? [] : Array(times).fill(kind.sent(next)),
          shown: old,
          form: old,
          error: "",
        });
        expect(heard.mock.calls).toEqual(Array(times).fill([next]));
      }
    },
  );

  test("the product sends, and takes a wrong one a moment later: it is checked with the next try", async () => {
    render(
      <Form
        kind={kind}
        start={start}
        forbidden={next}
        onValue={(value, { take, send }) => [send(), setTimeout(() => take(value), 30)]}
      />,
    );
    await kind.act();
    await settle();
    const wrong = kind.sent(next);
    expect(result()).toEqual({ sent: [], shown: wrong, form: wrong, error: "" });
    await press("Save");
    await settle();
    expect(result()).toEqual({ sent: [], shown: wrong, form: wrong, error: "Taken." });
  });
});

describe("a button sets a value, and nothing is checked", () => {
  function Unchecked({
    kind,
    no,
    isPatient,
  }: {
    kind: Kind<unknown>;
    no: string;
    isPatient: boolean;
  }) {
    const [isSet, set] = useState(false);
    const send = () => {
      const save = container.querySelector<HTMLButtonElement>("button:not([type])")!;
      formTag().requestSubmit(save);
    };
    useEffect(() => {
      if (isSet && isPatient) send();
    });
    return (
      <form
        noValidate={no === "noValidate"}
        onSubmit={(event) => {
          event.preventDefault();
          sent(`${now()} ${new FormData(event.currentTarget).get("plain")}`);
        }}
      >
        <kind.View value={isSet ? kind.next : kind.start} onValue={() => {}} />
        <input name="plain" aria-label="plain" value={isSet ? "new" : "old"} readOnly />
        <button type="button" onClick={() => [set(true), isPatient || send()]}>
          Fill
        </button>
        <button formNoValidate={no === "formNoValidate"}>Save</button>
      </form>
    );
  }

  describe.each(["noValidate", "formNoValidate"])("%s", (no) => {
    // What field.mdx says. Without a check nobody has React draw first.
    test.each(Object.keys(kinds))("%s: it is sent once it shows, like an <input>", async (name) => {
      const kind = kinds[name]!;
      render(<Unchecked key="at once" kind={kind} no={no} isPatient={false} />);
      await press("Fill");
      await settle();
      expect(sent.mock.calls).toEqual([[`${kind.sent(kind.start)} old`]]);
      expect([kind.shown(), now()]).toEqual([kind.sent(kind.next), kind.sent(kind.next)]);
      sent.mockClear();
      render(<Unchecked key="later" kind={kind} no={no} isPatient />);
      await expect.poll(kind.shown).toBe(kind.sent(kind.start));
      await press("Fill");
      await expect.poll(() => sent.mock.calls.length).toBeGreaterThan(0);
      expect(sent.mock.calls[0]).toEqual([`${kind.sent(kind.next)} new`]);
    });
  });
});

describe("the product hides the field in the same function", () => {
  function Step({
    kind,
    start,
    forbidden,
    first = "visible",
    remove = false,
    onValue = () => {},
    onFill = () => {},
  }: {
    kind: Kind<unknown>;
    start: unknown;
    forbidden?: unknown;
    first?: "visible" | "hidden";
    /** Takes the field away instead. */
    remove?: boolean;
    onValue?(value: unknown, steps: StepSteps): void;
    onFill?(steps: StepSteps): void;
  }) {
    const [mode, setMode] = useState(first);
    const [value, setValue] = useState(start);
    const [plain, setPlain] = useState("old");
    const steps: StepSteps = {
      take(next) {
        setValue(next);
        setPlain("new");
      },
      hide: () => setMode("hidden"),
      show: () => setMode("visible"),
      send: () => formTag().requestSubmit(),
    };
    const field = (
      <>
        <kind.View
          value={value}
          onValue={(it) => onValue(it, steps)}
          validate={(it) =>
            forbidden !== undefined && String(it) === String(forbidden) ? "Taken." : undefined
          }
        />
        <input name="plain" aria-label="plain" value={plain} readOnly />
      </>
    );
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          sent(`${now()} ${new FormData(event.currentTarget).get("plain")}`);
        }}
      >
        {remove ? mode === "visible" && field : <Activity mode={mode}>{field}</Activity>}
        <Field label="Always there">
          <TextField />
        </Field>
        <button type="button" onClick={() => onFill(steps)}>
          Fill
        </button>
        <button type="button" onClick={steps.show}>
          Back
        </button>
        <button>Save</button>
      </form>
    );
  }
  interface StepSteps {
    take(value: unknown): void;
    hide(): void;
    show(): void;
    send(): void;
  }
  const crashed = vi.fn((event: ErrorEvent) => event.preventDefault());
  beforeEach(() => {
    crashed.mockClear();
    window.addEventListener("error", crashed);
    return () => window.removeEventListener("error", crashed);
  });

  describe.each(Object.keys(kinds))("%s", (name) => {
    const kind = kinds[name]!;
    const { start, next } = kind;

    test.each<[string, (value: unknown, steps: StepSteps) => void]>([
      ["takes, hides, sends", (value, { take, hide, send }) => [take(value), hide(), send()]],
      ["hides, sends, takes", (value, { take, hide, send }) => [hide(), send(), take(value)]],
      ["sends, takes, hides", (value, { take, hide, send }) => [send(), take(value), hide()]],
    ])("%s: what the user did is checked, and sent if it is right", async (_order, go) => {
      render(<Step kind={kind} start={start} forbidden={next} onValue={go} />);
      await kind.act();
      await settle();
      expect(sent).not.toHaveBeenCalled();
      await press("Back");
      await expect.poll(errorOf).toBe("Taken.");
      expect(kind.shown()).toBe(kind.sent(next));

      render(<Step key="right" kind={kind} start={start} onValue={go} />);
      await expect.poll(kind.shown).toBe(kind.sent(start));
      await kind.act();
      await settle();
      expect(sent.mock.calls.flat()[0]).toMatch(new RegExp(`^${kind.sent(next)} `));
      expect(now()).toBe(kind.sent(next));
      expect(crashed).not.toHaveBeenCalled();
    });

    test("a bug in `validate` while the step goes away keeps the form, and the page", async () => {
      const bug = {
        toString() {
          throw new Error("A bug.");
        },
      };
      const go = ({ hide, send }: StepSteps) => [hide(), send()];
      render(<Step kind={kind} start={start} forbidden={bug} onFill={go} />);
      await expect.poll(kind.shown).toBe(kind.sent(start));
      await press("Fill");
      await settle();
      expect(sent).not.toHaveBeenCalled();
      expect(crashed).toHaveBeenCalled();
      expect(now()).toBe(kind.sent(start));
    });

    test("a field that is gone does not keep the form", async () => {
      render(
        <Step
          remove
          kind={kind}
          start={next}
          forbidden={next}
          onFill={({ hide, send }) => [hide(), send()]}
        />,
      );
      await expect.poll(kind.shown).toBe(kind.sent(next));
      await press("Fill");
      await settle();
      expect(sent.mock.calls).toEqual([[" null"]]);
      expect(crashed).not.toHaveBeenCalled();
    });

    test("a step that shows again with the value is checked", async () => {
      const go = ({ take, show, send }: StepSteps) => [take(next), show(), send()];
      render(<Step kind={kind} first="hidden" start={start} forbidden={next} onFill={go} />);
      await settle();
      await press("Fill");
      await settle();
      expect([sent.mock.calls.length, errorOf()]).toEqual([0, "Taken."]);
    });

    test("React draws a hidden step later: until then it sends the old value, as the article says", async () => {
      const go = ({ take, send }: StepSteps) => [take(next), send()];
      render(<Step kind={kind} first="hidden" start={start} onFill={go} />);
      await settle();
      await press("Fill");
      await settle();
      await press("Save");
      // The same as an <input> of the product.
      expect(sent.mock.calls.flat()).toEqual([`${kind.sent(start)} old`, `${kind.sent(next)} new`]);
    });
  });
});

describe("the text that the user is in", () => {
  const save: Order<unknown> = (value, { take, save, send }) => [save(), send(), take(value)];
  const texts = ["TextField", "Textarea", "AmountField"] as const;
  const middle = { TextField: "ac", Textarea: "ac", AmountField: 13 };

  test.each(texts.flatMap((name) => [[name, "right"] as const, [name, "wrong"] as const]))(
    "%s: the cursor stays where it is, and one step back undoes one key, a %s one",
    async (name, is) => {
      const kind = kinds[name]!;
      const first = middle[name];
      const letter = name === "AmountField" ? "2" : "b";
      const after = name === "AmountField" ? 123 : "abc";
      render(
        <Form
          kind={kind}
          start={first}
          forbidden={is === "wrong" ? after : undefined}
          onValue={save}
        />,
      );
      await box("It").click();
      text().setSelectionRange(1, 1);
      await userEvent.keyboard(letter);
      await settle();
      expect([text().value, text().selectionStart, text().selectionEnd]).toEqual([
        String(after),
        2,
        2,
      ]);
      expect(errorOf()).toBe(is === "wrong" ? "Taken." : "");
      await userEvent.keyboard(UNDO);
      await settle();
      expect(text().value).toBe(String(first));
      expect(heard.mock.calls).toEqual([[after], [first]]);
      expect(sent.mock.calls.flat()).toEqual(
        is === "wrong" ? [String(first)] : [String(after), String(first)],
      );
    },
  );

  test.each(texts)("%s: leaving it tells nobody of the same value again", async (name) => {
    const kind = kinds[name]!;
    render(<Form kind={kind} start={kind.start} forbidden={kind.next} onValue={save} />);
    await kind.act();
    await userEvent.tab();
    await settle();
    expect(heard.mock.calls).toEqual([[kind.next]]);
  });

  test.runIf(server.browser === "chromium").each(["right", "wrong"])(
    "a character of Korean stays in one piece, a %s one",
    async (is) => {
      render(
        <Form
          kind={kinds.TextField!}
          start=""
          forbidden={is === "wrong" ? "가" : undefined}
          onValue={save}
        />,
      );
      await box("It").click();
      for (const it of ["ㄱ", "가"]) await compose(it);
      await settle();
      expect(text().value).toBe("가");
      await compose("각");
      expect(text().value).toBe("각");
      expect(heard.mock.calls.flat()).toEqual(["ㄱ", "가", "각"]);
      expect(sent.mock.calls.flat()).toEqual(is === "wrong" ? ["ㄱ", "각"] : ["ㄱ", "가", "각"]);
    },
  );
});

test("one answer to the user can change several fields: each is sent as it is then", async () => {
  const { View } = kinds.TextField!;
  function Two() {
    const [name, setName] = useState("a");
    const [isOn, setOn] = useState(false);
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          sent([...new FormData(event.currentTarget)].map((it) => it.join("=")).join(" "));
        }}
      >
        <View
          value={name}
          onValue={(next) => {
            setOn(true);
            formTag().requestSubmit();
            setName(next as string);
          }}
        />
        <Field label="Other">
          <Checkbox name="other" checked={isOn} onCheckedChange={setOn} />
        </Field>
      </form>
    );
  }
  render(<Two />);
  await kinds.TextField!.act();
  await settle();
  expect(sent.mock.calls.flat()).toEqual(["it=ab other=on"]);
});

test("a field that arrives with the value is checked too", async () => {
  function More() {
    const [isOpen, setOpen] = useState(false);
    return (
      <form onSubmit={(event) => [event.preventDefault(), sent("sent")]}>
        {isOpen && (
          <Field label="It">
            <TextField name="it" defaultValue="a" validate={() => "Taken."} />
          </Field>
        )}
        <Field label="Other">
          <TextField name="other" />
        </Field>
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            formTag().requestSubmit();
          }}
        >
          Fill
        </button>
      </form>
    );
  }
  render(<More />);
  await press("Fill");
  await settle();
  expect(errorOf()).toBe("Taken.");
  expect(sent).not.toHaveBeenCalled();
});

test("`required` and empty: filling and sending at once sends nothing, but leaves no error", async () => {
  const View = () => {
    const [value, setValue] = useState("");
    return (
      <form onSubmit={(event) => [event.preventDefault(), sent(now())]}>
        <Field label="It">
          <TextField name="it" required value={value} onValueChange={setValue} />
        </Field>
        <button type="button" onClick={() => [setValue("ab"), formTag().requestSubmit()]}>
          Fill
        </button>
        <button>Save</button>
      </form>
    );
  };
  render(<View />);
  await press("Save");
  await expect.poll(errorOf).not.toBe("");
  await press("Fill");
  await settle();
  expect([text().value, errorOf()]).toEqual(["ab", ""]);
  expect(sent).not.toHaveBeenCalled();
  await press("Save");
  await settle();
  expect(sent.mock.calls.flat()).toEqual(["ab"]);
});

test.each([
  ["useEffect", useEffect],
  ["useLayoutEffect", useLayoutEffect],
])("sent in %s, React warns no more than once", async (_name, useIt) => {
  function Sender({ error }: { error: string | undefined }) {
    const [count, setCount] = useState(0);
    useIt(() => {
      if (count > 0) formTag().requestSubmit();
    }, [count]);
    return (
      <form onSubmit={(event) => [event.preventDefault(), sent(now())]}>
        <Field label="It">
          <TextField name="it" value="a" onValueChange={() => {}} validate={() => error} />
        </Field>
        <button type="button" onClick={() => setCount(count + 1)}>
          Fill
        </button>
      </form>
    );
  }
  for (const error of [undefined, "Taken."]) {
    render(<Sender error={error} />);
    await expect.element(box("It")).toBeVisible();
    const problems = watchProblems();
    await press("Fill");
    await settle();
    expect(errorOf()).toBe(error ?? "");
    expect(problems.filter((it) => String(it).includes("flushSync")).length).toBeLessThanOrEqual(1);
    expect(problems.length).toBeLessThanOrEqual(1);
  }
  expect(sent.mock.calls.flat()).toEqual(["a"]);
});
