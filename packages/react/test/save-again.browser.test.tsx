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
import { Activity, type ReactNode, useState } from "react";
import { flushSync } from "react-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { container, render } from "./render.tsx";

// Someone saves, the form is empty again, and they enter the same once more. The product holds
// the value. What shows, what is sent and what the product knows have to be the same.
//
// The button is pressed for real. `requestSubmit()` and `element.click()` are not the same:
// under a function of the page no microtask runs, and after a real press one runs between any
// two listeners of the `submit` event.

interface ControlProps<Value> {
  value: Value;
  onValue(value: Value): void;
  validate?: ((value: Value) => string | undefined) | undefined;
  /** Turns on `required`, and `min` where there is one. */
  isChecked?: boolean;
}
interface Kind<Value> {
  View(props: ControlProps<Value>): ReactNode;
  none: Value;
  full: Value;
  /** How the user can enter `full`. */
  ways: Record<string, () => Promise<void>>;
  /** Takes away what the user has entered. */
  clear(): Promise<void>;
  /** What the form sends for it. */
  sent(value: Value): string;
  /** What the user sees, in the same words. */
  shown(): string;
  /**
   * The browser itself shows what the user does to one of its fields. Here nothing shows until
   * the product has taken the value, and nothing new does while an `<Activity>` hides it.
   */
  isShownByUs?: true;
}

const LABEL = "Amount";
const box = () => page.getByLabelText(LABEL, { exact: true });
const tag = () => box().element() as HTMLInputElement;
const settle = () => new Promise((done) => setTimeout(done, 60));
/** Also waits for the effects of React. What the user did before them is told in another way. */
const isReady = async () => {
  await expect.element(box()).toBeVisible();
  await settle();
};
const formTag = () => container.querySelector("form")!;
/** Reading the form has an event of its own, the same as when the browser sends it. */
let isTest = false;
const inForm = (data?: FormData) => {
  isTest = true;
  const all = (data ?? new FormData(formTag())).getAll("it");
  isTest = false;
  return all.join();
};
const errorOf = () => container.querySelector("[id$=-error]")?.textContent ?? "";

const selectAll = () => {
  tag().focus();
  tag().select();
};
const asText = (letter: string, letters: string) => ({
  ways: {
    // Like a paste. Not a real one: files run side by side, and there is only one clipboard. That
    // is in amount-field.browser.test.tsx.
    "at once": async () => {
      selectAll();
      document.execCommand("insertText", false, letters);
    },
    "one letter": async () => {
      selectAll();
      await userEvent.keyboard(letter);
    },
    "several letters": async () => {
      selectAll();
      await userEvent.keyboard(letters);
    },
  },
  async clear() {
    selectAll();
    await userEvent.keyboard("{Backspace}");
  },
});
const press = async () => {
  await box().click();
};
const asCheck = { ways: { pressed: press }, clear: press };

// biome-ignore lint/suspicious/noExplicitAny: every kind has a value of another type.
const kinds: Record<string, Kind<any>> = {
  TextField: {
    ...asText("7", "lunch"),
    View: ({ onValue, isChecked, ...props }: ControlProps<string>) => (
      <Field label={LABEL}>
        <TextField name="it" required={isChecked} onValueChange={onValue} {...props} />
      </Field>
    ),
    none: "",
    full: "lunch",
    sent: (value: string) => value,
    shown: () => tag().value,
  },
  Textarea: {
    ...asText("7", "lunch"),
    View: ({ onValue, isChecked, ...props }: ControlProps<string>) => (
      <Field label={LABEL}>
        <Textarea name="it" required={isChecked} onValueChange={onValue} {...props} />
      </Field>
    ),
    none: "",
    full: "lunch",
    sent: (value: string) => value,
    shown: () => tag().value,
  },
  AmountField: {
    ...asText("7", "8500"),
    View: ({ onValue, isChecked, ...props }: ControlProps<number | null>) => (
      <Field label={LABEL}>
        <AmountField
          name="it"
          required={isChecked}
          min={isChecked ? 1 : undefined}
          onValueChange={onValue}
          {...props}
        />
      </Field>
    ),
    none: null,
    full: 8500,
    sent: (value: number | null) => String(value ?? ""),
    shown: () => tag().value.replaceAll(",", ""),
  },
  Checkbox: {
    ...asCheck,
    View: ({ value, onValue, isChecked, validate }: ControlProps<boolean>) => (
      <Field label={LABEL}>
        <Checkbox
          name="it"
          required={isChecked}
          checked={value}
          onCheckedChange={onValue}
          validate={validate}
        />
      </Field>
    ),
    none: false,
    full: true,
    sent: (value: boolean) => (value ? "on" : ""),
    shown: () => (tag().checked ? "on" : ""),
  },
  Switch: {
    ...asCheck,
    View: ({ value, onValue, isChecked, validate }: ControlProps<boolean>) => (
      <Field label={LABEL}>
        <Switch
          name="it"
          required={isChecked}
          checked={value}
          onCheckedChange={onValue}
          validate={validate}
        />
      </Field>
    ),
    none: false,
    full: true,
    sent: (value: boolean) => (value ? "on" : ""),
    shown: () => (tag().checked ? "on" : ""),
  },
  CheckboxGroup: {
    ...asCheck,
    // A new list every time, as from a product that puts it together while drawing.
    View: ({ value, onValue, isChecked, ...props }: ControlProps<string[]>) => (
      <Field label="All">
        <CheckboxGroup
          name="it"
          required={isChecked}
          value={[...value]}
          onValueChange={onValue}
          {...props}
        >
          {["one", LABEL].map((it) => (
            <Field key={it} label={it}>
              <Checkbox value={it} />
            </Field>
          ))}
        </CheckboxGroup>
      </Field>
    ),
    none: [],
    full: [LABEL],
    sent: (value: string[]) => value.join(),
    shown: () =>
      [...container.querySelectorAll<HTMLInputElement>("input[value]")]
        .filter((it) => it.checked)
        .map((it) => it.value)
        .join(),
  },
  SegmentedControl: {
    ways: {
      pressed: press,
      "an arrow key": async () => {
        container.querySelector<HTMLElement>("[data-value='']")!.focus();
        await userEvent.keyboard("{ArrowRight}");
      },
    },
    async clear() {
      await page.getByRole("radio", { name: "None" }).click();
    },
    View: ({ value, onValue, isChecked, validate }: ControlProps<string>) => (
      <Field label="Kind">
        <SegmentedControl
          name="it"
          required={isChecked}
          value={value}
          onValueChange={onValue}
          validate={validate}
        >
          <SegmentedControlItem value="">None</SegmentedControlItem>
          <SegmentedControlItem value="lunch" aria-label={LABEL}>
            Lunch
          </SegmentedControlItem>
        </SegmentedControl>
      </Field>
    ),
    none: "",
    full: "lunch",
    sent: (value: string) => value,
    shown: () => container.querySelector<HTMLElement>("[aria-checked=true]")?.dataset.value ?? "",
    isShownByUs: true,
  },
};

const sends = {
  "the button": () => page.getByRole("button", { name: "Save" }).click(),
  Enter: async () => {
    tag().focus();
    await userEvent.keyboard("{Enter}");
  },
  "requestSubmit()": async () => formTag().requestSubmit(),
};
type Send = keyof typeof sends;
/** In a field with several lines Enter is a new line, and on a button it is a press. */
const sendsOf = (name: string) =>
  (Object.keys(sends) as Send[]).filter(
    (it) => it !== "Enter" || !(name in { Textarea, SegmentedControl }),
  );

/** What reads the form, each at another moment. */
const readers = [
  "onSubmit",
  "an action",
  "a listener that stops the event",
  "the browser",
] as const;
type Reader = (typeof readers)[number];

/** Every time that the form was sent. */
const sent = vi.fn<(it: { form: string; shown: string; known: string }) => void>();
const heard = vi.fn();
beforeEach(() => {
  sent.mockClear();
  heard.mockClear();
});

type Step = "reset" | "clear";
interface Flow {
  by?: "onSubmit" | "action";
  /** What the product does once it has read the form. */
  steps?: Step[];
  /** `onSubmit` waits for something before it reads the form. */
  isLate?: boolean;
  /** The user presses the button that resets, and the product hears of that. */
  isResetByUser?: boolean;
}
const flows = {
  "onSubmit resets the form and clears the value": { steps: ["reset", "clear"] },
  "onSubmit clears the value": { steps: ["clear"] },
  "onSubmit reads the form after an await, and clears the value": {
    isLate: true,
    steps: ["clear"],
  },
  "onSubmit resets the form": { steps: ["reset"] },
  "an action clears the value": { by: "action", steps: ["clear"] },
  "the user resets, and onReset clears the value": { isResetByUser: true },
} satisfies Record<string, Flow>;

function Form<Value>({
  kind: { View, none, sent: toSent, shown },
  flow: { by = "onSubmit", steps = [], isLate, isResetByUser },
  isChecked,
}: {
  kind: Kind<Value>;
  flow: Flow;
  isChecked: boolean;
}) {
  const [value, setValue] = useState(none);
  const save = (data: FormData) => {
    sent({ form: inForm(data), shown: shown(), known: toSent(value) });
    for (const step of steps) {
      if (step === "reset") formTag().reset();
      else setValue(none);
    }
  };
  return (
    <form
      onReset={() => isResetByUser && setValue(none)}
      {...(by === "action"
        ? { action: save }
        : {
            onSubmit: async (event) => {
              const { currentTarget: form } = event;
              event.preventDefault();
              if (isLate) await settle();
              save(new FormData(form));
            },
          })}
    >
      <View
        value={value}
        onValue={(it) => {
          heard(it);
          setValue(it);
        }}
        isChecked={isChecked}
        validate={isChecked ? (it) => (toSent(it) === "" ? "Empty." : undefined) : undefined}
      />
      <button>Save</button>
      <button type="reset">Reset</button>
    </form>
  );
}

describe.each(Object.keys(kinds))("%s", (name) => {
  const kind = kinds[name]!;

  async function saveTwice(flow: Flow, how: string, send: Send, isChecked: boolean) {
    const value = how === "one letter" ? (typeof kind.full === "number" ? 7 : "7") : kind.full;
    const full = kind.sent(value);
    render(<Form kind={kind} flow={flow} isChecked={isChecked} />);
    await isReady();
    for (const times of [1, 2]) {
      // A form that was only reset still has the value of the product.
      if (kind.shown() !== "") await kind.clear();
      await expect.poll(kind.shown).toBe("");
      heard.mockClear();
      await kind.ways[how]!();
      await expect.poll(kind.shown).toBe(full);
      await expect.poll(() => heard.mock.lastCall).toEqual([value]);
      heard.mockClear();
      await sends[send]();
      await expect.poll(() => sent.mock.calls.length).toBe(times);
      if (flow.isResetByUser) await page.getByRole("button", { name: "Reset" }).click();
      await settle();
      expect(sent.mock.calls.flat()).toEqual(
        Array(times).fill({ form: full, shown: full, known: full }),
      );
      expect(errorOf()).toBe("");
      const isEmpty = flow.isResetByUser || flow.steps?.includes("clear");
      expect([kind.shown(), inForm()]).toEqual(isEmpty ? ["", ""] : [full, full]);
      // Neither saving nor a reset is something that the user has entered.
      expect(heard).not.toHaveBeenCalled();
    }
  }
  const [first] = Object.keys(kind.ways) as [string];

  describe.each(Object.entries<Flow>(flows))("%s", (_flow, flow) => {
    test.each(sendsOf(name))("the same is entered again, and sent with %s", (send) =>
      saveTwice(flow, first, send, true),
    );
  });

  // The value takes the same way as above, so one way to send and the two kinds of form do.
  const shortFlows = [
    ["onSubmit", flows["onSubmit resets the form and clears the value"]],
    ["action", flows["an action clears the value"]],
  ] as const;
  describe.each(shortFlows)("by %s", (_by, flow) => {
    test.each(Object.keys(kind.ways).filter((it) => it !== first))("entered as %s", (how) =>
      saveTwice(flow, how, "the button", true),
    );
    test("without any checks", () => saveTwice(flow, first, "the button", false));
  });

  test("the product only resets the form when it hears of the user: it hears of the same again", async () => {
    function View() {
      return (
        <form>
          <kind.View
            value={kind.none}
            onValue={(it) => {
              heard(it);
              formTag().reset();
            }}
          />
        </form>
      );
    }
    render(<View />);
    await isReady();
    for (const times of [1, 2, 3]) {
      await kind.ways[first]!();
      await settle();
      expect([kind.shown(), inForm()]).toEqual(["", ""]);
      expect(heard.mock.calls).toEqual(Array(times).fill([kind.full]));
    }
  });

  test("saved and reset, then filled by the product while the step is hidden: that is sent", async () => {
    function Steps({ mode, value }: { mode: "visible" | "hidden"; value?: unknown }) {
      const [own, setOwn] = useState(kind.none);
      return (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const form = inForm(new FormData(event.currentTarget));
            sent({ form, shown: kind.shown(), known: kind.sent(value ?? own) });
            event.currentTarget.reset();
            setOwn(kind.none);
          }}
        >
          <Activity mode={mode}>
            <kind.View value={value ?? own} onValue={setOwn} isChecked />
          </Activity>
          <button>Save</button>
        </form>
      );
    }
    render(<Steps mode="visible" />);
    await isReady();
    await kind.ways[first]!();
    await sends["the button"]();
    await settle();
    render(<Steps mode="hidden" />);
    await expect.element(box()).not.toBeVisible();
    render(<Steps mode="hidden" value={kind.full} />);
    await expect.poll(() => inForm()).toBe(kind.sent(kind.full));
    await sends["the button"]();
    await settle();
    const full = kind.sent(kind.full);
    const isLate = kind.isShownByUs;
    expect(sent.mock.calls.flat()).toEqual([
      { form: full, shown: full, known: full },
      { form: full, shown: isLate ? kind.sent(kind.none) : full, known: full },
    ]);
    render(<Steps mode="visible" value={kind.full} />);
    await isReady();
    expect([kind.shown(), inForm()]).toEqual([full, full]);
  });

  test("the form is reset while the step is hidden: the product hears of the same again", async () => {
    function Steps({ mode }: { mode: "visible" | "hidden" }) {
      const [value, setValue] = useState(kind.none);
      return (
        <form onReset={() => setValue(kind.none)}>
          <Activity mode={mode}>
            <kind.View value={value} onValue={(it) => [heard(it), setValue(it)]} />
          </Activity>
        </form>
      );
    }
    render(<Steps mode="visible" />);
    await isReady();
    await kind.ways[first]!();
    await settle();
    render(<Steps mode="hidden" />);
    await expect.element(box()).not.toBeVisible();
    formTag().reset();
    await settle();
    render(<Steps mode="visible" />);
    await isReady();
    await settle();
    expect([kind.shown(), inForm()]).toEqual(["", ""]);
    await kind.ways[first]!();
    await settle();
    const full = kind.sent(kind.full);
    expect([kind.shown(), inForm()]).toEqual([full, full]);
    expect(heard.mock.calls).toEqual([[kind.full], [kind.full]]);
  });
});

// Usually the product knows of everything the user does. It does not if a script of the page
// keeps the event from React. What shows is then sent once, and the value of the product returns.
// What is shown by us cannot get there: whoever shows it is also who tells the product.
const shownByBrowser = Object.keys(kinds).filter((it) => !kinds[it]!.isShownByUs);
describe.each(shownByBrowser)("%s, and the product does not hear of the user", (name) => {
  const kind = kinds[name]!;
  // Not at once: the field for amounts can then tell of it by itself, without React.
  const way = Object.keys(kind.ways).at(-1) as string;
  const none = kind.sent(kind.none);
  const full = kind.sent(kind.full);
  const read = vi.fn<(form: string) => void>();
  const checked = vi.fn();
  const crashed = vi.fn();
  /** What the product can do from outside, in the same function as everything else. */
  let product: {
    take(value: unknown): void;
    draw(): void;
    setMode(mode: "visible" | "hidden" | "gone"): void;
  };
  let isDeaf = true;
  beforeEach(() => {
    isDeaf = true;
    for (const it of [read, checked, crashed]) it.mockClear();
    window.addEventListener("error", crashed);
    return () => window.removeEventListener("error", crashed);
  });

  function Deaf({
    reader = "onSubmit",
    onValue = () => {},
    error,
  }: {
    reader?: Reader;
    onValue?(value: unknown): void;
    error?: string;
  }) {
    const [value, take] = useState(kind.none);
    const [mode, setMode] = useState<"visible" | "hidden" | "gone">("visible");
    const [, setCount] = useState(0);
    product = { take, setMode, draw: () => setCount((it) => it + 1) };
    const listen = (form: HTMLFormElement | null) => {
      if (!form) return;
      const stop = new AbortController();
      const { signal } = stop;
      for (const type of ["input", "change", "click"]) {
        const keep = (event: Event) => isDeaf && event.stopPropagation();
        form.addEventListener(type, keep, { signal });
      }
      const onSubmit = (event: SubmitEvent) => {
        event.stopPropagation();
        event.preventDefault();
        read(inForm(new FormData(form)));
      };
      const onFormData = ({ formData }: FormDataEvent) => {
        if (!isTest) read(formData.getAll("it").join());
      };
      if (reader === "a listener that stops the event") {
        form.addEventListener("submit", onSubmit, { signal });
      }
      if (reader === "the browser") form.addEventListener("formdata", onFormData, { signal });
      return () => stop.abort();
    };
    const props = {
      onSubmit: {
        onSubmit(event: React.FormEvent<HTMLFormElement>) {
          event.preventDefault();
          read(inForm(new FormData(event.currentTarget)));
        },
      },
      "an action": { action: (data: FormData) => read(inForm(data)) },
      "a listener that stops the event": {},
      "the browser": { action: "about:blank", target: "sink" },
    }[reader];
    return (
      <>
        <iframe name="sink" title="sink" hidden />
        <form ref={listen} {...props}>
          {mode !== "gone" && (
            <Activity mode={mode}>
              <kind.View
                value={value}
                onValue={(it) => [heard(it), onValue(it)]}
                validate={(it) => {
                  checked(kind.sent(it));
                  return kind.sent(it) === full ? error : undefined;
                }}
              />
            </Activity>
          )}
          <button>Save</button>
        </form>
      </>
    );
  }
  async function enter() {
    await isReady();
    await kind.ways[way]!();
    await expect.poll(kind.shown).toBe(full);
  }
  const send = () => formTag().requestSubmit();
  const sentSoFar = () => read.mock.calls.flat();

  describe.each(readers)("read by %s", (reader) => {
    test.each(sendsOf(name))("what shows is checked and sent, with %s", async (by) => {
      render(<Deaf reader={reader} />);
      for (const times of [1, 2]) {
        await enter();
        await sends[by]();
        await settle();
        expect(sentSoFar()).toEqual(Array(times).fill(full));
        expect(checked).toHaveBeenLastCalledWith(full);
        expect([kind.shown(), inForm()]).toEqual([none, none]);
      }
      expect(heard).not.toHaveBeenCalled();
    });
  });

  test.each(sendsOf(name))("with an error it is not sent, with %s", async (by) => {
    render(<Deaf error="Taken." />);
    await enter();
    await sends[by]();
    await settle();
    expect(checked).toHaveBeenCalledWith(full);
    expect(sentSoFar()).toEqual([]);
    expect([kind.shown(), inForm(), errorOf()]).toEqual([none, none, ""]);
    await sends[by]();
    await settle();
    expect(sentSoFar()).toEqual([none]);
  });

  // All of it in one function, so that nothing was let go before the end. A page that is busy
  // is like that: browsers prefer the next key of the user to a timer.
  describe("before it is let go", () => {
    test.each(["takes", "does not take"])(
      "the user goes on, and the product %s it",
      async (how) => {
        render(<Deaf onValue={(it) => how === "takes" && product.take(it)} />);
        await enter();
        send();
        isDeaf = false;
        if (name in { Checkbox, Switch, CheckboxGroup }) tag().click();
        else {
          selectAll();
          document.execCommand("insertText", false, "3");
        }
        const next = name in { Checkbox, Switch, CheckboxGroup } ? "" : "3";
        send();
        const last = how === "takes" ? next : none;
        expect(heard).toHaveBeenCalledTimes(1);
        expect(sentSoFar()).toEqual([full, last]);
        await settle();
        expect([kind.shown(), inForm()]).toEqual([last, last]);
      },
    );

    test("the user takes it back, and the product draws and sends", async () => {
      render(<Deaf />);
      await enter();
      send();
      if (name in { Checkbox, Switch, CheckboxGroup }) tag().click();
      else {
        selectAll();
        document.execCommand("delete");
      }
      expect(kind.shown()).toBe(none);
      product.draw();
      send();
      expect(sentSoFar()).toEqual([full, none]);
      await settle();
      expect([kind.shown(), inForm()]).toEqual([none, none]);
      expect(heard).not.toHaveBeenCalled();
    });

    test("the product takes it, and goes back to its old value", async () => {
      render(<Deaf />);
      await enter();
      send();
      flushSync(() => product.take(kind.full));
      expect(kind.shown()).toBe(full);
      flushSync(() => product.take(kind.none));
      expect(kind.shown()).toBe(none);
      send();
      expect(sentSoFar()).toEqual([full, none]);
      await settle();
      expect([kind.shown(), inForm()]).toEqual([none, none]);
    });

    test.each(["hidden", "gone"] as const)("the field is %s", async (mode) => {
      render(<Deaf />);
      await enter();
      send();
      flushSync(() => product.setMode(mode));
      await settle();
      expect(inForm()).toBe(mode === "gone" ? "" : none);
      product.setMode("visible");
      await expect.element(box()).toBeVisible();
      await settle();
      expect([kind.shown(), inForm()]).toEqual([none, none]);
      send();
      expect(sentSoFar()).toEqual([full, none]);
      expect(crashed).not.toHaveBeenCalled();
    });

    test("the form is reset, and sent again", async () => {
      render(<Deaf />);
      await enter();
      send();
      formTag().reset();
      const shown = kind.shown();
      send();
      expect(sentSoFar()).toEqual([full, shown]);
      await settle();
      expect([kind.shown(), inForm()]).toEqual([none, none]);
    });
  });
});

describe.each(Object.keys(kinds))("%s: the product resets the form and sends it", (name) => {
  const kind = kinds[name]!;
  const [first] = Object.keys(kind.ways) as [string];
  const none = kind.sent(kind.none);
  const full = kind.sent(kind.full);
  type Do = "reset" | "send" | "draw";

  function Page({ steps, onReset }: { steps: Do[]; onReset: string }) {
    const [count, setCount] = useState(0);
    const product = {
      reset: () => formTag().reset(),
      send: () => formTag().requestSubmit(),
      draw: () => setCount((it) => it + 1),
    };
    return (
      <form
        data-count={count}
        onReset={(event) => {
          if (onReset === "sends") product.send();
          if (onReset === "stops it") event.preventDefault();
        }}
        onSubmit={(event) => {
          event.preventDefault();
          sent({
            form: inForm(new FormData(event.currentTarget)),
            shown: kind.shown(),
            known: none,
          });
        }}
      >
        <kind.View
          value={kind.none}
          onValue={() => {
            for (const it of steps) product[it]();
          }}
          validate={() => undefined}
        />
      </form>
    );
  }

  // It never takes the value, so its own one shows in the end. Until the reset has happened,
  // the form still has what the user did, and the browser still shows it.
  test.each<[string, Do[], string, string]>([
    ["at once", ["reset", "send"], "lets it", none],
    ["after a change of its own", ["draw", "reset", "send"], "lets it", none],
    ["in `onReset`, when nothing is reset yet", ["reset"], "sends", full],
    ["after it has stopped the reset", ["reset", "send"], "stops it", full],
  ])("%s", async (_name, steps, onReset, value) => {
    render(<Page steps={steps} onReset={onReset} />);
    await isReady();
    for (const times of [1, 2]) {
      await kind.ways[first]!();
      await settle();
      expect(sent.mock.calls.flat()).toEqual(
        Array(times).fill({ form: value, shown: kind.isShownByUs ? none : value, known: none }),
      );
      expect([kind.shown(), inForm()]).toEqual([none, none]);
    }
  });
});
