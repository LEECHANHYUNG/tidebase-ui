import { Button, Field, Textarea, TextField } from "@tidebase-ui/react";
import {
  type ComponentProps,
  type ReactNode,
  useActionState,
  useEffect,
  useRef,
  useState,
} from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { expectAccessible } from "./axe.ts";
import { container, render, watchProblems } from "./render.tsx";

const box = (name = "Shop") => page.getByRole("textbox", { name, exact: true });
const tag = (name = "Shop") => box(name).element() as HTMLInputElement;
/** Safari does not give focus to a button that is clicked, so this uses the keyboard. */
async function pressWithEnter() {
  (page.getByRole("button", { name: "Save" }).element() as HTMLElement).focus();
  await userEvent.keyboard("{Enter}");
}
const press = (name = "Save") => page.getByRole("button", { name, exact: true }).click();
/** What the field says is wrong. */
const errorOf = (name = "Shop") => {
  const field = tag(name).closest("div")!;
  return field.querySelector("[id$=-error]")?.textContent ?? "";
};
/** For `expect.poll`, which hands over an argument of its own. */
const shopError = () => errorOf();
const said = () => document.querySelector("[data-tide-announcer]")?.textContent ?? "";
/**
 * What is below an error moves up when that goes away. Between pressing the mouse and letting
 * go, this takes a small button away from under it, and then there is no click. So a test that
 * fixes a value waits for this before it presses a button.
 */
const isFixed = (name = "Shop") => expect.poll(() => errorOf(name)).toBe("");
/** Longer than anything here waits before it does something. */
const settle = () => new Promise((done) => setTimeout(done, 150));

const onSubmit = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
beforeEach(() => {
  onSubmit.mockClear();
});
afterEach(() => {
  document.querySelector("[data-tide-announcer]")?.remove();
  // Closes the bubble of the browser. In Firefox it would outlive its field, and lie on top of
  // what the next tests click.
  (document.activeElement as HTMLElement | null)?.blur();
});

const Save = () => <Button type="submit">Save</Button>;
const form = (children: ReactNode, props: ComponentProps<"form"> = {}) => (
  <form onSubmit={onSubmit} {...props}>
    {children}
    <Save />
  </form>
);
const missing = { valueMissing: "Enter a shop." };
const notTaken = (value: string) => (value === "taken" ? "That one is taken." : undefined);

const both = [
  ["TextField", TextField],
  ["Textarea", Textarea],
] as unknown as [string, typeof TextField][];

describe.each(both)("%s", (_name, Control) => {
  test("sending shows the error of the browser in the field, and moves focus there", async () => {
    render(
      form(
        <Field label="Shop">
          <Control required />
        </Field>,
      ),
    );
    await expect.element(box()).toBeVisible();
    expect(errorOf()).toBe("");
    await press();
    expect(onSubmit).not.toHaveBeenCalled();
    await expect.element(box()).toHaveFocus();
    expect(errorOf()).toBe(tag().validationMessage);
    expect(errorOf()).not.toBe("");
    await expect.element(box()).toHaveAttribute("aria-invalid", "true");
    await expect.element(box()).toHaveAccessibleDescription(tag().validationMessage);
    await expectAccessible(container);
  });

  test("a wrong value shows nothing before the form is sent, and is checked on every change after", async () => {
    render(
      form(
        <Field label="Shop">
          <Control validate={notTaken} />
        </Field>,
      ),
    );
    await box().fill("taken");
    await userEvent.tab();
    await settle();
    expect(errorOf()).toBe("");
    await press();
    await expect.poll(shopError).toBe("That one is taken.");
    await box().fill("free");
    await expect.poll(shopError).toBe("");
    await box().fill("taken");
    await settle();
    // The error is gone, so the next one waits for the next time.
    expect(errorOf()).toBe("");
    await press();
    expect(onSubmit).not.toHaveBeenCalled();
    await box().fill("free");
    await isFixed();
    await press();
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  test("the product replaces the words of the browser", async () => {
    render(
      form(
        <Field label="Shop">
          <Control required errorMessages={missing} validate={notTaken} />
        </Field>,
      ),
    );
    await press();
    await expect.poll(shopError).toBe("Enter a shop.");
    // Another problem now, while the first one still shows.
    await box().fill("taken");
    await expect.poll(shopError).toBe("That one is taken.");
  });
});

describe("several fields", () => {
  const Plain = ({ name }: { name: string }) => <input aria-label={name} required />;
  const onFocus = vi.fn();
  const Ours = ({ name, ...props }: { name: string } & ComponentProps<typeof TextField>) => (
    <Field label={name}>
      <TextField required errorMessages={{ valueMissing: `Enter ${name}.` }} {...props} />
    </Field>
  );

  test("all errors show at once, those of the browser and of the product", async () => {
    render(
      form(
        <>
          <Ours name="One" required={false} defaultValue="taken" validate={notTaken} />
          <Ours name="Two" />
        </>,
      ),
    );
    await press();
    await expect.poll(() => errorOf("Two")).toBe("Enter Two.");
    expect(errorOf("One")).toBe("That one is taken.");
    // The browser itself found nothing wrong with the first one.
    await expect.element(box("One")).toHaveFocus();
  });

  test("focus goes to the first one on the page, not the first one that was drawn", async () => {
    const Late = () => {
      const [isThere, setThere] = useState(false);
      useEffect(() => setThere(true), []);
      return isThere && <Ours name="One" />;
    };
    render(
      form(
        <>
          <Late />
          <Ours name="Two" />
        </>,
      ),
    );
    await expect.element(box("One")).toBeVisible();
    await press();
    await expect.element(box("One")).toHaveFocus();
  });

  test("a plain <input> after ours waits its turn", async () => {
    render(
      form(
        <>
          <Ours name="One" />
          <Plain name="Two" />
        </>,
      ),
    );
    await press();
    await expect.element(box("One")).toHaveFocus();
    await userEvent.keyboard("a");
    await isFixed("One");
    await press();
    await expect.element(box("Two")).toHaveFocus();
    expect(onSubmit).not.toHaveBeenCalled();
    await userEvent.keyboard("a");
    await press();
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  test("a plain <input> before ours keeps the bubble and the focus", async () => {
    const stopped: boolean[] = [];
    const note = (event: Event) => stopped.push(event.defaultPrevented);
    render(
      <div
        ref={(it) => {
          it?.addEventListener("invalid", note, true);
          return () => it?.removeEventListener("invalid", note, true);
        }}
      >
        {form(
          <>
            <Plain name="One" />
            <Ours name="Two" onFocus={onFocus} />
          </>,
        )}
      </div>,
    );
    await press();
    await expect.element(box("One")).toHaveFocus();
    await expect.poll(() => errorOf("Two")).toBe("Enter Two.");
    expect(stopped).toEqual([false, true]);
    // Not even for a moment: screen readers would start to read it.
    expect(onFocus).not.toHaveBeenCalled();
  });

  test("a field outside of the form that names it with `form` belongs to it", async () => {
    render(
      <>
        <Ours name="Outside" form="far" />
        {form(<Ours name="Inside" />, { id: "far" })}
        <form>
          <Ours name="Other" />
        </form>
      </>,
    );
    await press();
    await expect.element(box("Outside")).toHaveFocus();
    expect(errorOf("Inside")).toBe("Enter Inside.");
    expect(errorOf("Other")).toBe("");
  });

  test("one that depends on another is checked again when that one changes", async () => {
    render(
      form(
        <>
          <Field label="Password">
            <TextField name="password" />
          </Field>
          <Field label="Again">
            <TextField
              validate={(value) => {
                const { password } = container.querySelector("form")!.elements as unknown as Record<
                  string,
                  HTMLInputElement
                >;
                return value === password!.value ? undefined : "Not the same.";
              }}
            />
          </Field>
        </>,
      ),
    );
    await box("Password").fill("abc");
    await box("Again").fill("abd");
    await press();
    await expect.poll(() => errorOf("Again")).toBe("Not the same.");
    await box("Password").fill("abd");
    await expect.poll(() => errorOf("Again")).toBe("");
    await box("Password").fill("abe");
    await press();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test("the same, when the other value comes from the state of the product", async () => {
    function Passwords() {
      const [password, setPassword] = useState("abc");
      return form(
        <>
          <Field label="Password">
            <TextField value={password} onValueChange={setPassword} />
          </Field>
          <Field label="Again">
            <TextField
              defaultValue="abd"
              validate={(value) => (value === password ? undefined : "Not the same.")}
            />
          </Field>
        </>,
      );
    }
    render(<Passwords />);
    await press();
    await expect.poll(() => errorOf("Again")).toBe("Not the same.");
    await box("Password").fill("abd");
    await expect.poll(() => errorOf("Again")).toBe("");
    await press();
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});

describe("nothing old keeps a form from being sent", () => {
  const Shop = (props: ComponentProps<typeof TextField>) =>
    form(
      <Field label="Shop">
        <TextField validate={notTaken} errorMessages={missing} {...props} />
      </Field>,
    );
  const isSent = async () => {
    onSubmit.mockClear();
    await press();
    return onSubmit.mock.calls.length === 1;
  };

  test("the value was changed by code, without an event", async () => {
    render(<Shop defaultValue="taken" />);
    expect(await isSent()).toBe(false);
    tag().value = "free";
    expect(await isSent()).toBe(true);
    tag().value = "taken";
    expect(await isSent()).toBe(false);
  });

  test("the value was changed through the state of the product", async () => {
    render(<Shop value="taken" onValueChange={() => {}} />);
    expect(await isSent()).toBe(false);
    await expect.poll(shopError).toBe("That one is taken.");
    render(<Shop value="free" onValueChange={() => {}} />);
    await expect.poll(shopError).toBe("");
    expect(await isSent()).toBe(true);
  });

  test("the function is another one, or gone", async () => {
    render(<Shop defaultValue="taken" />);
    expect(await isSent()).toBe(false);
    render(<Shop defaultValue="taken" validate={() => "Something else."} />);
    await expect.poll(shopError).toBe("Something else.");
    render(<Shop defaultValue="taken" validate={undefined} />);
    await expect.poll(shopError).toBe("");
    expect(await isSent()).toBe(true);
  });

  test("it is not required any more", async () => {
    render(<Shop required />);
    expect(await isSent()).toBe(false);
    await expect.poll(shopError).toBe("Enter a shop.");
    render(<Shop />);
    await expect.poll(shopError).toBe("");
    expect(await isSent()).toBe(true);
  });

  test.each([{ disabled: true }, { readOnly: true }])(
    "nobody can change it any more: %o",
    async (state) => {
      render(<Shop required />);
      expect(await isSent()).toBe(false);
      render(<Shop required {...state} />);
      await expect.poll(shopError).toBe("");
      expect(await isSent()).toBe(true);
      render(<Shop defaultValue="taken" key="new" {...state} />);
      await expect.element(box()).toHaveValue("taken");
      expect(await isSent()).toBe(true);
    },
  );

  test("a disabled fieldset is around it", async () => {
    render(
      form(
        <fieldset disabled>
          <Field label="Shop">
            <TextField defaultValue="taken" validate={notTaken} />
          </Field>
        </fieldset>,
      ),
    );
    await expect.element(box()).toBeDisabled();
    expect(await isSent()).toBe(true);
  });

  test("the field with the error is gone", async () => {
    render(<Shop required />);
    expect(await isSent()).toBe(false);
    render(form(null));
    await expect.element(box()).not.toBeInTheDocument();
    expect(await isSent()).toBe(true);
  });

  test("a control with an error makes room for one without", async () => {
    const field = (key: string, required: boolean) =>
      form(
        <Field label="Shop">
          <TextField key={key} required={required} />
        </Field>,
      );
    render(field("a", true));
    expect(await isSent()).toBe(false);
    render(field("b", false));
    await expect.poll(shopError).toBe("");
  });

  test("the form checks nothing: `noValidate`, or `formNoValidate` on the button", async () => {
    const field = (
      <Field label="Shop">
        <TextField defaultValue="taken" required validate={notTaken} />
      </Field>
    );
    render(form(field, { noValidate: true }));
    expect(await isSent()).toBe(true);
    render(
      <form onSubmit={onSubmit}>
        {field}
        <button formNoValidate>Save</button>
      </form>,
    );
    expect(await isSent()).toBe(true);
    expect(errorOf()).toBe("");
  });

  test("what the product sets with `setCustomValidity` shows too, for as long as it says so", async () => {
    render(<Shop />);
    await expect.element(box()).toBeVisible();
    tag().setCustomValidity("Mine.");
    expect(await isSent()).toBe(false);
    expect(errorOf()).toBe("Mine.");
    tag().setCustomValidity("");
    expect(await isSent()).toBe(true);
  });
});

describe.each(both)(
  "%s: the product sends the form before it takes the new value",
  (_n, Control) => {
    function Shop() {
      const [shop, setShop] = useState("taken");
      return (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit(event);
            sent(new FormData(event.currentTarget).get("shop"));
          }}
        >
          <Field label="Shop">
            <Control
              name="shop"
              value={shop}
              validate={notTaken}
              onChange={(event) => event.currentTarget.form!.requestSubmit()}
              onValueChange={setShop}
            />
          </Field>
        </form>
      );
    }
    const sent = vi.fn();
    beforeEach(() => {
      sent.mockClear();
    });

    test("what was fixed is sent as it is now", async () => {
      render(<Shop />);
      await expect.element(box()).toHaveValue("taken");
      container.querySelector("form")!.requestSubmit();
      await expect.poll(shopError).toBe("That one is taken.");
      await box().fill("free");
      await settle();
      expect(sent.mock.calls).toEqual([["free"]]);
      expect(errorOf()).toBe("");
    });

    test("what is wrong is not sent, and the error stays", async () => {
      render(<Shop />);
      await box().fill("free");
      await expect.poll(() => sent.mock.calls).toEqual([["free"]]);
      await box().fill("taken");
      await settle();
      expect(sent).toHaveBeenCalledTimes(1);
      expect(errorOf()).toBe("That one is taken.");
      await expect.element(box()).toHaveValue("taken");
    });
  },
);

test("while there is an error, no handler and no action of the product runs", async () => {
  const action = vi.fn();
  const capture = vi.fn();
  render(
    <form action={action} onSubmitCapture={capture}>
      <Field label="Shop">
        <TextField name="shop" defaultValue="taken" validate={notTaken} />
      </Field>
      <Save />
    </form>,
  );
  await press();
  await userEvent.keyboard("{Enter}");
  await settle();
  expect(action).not.toHaveBeenCalled();
  expect(capture).not.toHaveBeenCalled();
  await box().fill("free");
  await isFixed();
  // This failed once, in Firefox on CI, and nothing told whether the click or the sending got
  // lost. If it does again, the message says how far it came.
  const seen: string[] = [];
  const note = ({ type, target }: Event) => {
    seen.push((target as Element).closest("button, form") ? type : `${type} elsewhere`);
  };
  const steps = ["mousedown", "mouseup", "click", "submit"];
  for (const it of steps) window.addEventListener(it, note, true);
  try {
    await press();
    await expect
      .poll(() => ({ seen, sent: action.mock.calls.length }))
      .toEqual({ seen: steps, sent: 1 });
  } finally {
    for (const it of steps) window.removeEventListener(it, note, true);
  }
  expect(capture).toHaveBeenCalledTimes(1);
});

test("what was fixed is sent at once, while the error is still there", async () => {
  const action = vi.fn((data: FormData) => data.get("shop"));
  render(
    <form action={(data) => void action(data)}>
      <Field label="Shop">
        <TextField name="shop" defaultValue="taken" validate={notTaken} />
      </Field>
    </form>,
  );
  await expect.element(box()).toBeVisible();
  const tagOfForm = container.querySelector("form")!;
  tagOfForm.requestSubmit();
  await expect.poll(shopError).toBe("That one is taken.");
  let before = "";
  const send = () => {
    before = errorOf();
    tagOfForm.requestSubmit();
  };
  tagOfForm.addEventListener("input", send, { once: true });
  await box().fill("free");
  await isFixed();
  expect(before).toBe("That one is taken.");
  expect(action.mock.results.map(({ value }) => value)).toEqual(["free"]);
});

test("Enter in the field and `requestSubmit()` are checked like the button", async () => {
  render(
    form(
      <Field label="Shop">
        <TextField required errorMessages={missing} />
      </Field>,
    ),
  );
  await box().click();
  await userEvent.keyboard("{Enter}");
  await expect.poll(shopError).toBe("Enter a shop.");
  await box().fill("a");
  await expect.poll(shopError).toBe("");
  await box().fill("");
  container.querySelector("form")!.requestSubmit();
  await expect.poll(shopError).toBe("Enter a shop.");
  expect(onSubmit).not.toHaveBeenCalled();
});

test("`reportValidity()` on one field shows its error, and only that one", async () => {
  render(
    form(
      ["One", "Two"].map((name) => (
        <Field key={name} label={name}>
          <TextField required errorMessages={missing} />
        </Field>
      )),
    ),
  );
  await expect.element(box("Two")).toBeVisible();
  expect(tag("Two").reportValidity()).toBe(false);
  await expect.poll(() => errorOf("Two")).toBe("Enter a shop.");
  expect(errorOf("One")).toBe("");
  await expect.element(box("Two")).toHaveFocus();
});

test("without a field, the browser shows its own bubble", async () => {
  const stopped: boolean[] = [];
  render(form(<TextField aria-label="Shop" required />));
  await expect.element(box()).toBeVisible();
  tag().addEventListener("invalid", (event) => stopped.push(event.defaultPrevented));
  await press();
  await expect.element(box()).toHaveFocus();
  expect(stopped).toEqual([false]);
});

test("without a field, `validate` still stops the form, and warns that nothing says why", async () => {
  const problems = watchProblems();
  render(form(<TextField aria-label="Shop" defaultValue="taken" validate={notTaken} />));
  await expect.poll(() => String(problems)).toContain("need a <Field> around it");
  await press();
  expect(onSubmit).not.toHaveBeenCalled();
  await expect.element(box()).toHaveFocus();
  await expect.element(box()).toHaveAttribute("aria-invalid", "true");
});

describe("a reset", () => {
  const fields = (
    <>
      <Field label="Shop">
        <TextField name="shop" defaultValue="taken" validate={notTaken} />
      </Field>
      <Field label="Memo">
        <Textarea name="memo" required errorMessages={missing} />
      </Field>
    </>
  );
  const resets = [
    ["a button", () => page.getByRole("button", { name: "Reset" }).click()],
    ["`form.reset()`", async () => container.querySelector("form")!.reset()],
  ] as const;

  test.each(resets)(
    "%s takes values and errors back, and the next one shows",
    async (_n, reset) => {
      render(
        form(
          <>
            {fields}
            <button type="reset">Reset</button>
          </>,
        ),
      );
      await box().fill("free");
      await press();
      await expect.poll(() => errorOf("Memo")).toBe("Enter a shop.");
      await box("Memo").fill("a");
      await reset();
      await expect.element(box()).toHaveValue("taken");
      await expect.element(box("Memo")).toHaveValue("");
      await settle();
      expect([errorOf(), errorOf("Memo")]).toEqual(["", ""]);
      await press();
      await expect.poll(shopError).toBe("That one is taken.");
      expect(errorOf("Memo")).toBe("Enter a shop.");
      await reset();
      await expect.poll(() => errorOf() + errorOf("Memo")).toBe("");
    },
  );

  test("one that the product stops changes nothing", async () => {
    render(form(fields, { onReset: (event) => event.preventDefault() }));
    await press();
    await expect.poll(shopError).toBe("That one is taken.");
    container.querySelector("form")!.reset();
    await settle();
    expect(errorOf()).toBe("That one is taken.");
  });

  test.each(["showed before", "is new"])(
    "sent right after it, the value that is back is checked: its error %s, and stays",
    async (which) => {
      const sent = vi.fn();
      const validate = (value: string) => (value === "free" ? undefined : "Taken.");
      render(
        form(
          <Field label="Shop">
            <TextField name="shop" defaultValue="taken" validate={validate} />
          </Field>,
          { onSubmit: sent },
        ),
      );
      await box().fill(which === "is new" ? "free" : "other");
      if (which !== "is new") {
        await press();
        await expect.poll(shopError).toBe("Taken.");
      }
      const tag = container.querySelector("form")!;
      tag.reset();
      tag.requestSubmit();
      await settle();
      await expect.element(box()).toHaveValue("taken");
      expect(errorOf()).toBe("Taken.");
      expect(sent).not.toHaveBeenCalled();
      // Another reset takes that one back too.
      tag.reset();
      await expect.poll(shopError).toBe("");
    },
  );

  test.each(["one", "two"])(
    "forms are reset together, and form %s is sent right after: its error stays, the other goes",
    async (which) => {
      const sent = vi.fn();
      const ids = ["one", "two"];
      render(
        ids.map((id) => (
          <form key={id} id={id} onSubmit={(event) => [event.preventDefault(), sent(id)]}>
            <Field label={id}>
              <TextField validate={() => "Taken."} />
            </Field>
          </form>
        )),
      );
      const tag = (id: string) => container.querySelector<HTMLFormElement>(`#${id}`)!;
      const errors = () => ids.map((id) => tag(id).querySelector("[id$=-error]")?.textContent);
      await expect.element(page.getByRole("textbox", { name: "two" })).toBeVisible();
      await settle();
      for (const id of ids) tag(id).requestSubmit();
      await expect.poll(errors).toEqual(["Taken.", "Taken."]);
      for (const id of ids) tag(id).reset();
      tag(which).requestSubmit();
      await settle();
      expect(errors()).toEqual(ids.map((id) => (id === which ? "Taken." : undefined)));
      expect(sent).not.toHaveBeenCalled();
    },
  );

  test("sent while the values are not back yet, an error about the old value goes away", async () => {
    render(
      form(
        <Field label="Shop">
          <TextField name="shop" defaultValue="free" validate={notTaken} />
        </Field>,
        { onReset: (event) => event.currentTarget.requestSubmit() },
      ),
    );
    await box().fill("taken");
    container.querySelector("form")!.reset();
    await settle();
    await expect.element(box()).toHaveValue("free");
    expect(errorOf()).toBe("");
  });

  test("a value that the product holds stays, and so does what is sent", async () => {
    const sent = vi.fn();
    function Held() {
      const [shop, setShop] = useState("");
      return (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            sent(shop, new FormData(event.currentTarget).get("shop"));
          }}
        >
          <Field label="Shop">
            <TextField name="shop" value={shop} onValueChange={setShop} validate={notTaken} />
          </Field>
          <Save />
        </form>
      );
    }
    render(<Held />);
    await box().fill("taken");
    await press();
    await expect.poll(shopError).toBe("That one is taken.");
    container.querySelector("form")!.reset();
    await expect.poll(shopError).toBe("");
    await expect.element(box()).toHaveValue("taken");
    await box().fill("free");
    await press();
    expect(sent.mock.calls).toEqual([["free", "free"]]);
  });

  test("the button also takes back what the server said", async () => {
    render(
      form(
        <>
          <Field label="Shop" error="No such shop.">
            <TextField />
          </Field>
          <button type="reset">Reset</button>
        </>,
      ),
    );
    await expect.poll(shopError).toBe("No such shop.");
    await press("Reset");
    await expect.poll(shopError).toBe("");
  });
});

describe("an error of the server", () => {
  let observer: MutationObserver | undefined;
  afterEach(() => observer?.disconnect());
  /** Every different error the field has shown, in order. */
  function watchErrors() {
    const seen = [errorOf()];
    observer = new MutationObserver(() => {
      if (errorOf() !== seen.at(-1)) seen.push(errorOf());
    });
    observer.observe(container, { subtree: true, childList: true, characterData: true });
    return seen;
  }

  interface Answer {
    shop: string;
    error?: string | undefined;
  }
  /** A form as in the article: the action gives back what was typed, next to the error. */
  function ActionForm({ answers, focus }: { answers: (string | undefined)[]; focus?: boolean }) {
    const [state, save, pending] = useActionState<Answer, FormData>(
      async (_before, data) => {
        await new Promise((done) => setTimeout(done, 60));
        return { shop: String(data.get("shop")), error: answers.shift() };
      },
      { shop: "" },
    );
    const ref = useRef<HTMLInputElement>(null);
    useEffect(() => {
      if (focus && state.error) ref.current?.focus();
    }, [state, focus]);
    return (
      <form action={save}>
        <Field label="Shop" error={state.error}>
          <TextField ref={ref} name="shop" defaultValue={state.shop} />
        </Field>
        <Button type="submit" pending={pending}>
          Save
        </Button>
      </form>
    );
  }

  test("an action resets the form, and the error and the value are still there", async () => {
    const onReset = vi.fn();
    render(<ActionForm answers={["No such shop."]} />);
    await box().fill("Corner");
    container.querySelector("form")!.addEventListener("reset", onReset);
    await press();
    await expect.poll(shopError).toBe("No such shop.");
    await settle();
    // React does this by itself. If it stopped, this test would no longer show anything.
    expect(onReset).toHaveBeenCalledTimes(1);
    expect(errorOf()).toBe("No such shop.");
    await expect.element(box()).toHaveValue("Corner");
  });

  test("it goes away with a change, and comes back when the next answer is the same", async () => {
    render(<ActionForm answers={["No such shop.", "No such shop.", undefined]} />);
    await box().fill("Corner");
    await press();
    await expect.poll(shopError).toBe("No such shop.");
    await box().fill("Corner 2");
    await expect.poll(shopError).toBe("");
    const seen = watchErrors();
    await press();
    await expect.poll(shopError).toBe("No such shop.");
    expect(seen).toEqual(["", "No such shop."]);
    await box().fill("Corner 3");
    await isFixed();
    await press();
    await settle();
    expect(errorOf()).toBe("");
    await expect.element(box()).toHaveValue("Corner 3");
  });

  test("while the next answer is on its way, the old one does not show again", async () => {
    render(<ActionForm answers={["Old.", "New."]} />);
    await box().fill("Corner");
    await press();
    await expect.poll(shopError).toBe("Old.");
    await box().fill("Corner 2");
    await expect.poll(shopError).toBe("");
    const seen = watchErrors();
    await press();
    await expect.poll(shopError).toBe("New.");
    expect(seen).toEqual(["", "New."]);
  });

  test("a field outside of the form keeps every answer too, also the same one again", async () => {
    function Outside() {
      const [state, save] = useActionState<{ error?: string; count: number }, FormData>(
        async ({ count }) => ({ error: "No such shop.", count: count + 1 }),
        { count: 0 },
      );
      return (
        <>
          <Field label="Shop" error={state.error}>
            <TextField name="shop" form="far" />
          </Field>
          <form id="far" action={save}>
            <Save />
          </form>
          <output>{state.count}</output>
        </>
      );
    }
    render(<Outside />);
    for (const count of ["1", "2"]) {
      await box().fill("Corner");
      await expect.poll(shopError).toBe("");
      await press();
      await expect.element(page.getByRole("status")).toHaveTextContent(count);
      await settle();
      expect(errorOf()).toBe("No such shop.");
    }
  });

  test("it does not keep the form from being sent, changed or not", async () => {
    render(
      form(
        <Field label="Shop" error="No such shop.">
          <TextField required defaultValue="Corner" />
        </Field>,
      ),
    );
    await press();
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  test("with `onSubmit`, clearing it first is enough to see the same one again", async () => {
    function Manual() {
      const [error, setError] = useState<string>();
      return (
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            setError(undefined);
            await new Promise((done) => setTimeout(done, 60));
            setError("No such shop.");
          }}
        >
          <Field label="Shop" error={error}>
            <TextField />
          </Field>
          <Save />
        </form>
      );
    }
    render(<Manual />);
    await box().fill("Corner");
    await press();
    await expect.poll(shopError).toBe("No such shop.");
    await box().fill("Corner 2");
    await expect.poll(shopError).toBe("");
    const seen = watchErrors();
    await press();
    await expect.poll(shopError).toBe("No such shop.");
    expect(seen).toEqual(["", "No such shop."]);
  });

  test("with `onSubmit` and without clearing it, the old one shows early instead of not at all", async () => {
    render(
      form(
        <Field label="Shop" error="No such shop.">
          <TextField />
        </Field>,
      ),
    );
    await box().fill("Corner");
    await expect.poll(shopError).toBe("");
    await press();
    await expect.poll(shopError).toBe("No such shop.");
  });

  test("what the browser finds comes first, because it is about the value of now", async () => {
    render(
      form(
        <Field label="Shop" error="No such shop.">
          <TextField required errorMessages={missing} />
        </Field>,
      ),
    );
    await press();
    await expect.poll(shopError).toBe("Enter a shop.");
  });

  describe("screen readers", () => {
    test("hear it with the name of the field, and focus stays", async () => {
      render(<ActionForm answers={["No such shop.", "No such shop."]} />);
      await expect.element(box()).toBeVisible();
      await pressWithEnter();
      await expect.poll(said).toContain("Shop: No such shop.");
      await expect.element(page.getByRole("button")).toHaveFocus();
      expect(said().match(/No such shop/g)).toHaveLength(1);

      // The same answer again, without a change in between.
      const region = document.querySelector("[data-tide-announcer]")!;
      const added: string[] = [];
      new MutationObserver((records) => {
        for (const { addedNodes } of records)
          for (const it of addedNodes) added.push(it.textContent!);
      }).observe(region, { childList: true });
      await press();
      await expect.poll(() => added).toContain("Shop: No such shop.");
      expect(added.filter((it) => it.includes("shop"))).toHaveLength(1);
    });

    test("do not hear it twice when the product moves focus to the field", async () => {
      render(<ActionForm answers={["No such shop."]} focus />);
      await press();
      await expect.poll(shopError).toBe("No such shop.");
      await expect.element(box()).toHaveFocus();
      await expect.element(box()).toHaveAccessibleDescription("No such shop.");
      await settle();
      expect(said()).not.toContain("No such shop.");
    });

    test("do not hear an error of the browser on top of the focus that moves there", async () => {
      render(
        form(
          <Field label="Shop">
            <TextField required errorMessages={missing} />
          </Field>,
        ),
      );
      await press();
      await expect.poll(shopError).toBe("Enter a shop.");
      await settle();
      expect(said()).toBe("");
    });
  });
});

describe("sending with the cursor in the field, where focus has no way to go", () => {
  let observer: MutationObserver | undefined;
  afterEach(() => observer?.disconnect());
  /** All that can make a screen reader speak: focus that arrives, and text in the live region. */
  function listen() {
    const heard: string[] = [];
    const onFocus = ({ target }: FocusEvent) => {
      const label = (target as HTMLInputElement).labels?.[0]?.querySelector("span");
      heard.push(`focus: ${label?.textContent ?? "a button"}`);
    };
    observer = new MutationObserver((records) => {
      for (const { target, addedNodes } of records) {
        if (!(target as Element).matches("[data-tide-announcer]")) continue;
        for (const it of addedNodes) heard.push(it.textContent!);
      }
    });
    observer.observe(document.body, { subtree: true, childList: true });
    container.addEventListener("focusin", onFocus);
    return heard;
  }
  const texts = () =>
    [...(document.querySelector("[data-tide-announcer]")?.children ?? [])].map(
      (it) => it.textContent,
    );
  const Shop = (props: ComponentProps<typeof TextField>) =>
    form(
      <Field label="Shop">
        <TextField required errorMessages={missing} validate={notTaken} {...props} />
      </Field>,
    );
  const enter = () => userEvent.keyboard("{Enter}");

  test.each([
    ["the browser", "", "Enter a shop."],
    ["`validate`", "taken", "That one is taken."],
  ])("what %s finds is said once, and again with the next Enter", async (_name, value, error) => {
    render(<Shop defaultValue={value} />);
    await box().click();
    const heard = listen();
    await enter();
    await expect.poll(() => heard).toEqual([error]);
    await settle();
    expect(heard).toEqual([error]);
    await enter();
    await expect.poll(() => heard).toEqual([error, error]);
    await settle();
    // The first one made room for the second.
    expect(texts()).toEqual([error]);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test("`reportValidity()` says it as well", async () => {
    render(<Shop />);
    await box().click();
    const heard = listen();
    expect(tag().reportValidity()).toBe(false);
    await settle();
    expect(heard).toEqual(["Enter a shop."]);
  });

  test("two presses in a row are heard as one", async () => {
    render(<Shop />);
    await box().click();
    const heard = listen();
    const { form } = tag();
    form!.requestSubmit();
    form!.requestSubmit();
    await settle();
    expect(heard).toEqual(["Enter a shop."]);
  });

  test("when focus moves there it is read there, and not said on top", async () => {
    render(
      form(
        <>
          <Field label="Shop">
            <TextField required errorMessages={missing} />
          </Field>
          <Field label="Memo">
            <TextField required errorMessages={missing} />
          </Field>
        </>,
      ),
    );
    await box("Memo").click();
    const heard = listen();
    await enter();
    await settle();
    // From another field, which has an error of its own.
    expect(heard).toEqual(["focus: Shop"]);
    await pressWithEnter();
    await settle();
    expect(heard).toEqual(["focus: Shop", "focus: a button", "focus: Shop"]);
    expect(said()).toBe("");
  });

  test("a plain <input> before ours has the focus, so nothing is said about ours", async () => {
    render(
      form(
        <>
          <input aria-label="Plain" required />
          <Field label="Shop">
            <TextField required errorMessages={missing} />
          </Field>
        </>,
      ),
    );
    await box().click();
    await enter();
    await expect.element(box("Plain")).toHaveFocus();
    await settle();
    expect(said()).toBe("");
  });

  test("it is taken back with the error, and other words while typing are not said", async () => {
    render(<Shop />);
    await box().click();
    const heard = listen();
    await enter();
    await expect.poll(texts).toEqual(["Enter a shop."]);
    await box().fill("taken");
    await expect.poll(shopError).toBe("That one is taken.");
    // What is there now is no longer true. The new words wait for the next Enter.
    expect(texts()).toEqual([]);
    await settle();
    expect(heard).toEqual(["Enter a shop."]);
    await enter();
    await expect.poll(texts).toEqual(["That one is taken."]);
    await box().fill("free");
    await expect.poll(shopError).toBe("");
    expect(texts()).toEqual([]);
  });

  test.each([
    ["the field is gone", () => render(form(null))],
    ["the control is gone", () => render(form(<Field label="Shop">{null}</Field>))],
    ["the form is reset", () => container.querySelector("form")!.reset()],
  ])("it is taken back when %s, before and after it was said", async (_name, end) => {
    for (const wait of [false, true]) {
      render(<Shop key={String(wait)} />);
      await box().click();
      const heard = listen();
      await enter();
      if (wait) await expect.poll(texts).toEqual(["Enter a shop."]);
      end();
      await settle();
      expect(texts()).toEqual([]);
      if (!wait) expect(heard).toEqual([]);
      observer!.disconnect();
    }
  });

  test("it takes the place of what the server said, and the other way around", async () => {
    let answer = (_error: string) => {};
    function WithServer() {
      const [error, setError] = useState<string>();
      answer = setError;
      return (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setError(undefined);
          }}
        >
          <Field label="Shop" error={error}>
            <TextField validate={notTaken} />
          </Field>
          <Save />
        </form>
      );
    }
    render(<WithServer />);
    await box().fill("taken");
    const heard = listen();
    // The answer arrives, and Enter follows before anyone has heard of it.
    answer("No such shop.");
    await expect.poll(shopError).toBe("No such shop.");
    tag().form!.requestSubmit();
    await settle();
    expect(shopError()).toBe("That one is taken.");
    expect(heard).toEqual(["That one is taken."]);
    expect(texts()).toEqual(["That one is taken."]);

    await box().fill("free");
    await enter();
    answer("No such shop, again.");
    await expect.poll(() => heard).toHaveLength(2);
    await settle();
    expect(heard).toEqual(["That one is taken.", "Shop: No such shop, again."]);
    expect(texts()).toEqual(["Shop: No such shop, again."]);
  });

  test("in a modal dialog it is said inside, because everything else is silent", async () => {
    render(
      <dialog ref={(it) => it?.showModal()} aria-label="Add">
        <Shop />
      </dialog>,
    );
    await box().click();
    await enter();
    await expect
      .poll(() => container.querySelector("dialog > [data-tide-announcer]")?.textContent)
      .toBe("Enter a shop.");
  });
});

describe("a `validate` that throws", () => {
  const thrown: unknown[] = [];
  const note = (event: ErrorEvent) => {
    // Vitest would count it as an error of the test.
    event.preventDefault();
    event.stopImmediatePropagation();
    thrown.push(event.error);
  };
  beforeEach(() => {
    thrown.length = 0;
    window.addEventListener("error", note, true);
  });
  afterEach(() => window.removeEventListener("error", note, true));

  const bug = new Error("A bug of the product.");
  const validate = (value: string) => {
    if (value === "bug") throw bug;
    return notTaken(value);
  };

  test("keeps the form from being sent, and the browser hears of it", async () => {
    render(
      form(
        <Field label="Shop">
          <TextField defaultValue="bug" validate={validate} />
        </Field>,
      ),
    );
    await press();
    await settle();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(thrown).toEqual([bug]);
    await box().fill("free");
    await press();
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  test.each(["the product", "the field"])(
    "while an error shows, leaves the page and that error, with the value held by %s",
    async (holder) => {
      function Shop() {
        const [shop, setShop] = useState("taken");
        const value =
          holder === "the product"
            ? { value: shop, onValueChange: setShop }
            : { defaultValue: "taken" };
        return form(
          <Field label="Shop">
            <TextField validate={validate} {...value} />
          </Field>,
        );
      }
      render(<Shop />);
      await press();
      await expect.poll(shopError).toBe("That one is taken.");
      await box().fill("bug");
      await settle();
      expect(new Set(thrown)).toEqual(new Set([bug]));
      await expect.element(box()).toHaveValue("bug");
      expect(errorOf()).toBe("That one is taken.");
      await press();
      expect(onSubmit).not.toHaveBeenCalled();
      await box().fill("free");
      await expect.poll(shopError).toBe("");
      await press();
      expect(onSubmit).toHaveBeenCalledTimes(1);
    },
  );

  test("does not keep the other fields from being checked again", async () => {
    let isBroken = false;
    render(
      form(
        <>
          <Field label="Shop">
            <TextField
              defaultValue="taken"
              validate={(value) => validate(isBroken ? "bug" : value)}
            />
          </Field>
          <Field label="Memo">
            <TextField defaultValue="taken" validate={notTaken} />
          </Field>
        </>,
      ),
    );
    await press();
    await expect.poll(() => errorOf("Memo")).toBe("That one is taken.");
    isBroken = true;
    await box("Memo").fill("free");
    await expect.poll(() => errorOf("Memo")).toBe("");
    expect(errorOf()).toBe("That one is taken.");
    expect(thrown).toContain(bug);
  });
});

test("the error is on the page before focus gets there", async () => {
  const atFocus: (string | null)[] = [];
  render(
    form(
      <Field label="Shop">
        <TextField
          required
          errorMessages={missing}
          onFocus={(event) => {
            const id = event.target.getAttribute("aria-describedby");
            atFocus.push(id && document.getElementById(id)!.textContent);
          }}
        />
      </Field>,
    ),
  );
  await press();
  await expect.poll(() => atFocus).toEqual(["Enter a shop."]);
});

test("the first error comes into view together with its label", async () => {
  render(
    <div style={{ height: 300, overflow: "auto" }}>
      {form(
        <>
          <Field label="Shop" description="As on the receipt.">
            <TextField required errorMessages={missing} />
          </Field>
          <div style={{ height: 900 }} />
        </>,
      )}
    </div>,
  );
  await expect.element(box()).toBeVisible();
  const area = container.firstElementChild!;
  area.scrollTop = 9999;
  await press();
  await expect.element(box()).toHaveFocus();
  await expect
    .poll(() => {
      const label = page.getByText("Shop", { exact: true }).element().getBoundingClientRect();
      const view = area.getBoundingClientRect();
      return label.top >= view.top && tag().getBoundingClientRect().bottom <= view.bottom;
    })
    .toBe(true);
});

test("nothing keeps listening once the last field is gone", async () => {
  const types = ["submit", "invalid", "input", "reset"];
  const added = vi.spyOn(window, "addEventListener");
  const removed = vi.spyOn(window, "removeEventListener");
  const count = (spy: { mock: { calls: unknown[][] } }) =>
    new Set(spy.mock.calls.map(([type]) => type as string).filter((it) => types.includes(it))).size;
  render(<TextField aria-label="Shop" />);
  await expect.element(box()).toBeVisible();
  await expect.poll(() => count(added)).toBe(4);
  removed.mockClear();
  render(null);
  await expect.poll(() => count(removed)).toBe(4);
});

describe("a form that is being saved", () => {
  let finish = () => {};
  /** Saves until the test lets it finish. */
  function Slow({ lock, onSave }: { lock: boolean; onSave: () => void }) {
    const [, save, pending] = useActionState(async () => {
      onSave();
      await new Promise<void>((done) => {
        finish = done;
      });
      return null;
    }, null);
    return (
      <form action={save}>
        <fieldset disabled={lock && pending}>
          <Field label="Shop">
            <TextField name="shop" />
          </Field>
          <Button type="submit" pending={pending}>
            Save
          </Button>
        </fieldset>
      </form>
    );
  }
  const button = () => page.getByRole("button");

  test("needs no lock: neither the button nor Enter sends it again, and focus stays", async () => {
    const onSave = vi.fn();
    render(<Slow lock={false} onSave={onSave} />);
    await expect.element(box()).toBeVisible();
    await pressWithEnter();
    await expect.element(button()).toHaveAttribute("aria-disabled", "true");
    await expect.element(button()).toHaveFocus();
    await button().click({ force: true });
    await box().click();
    await userEvent.keyboard("{Enter}");
    // React would keep a second one waiting until now.
    finish();
    await expect.element(button()).not.toHaveAttribute("aria-disabled");
    await settle();
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  // Not what anyone wants. The article says to leave the fieldset out because of this.
  test("loses focus when a fieldset locks it", async () => {
    render(<Slow lock onSave={() => {}} />);
    await expect.element(box()).toBeVisible();
    await pressWithEnter();
    await expect.element(button()).toHaveAttribute("aria-disabled", "true");
    await expect.element(button()).not.toHaveFocus();
    finish();
  });
});
