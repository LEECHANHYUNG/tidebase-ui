import { Checkbox, CheckboxGroup, Field, Switch } from "@tidebase-ui/react";
import { type ComponentProps, useRef, useState } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { container, render, watchProblems } from "./render.tsx";

// A product that saves at once sends or reads the form right in the function that hears of
// the change. React has not drawn the new value by then.

type By = "the product" | "the tag";
interface FieldProps {
  by: By;
  /** Is it on at the start? */
  start: boolean;
  /** Runs with the new value. `take` puts it into the state of the product. */
  onChange(on: boolean, take: () => void): void;
  validate?: ((on: boolean) => string | undefined) | undefined;
  /** Runs before `onChange`, as the `onChange` of the tag. */
  onTag?: ((form: HTMLFormElement) => void) | undefined;
}

/** The three of them, each as one thing that is on or off. The form calls it "it". */
const kinds: [string, (props: FieldProps) => React.ReactNode][] = [
  ...([Checkbox, Switch] as const).map(
    (Control): [string, (props: FieldProps) => React.ReactNode] => [
      Control.name || "control",
      ({ by, start, onChange, validate, onTag }) => {
        const [on, setOn] = useState(start);
        return (
          <Field label="It">
            <Control
              name="it"
              {...(by === "the product" ? { checked: on } : { defaultChecked: start })}
              onCheckedChange={(next) => onChange(next, () => setOn(next))}
              validate={validate}
              onChange={(event) => onTag?.(event.currentTarget.form!)}
            />
          </Field>
        );
      },
    ],
  ),
  [
    "CheckboxGroup",
    ({ by, start, onChange, validate, onTag }) => {
      const [value, setValue] = useState<string[]>(start ? ["on"] : []);
      return (
        <Field label="All">
          <CheckboxGroup
            name="it"
            {...(by === "the product" ? { value } : { defaultValue: start ? ["on"] : [] })}
            onValueChange={(next) => onChange(next.includes("on"), () => setValue(next))}
            validate={validate && ((now) => validate(now.includes("on")))}
          >
            <Field label="It">
              <Checkbox value="on" onChange={(event) => onTag?.(event.currentTarget.form!)} />
            </Field>
          </CheckboxGroup>
        </Field>
      );
    },
  ],
];

const box = () => page.getByLabelText("It", { exact: true });
const settle = () => new Promise((done) => setTimeout(done, 100));
const errorOf = () => container.querySelector("[id$=-error]")?.textContent ?? "";
const isOn = (form: HTMLFormElement) => new FormData(form).get("it") === "on";

describe.each(kinds)("%s", (_name, Kind) => {
  describe.each<By>(["the product", "the tag"])("held by %s", (by) => {
    const sent = vi.fn<(on: boolean) => void>();
    beforeEach(() => {
      sent.mockClear();
    });

    interface FormProps extends Omit<ComponentProps<"form">, "onChange"> {
      start?: boolean;
      validate?: FieldProps["validate"];
      onChange(form: HTMLFormElement, take: () => void): void;
    }
    function Form({ start = false, validate, onChange, ...props }: FormProps) {
      const form = useRef<HTMLFormElement>(null);
      return (
        <form
          ref={form}
          onSubmit={(event) => {
            if (props.action) return;
            event.preventDefault();
            sent(isOn(event.currentTarget));
          }}
          {...props}
        >
          <Kind
            by={by}
            start={start}
            validate={validate}
            onChange={(_on, take) => onChange(form.current!, take)}
          />
        </form>
      );
    }

    const orders: [string, FormProps["onChange"]][] = [
      [
        "then sends",
        (form, take) => {
          take();
          form.requestSubmit();
        },
      ],
      [
        "after it has sent",
        (form, take) => {
          form.requestSubmit();
          take();
        },
      ],
    ];

    test.each(orders)(
      "a value that `validate` forbids is not sent: takes it %s",
      async (_n, go) => {
        render(<Form onChange={go} validate={(on) => (on ? "Not on." : undefined)} />);
        await box().click();
        await settle();
        expect(sent).not.toHaveBeenCalled();
        expect(errorOf()).toBe("Not on.");
        await expect.element(box()).toBeChecked();
      },
    );

    test.each(orders)("what was fixed is sent as it is now: takes it %s", async (_n, go) => {
      render(<Form start onChange={go} validate={(on) => (on ? "Not on." : undefined)} />);
      await expect.element(box()).toBeChecked();
      container.querySelector("form")!.requestSubmit();
      await expect.poll(errorOf).toBe("Not on.");
      await box().click();
      await settle();
      expect(sent.mock.calls).toEqual([[false]]);
      expect(errorOf()).toBe("");
      await expect.element(box()).not.toBeChecked();
    });

    test.each([false, true])("the form has the new value at once, from %s", async (start) => {
      const read = vi.fn();
      render(
        <Form
          start={start}
          onChange={(form, take) => {
            read(isOn(form));
            take();
            read(isOn(form));
          }}
        />,
      );
      await box().click();
      expect(read.mock.calls).toEqual([[!start], [!start]]);
      await settle();
      expect(isOn(container.querySelector("form")!)).toBe(!start);
    });

    test.each(orders)("without any checks the new value is sent: takes it %s", async (_n, go) => {
      render(<Form noValidate onChange={go} validate={() => "Never."} />);
      await box().click();
      await box().click();
      await settle();
      expect(sent.mock.calls).toEqual([[true], [false]]);
    });

    test.each(orders)("an action gets the new value: takes it %s", async (_name, go) => {
      const action = async (data: FormData) => sent(data.get("it") === "on");
      render(<Form action={action} onChange={go} />);
      await box().click();
      await expect.poll(() => sent.mock.calls).toEqual([[true]]);
      await settle();
      // React has reset the form. Nobody gave it another `defaultChecked`.
      const isKept = by === "the product";
      await expect.poll(() => isOn(container.querySelector("form")!)).toBe(isKept);
      await box().click();
      await expect.poll(() => sent.mock.calls).toEqual([[true], [!isKept]]);
    });

    test("nothing warns", async () => {
      const problems = watchProblems();
      render(<Form onChange={orders[0]![1]} validate={(on) => (on ? "Not on." : undefined)} />);
      await box().click();
      await settle();
      expect(problems).toEqual([]);
    });
  });

  test.each<By>(["the product", "the tag"])(
    "held by %s: sent in `onChange` already, the product still hears of the new value",
    async (by) => {
      const heard = vi.fn();
      const sent = vi.fn();
      render(
        <form
          onSubmit={(event) => {
            event.preventDefault();
            sent(isOn(event.currentTarget));
          }}
        >
          <Kind
            by={by}
            start
            validate={(on) => (on ? "Not on." : undefined)}
            onTag={(form) => form.requestSubmit()}
            onChange={(on, take) => {
              heard(on);
              take();
            }}
          />
        </form>,
      );
      await expect.element(box()).toBeChecked();
      container.querySelector("form")!.requestSubmit();
      await expect.poll(errorOf).toBe("Not on.");
      for (const on of [false, true]) {
        await box().click();
        await settle();
        expect(heard).toHaveBeenLastCalledWith(on);
        expect((box().element() as HTMLInputElement).checked).toBe(on);
      }
      expect(sent.mock.calls).toEqual([[false]]);
      expect(errorOf()).toBe("Not on.");
    },
  );

  test("a value that the product does not take is neither shown nor sent afterwards", async () => {
    const heard = vi.fn();
    render(
      <form>
        <Kind by="the product" start={false} onChange={heard} />
      </form>,
    );
    await box().click();
    await settle();
    expect(heard).toHaveBeenCalledTimes(1);
    await expect.element(box()).not.toBeChecked();
    expect(isOn(container.querySelector("form")!)).toBe(false);
  });
});
