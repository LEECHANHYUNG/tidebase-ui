import { Button, Checkbox, Field, Switch } from "@tidebase-ui/react";
import { type ComponentProps, type ReactNode, useActionState, useState } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { expectAccessible } from "./axe.ts";
import { Checks, ChecksFromServer } from "./fixture.tsx";
import { TAB } from "./keys.ts";
import { container, hydrate, hydrateFully, render, watchProblems } from "./render.tsx";

/** What a checkbox and a switch have in common. */
const both = [
  ["Checkbox", Checkbox, "checkbox"],
  ["Switch", Switch, "switch"],
] as unknown as [string, typeof Switch, "checkbox" | "switch"][];

const areaOf = (element: Element) => element.getBoundingClientRect();
const middleOf = (element: Element) => (areaOf(element).top + areaOf(element).bottom) / 2;
const settle = () => new Promise((done) => setTimeout(done, 100));
const formTag = () => container.querySelector("form")!;
const sent = (name = "alerts") => new FormData(formTag()).getAll(name);
const press = (name: string) => page.getByRole("button", { name, exact: true }).click();

afterEach(() => {
  document.querySelector("[data-tide-announcer]")?.remove();
  document.documentElement.removeAttribute("style");
  document.documentElement.removeAttribute("data-theme");
  (document.activeElement as HTMLElement | null)?.blur();
});

test.each(["light", "dark"])("axe finds nothing in any state, %s", async (theme) => {
  document.documentElement.dataset.theme = theme;
  render(<Checks />);
  await expect.element(page.getByRole("switch", { name: "invalid on switch" })).toBeVisible();
  await expect
    .element(page.getByRole("checkbox", { name: "mixed" }).first())
    .toBePartiallyChecked();
  // The colors fade in.
  await settle();
  await expectAccessible(container);
});

describe.each(both)("%s", (_name, Control, role) => {
  const control = (name = "Alerts") => page.getByRole(role, { name, exact: true });
  const tag = () => control().element() as HTMLInputElement;
  const label = () => page.getByText("Alerts", { exact: true });
  const drawing = () => tag().nextElementSibling!;
  const inField = (props: ComponentProps<typeof Switch> = {}, field: object = {}) => (
    <Field label="Alerts" {...field}>
      <Control {...props} />
    </Field>
  );
  /** Whoever holds the value, a form has to treat it the same. */
  const Holder = ({
    by,
    start = false,
    onChecked = () => {},
    ...props
  }: ComponentProps<typeof Switch> & {
    by: "the product" | "the tag";
    start?: boolean;
    onChecked?: (checked: boolean) => void;
  }) => {
    const [checked, setChecked] = useState(start);
    return by === "the tag" ? (
      <Control defaultChecked={start} onCheckedChange={onChecked} {...props} />
    ) : (
      <Control
        checked={checked}
        onCheckedChange={(it) => {
          setChecked(it);
          onChecked(it);
        }}
        {...props}
      />
    );
  };

  describe("pressing", () => {
    test("the tag, the label and Space turn it on and off", async () => {
      const onCheckedChange = vi.fn();
      const onChange = vi.fn();
      render(inField({ onCheckedChange, onChange }));
      await control().click();
      await expect.element(control()).toBeChecked();
      await label().click();
      await expect.element(control()).not.toBeChecked();
      tag().focus();
      await userEvent.keyboard(" ");
      await expect.element(control()).toBeChecked();
      expect(onCheckedChange.mock.calls).toEqual([[true], [false], [true]]);
      expect(onChange).toHaveBeenCalledTimes(3);
    });

    test("the place to press is 44px or more, and so is the row of the label", async () => {
      render(<div style={{ padding: 20 }}>{inField()}</div>);
      await expect.element(control()).toBeVisible();
      for (const element of [tag(), label().element().closest("label")!]) {
        expect(areaOf(element).height).toBeGreaterThanOrEqual(44);
      }
      expect(areaOf(tag()).width).toBeGreaterThanOrEqual(44);
      // Nothing lies on top of it: every corner belongs to it.
      const { left, right, top, bottom } = areaOf(tag());
      const text = areaOf(label().element().closest("label")!);
      // Neither is there a gap between a checkbox and its label.
      if (role === "checkbox") expect(text.left).toBe(right);
      for (const x of [left + 1, right - 1])
        for (const y of [top + 1, bottom - 1]) expect(document.elementFromPoint(x, y)).toBe(tag());
    });

    test("without a field it is as large", async () => {
      render(<Control aria-label="Alerts" />);
      await expect.element(control()).toBeVisible();
      expect(areaOf(tag()).width).toBeGreaterThanOrEqual(44);
      expect(areaOf(tag()).height).toBeGreaterThanOrEqual(44);
      await expectAccessible(container);
    });

    test("two rows on top of each other do not take presses from each other", async () => {
      render(
        <>
          {inField({}, { description: "More." })}
          <Field label="Other">
            <Control />
          </Field>
        </>,
      );
      await expect.element(control("Other")).toBeVisible();
      expect(areaOf(tag()).bottom).toBeLessThanOrEqual(areaOf(control("Other").element()).top);
    });

    test("a product that does not take the change keeps the old value", async () => {
      const onCheckedChange = vi.fn();
      render(inField({ checked: true, onCheckedChange }));
      await control().click();
      await expect.element(control()).toBeChecked();
      expect(onCheckedChange.mock.calls).toEqual([[false]]);
    });
  });

  test("the name stays the same when it is turned on", async () => {
    render(inField({}, { description: "For every purchase." }));
    await expect.element(control()).toHaveAccessibleName("Alerts");
    const text = container.textContent;
    await control().click();
    await expect.element(control()).toBeChecked();
    await expect.element(control()).toHaveAccessibleName("Alerts");
    await expect.element(control()).toHaveAccessibleDescription("For every purchase.");
    expect(container.textContent).toBe(text);
  });

  test("on and off differ in more than a color", async () => {
    render(inField());
    await expect.element(control()).toBeVisible();
    const marks = () => [...tag().parentElement!.querySelectorAll("svg")];
    const isMarked = () => marks().some((it) => it.checkVisibility());
    expect(isMarked()).toBe(false);
    const thumb = tag().parentElement!.lastElementChild!;
    const before = areaOf(thumb).left;
    await control().click();
    await expect.poll(isMarked).toBe(true);
    if (role === "switch") await expect.poll(() => areaOf(thumb).left - before).toBe(20);
  });

  describe("in a field", () => {
    test("focus reads the label, the description and the error", async () => {
      render(
        inField({ required: true }, { description: "For every purchase.", error: "Not now." }),
      );
      await expect.element(control()).toHaveAccessibleName("Alerts");
      await expect.element(control()).toHaveAccessibleDescription("For every purchase. Not now.");
      await expect.element(control()).toHaveAttribute("aria-invalid", "true");
      await expect.element(control()).toBeRequired();
      await expect.element(page.getByText("Required")).toBeVisible();
    });

    test.each(["100%", "200%"])(
      "it is in the middle of the first line of the label, with a root at %s",
      async (fontSize) => {
        document.documentElement.style.fontSize = fontSize;
        const long = "Tell me about every purchase that is larger than usual, please";
        render(
          <div style={{ width: 288 }}>
            <Field label={long} description={long} error={long}>
              <Control />
            </Field>
          </div>,
        );
        await expect.element(control(long)).toBeVisible();
        const text = container.querySelector("label span")!;
        const range = document.createRange();
        range.setStart(text.firstChild!, 0);
        range.setEnd(text.firstChild!, 4);
        const line = range.getBoundingClientRect();
        const box = control(long).element().nextElementSibling!;
        expect(Math.abs((line.top + line.bottom) / 2 - middleOf(box))).toBeLessThan(1.5);
        for (const element of container.querySelectorAll("div *")) {
          if (element.closest("svg")) continue;
          expect(areaOf(element).right, element.outerHTML).toBeLessThanOrEqual(
            areaOf(container).left + 288.5,
          );
        }
      },
    );

    test("an error moves nothing", async () => {
      render(inField());
      await expect.element(control()).toBeVisible();
      const measure = () =>
        [...tag().parentElement!.children, label().element()].map((it) =>
          JSON.stringify(areaOf(it)),
        );
      const before = measure();
      const edge = () => Number.parseFloat(getComputedStyle(drawing()).borderTopWidth);
      const thin = edge();
      render(inField({}, { error: "Not now." }));
      await expect.element(control()).toHaveAttribute("data-invalid");
      expect(measure()).toEqual(before);
      expect(edge()).toBeGreaterThan(thin);
    });

    test("disabled looks the same, whatever else it is", async () => {
      const states = { plain: {}, "read-only": { readOnly: true }, invalid: {} };
      render(
        Object.entries(states).map(([name, state]) => (
          <Field key={name} label={name} error={name === "invalid" ? "Not now." : undefined}>
            <Control disabled defaultChecked {...state} />
          </Field>
        )),
      );
      await expect.element(control("invalid")).toBeDisabled();
      const looks = Object.keys(states).map((name) =>
        [...control(name).element().parentElement!.querySelectorAll("span")].map((it) => {
          const { backgroundColor, borderColor, color } = getComputedStyle(it);
          return [backgroundColor, borderColor, color];
        }),
      );
      expect(looks[1]).toEqual(looks[0]);
      expect(looks[2]).toEqual(looks[0]);
    });

    test("disabled, by itself or by a fieldset: it looks the same and nothing changes it", async () => {
      render(
        <form>
          {inField({ disabled: true, name: "alerts", defaultChecked: true })}
          <fieldset disabled>
            <Field label="Other">
              <Control defaultChecked />
            </Field>
          </fieldset>
        </form>,
      );
      await expect.element(control()).toBeDisabled();
      await control().click({ force: true });
      await label().click({ force: true });
      await expect.element(control()).toBeChecked();
      expect(sent()).toEqual([]);
      const looks = ["Alerts", "Other"].map((name) => {
        const box = getComputedStyle(control(name).element().nextElementSibling!);
        const text = getComputedStyle(page.getByText(name, { exact: true }).element());
        return [box.backgroundColor, box.borderColor, text.color, text.cursor];
      });
      expect(looks[0]).toEqual(looks[1]);
    });
  });

  describe("read-only", () => {
    test("it can have focus and is sent, but no press changes it, and nobody hears of one", async () => {
      const heard = vi.fn();
      const field = (readOnly: boolean) => (
        <form onChange={heard}>
          {inField({
            readOnly,
            name: "alerts",
            defaultChecked: true,
            onChange: heard,
            onCheckedChange: heard,
          })}
        </form>
      );
      render(field(true));
      await userEvent.keyboard(TAB);
      await expect.element(control()).toHaveFocus();
      await userEvent.keyboard(" ");
      await control().click();
      await label().click();
      tag().click();
      tag().dispatchEvent(new Event("click"));
      await expect.element(control()).toBeChecked();
      await expect.element(control()).toHaveAttribute("aria-readonly", "true");
      expect(heard).not.toHaveBeenCalled();
      expect(sent()).toEqual(["on"]);

      // The first press after that counts.
      render(field(false));
      await expect.element(control()).not.toHaveAttribute("aria-readonly");
      await control().click();
      await expect.element(control()).not.toBeChecked();
      expect(heard.mock.calls.filter(([it]) => it === false)).toHaveLength(1);
      expect(sent()).toEqual([]);
    });

    test("the product can still change it", async () => {
      render(inField({ readOnly: true, checked: false }));
      await expect.element(control()).not.toBeChecked();
      render(inField({ readOnly: true, checked: true }));
      await expect.element(control()).toBeChecked();
    });

    test("nothing is checked, because nobody could fix it", async () => {
      const onSubmit = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
      const validate = vi.fn(() => "Never.");
      render(
        <form onSubmit={onSubmit}>
          {inField({ readOnly: true, required: true, validate })}
          <button>Save</button>
        </form>,
      );
      await press("Save");
      expect(onSubmit).toHaveBeenCalledTimes(1);
      expect(validate).not.toHaveBeenCalled();
      await expect.element(control()).toHaveAttribute("aria-required", "true");
      await expect.element(page.getByText("Required")).toBeVisible();
    });
  });

  describe.each(["the product", "the tag"] as const)("in a form, held by %s", (by) => {
    const onSubmit = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
    const form = (children: ReactNode) => {
      onSubmit.mockClear();
      return (
        <form onSubmit={onSubmit}>
          {children}
          <button>Save</button>
          <button type="reset">Reset</button>
        </form>
      );
    };

    test("it is sent while it is on, as `on` or with its value", async () => {
      render(
        form(
          <>
            <Field label="Alerts">
              <Holder by={by} name="alerts" />
            </Field>
            <Field label="Other">
              <Holder by={by} name="other" value="yes" start />
            </Field>
          </>,
        ),
      );
      await expect.element(control("Other")).toBeChecked();
      expect([sent(), sent("other")]).toEqual([[], ["yes"]]);
      await control().click();
      await control("Other").click();
      expect([sent(), sent("other")]).toEqual([["on"], []]);
    });

    test("required: the form waits until it is on", async () => {
      render(
        form(
          <Field label="Alerts">
            <Holder by={by} required errorMessages={{ valueMissing: "Turn it on." }} />
          </Field>,
        ),
      );
      await press("Save");
      expect(onSubmit).not.toHaveBeenCalled();
      await expect.element(control()).toHaveFocus();
      await expect.element(control()).toHaveAccessibleDescription("Turn it on.");
      await expectAccessible(container);
      await label().click();
      await expect.element(control()).not.toHaveAccessibleDescription();
      await press("Save");
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    test("`validate` gets whether it is on, and the words of the browser show without others", async () => {
      const validate = vi.fn((on: boolean) => (on ? "Turn it off." : undefined));
      render(
        form(
          <>
            <Field label="Alerts">
              <Holder by={by} start validate={validate} />
            </Field>
            <Field label="Other">
              <Holder by={by} required />
            </Field>
          </>,
        ),
      );
      await press("Save");
      await expect.element(control()).toHaveAccessibleDescription("Turn it off.");
      const other = control("Other").element() as HTMLInputElement;
      expect(other.validationMessage).not.toBe("");
      await expect.element(control("Other")).toHaveAccessibleDescription(other.validationMessage);
      await control().click();
      await expect.element(control()).not.toHaveAccessibleDescription();
      expect(validate).toHaveBeenLastCalledWith(false);
    });

    test("a reset: what the tag holds goes back, what the product holds stays, errors go", async () => {
      const onChecked = vi.fn();
      render(
        form(
          <>
            <Field label="Alerts">
              <Holder by={by} name="alerts" start onChecked={onChecked} />
            </Field>
            <Field label="Other">
              <Holder by={by} required errorMessages={{ valueMissing: "Turn it on." }} />
            </Field>
          </>,
        ),
      );
      await control().click();
      await press("Save");
      await expect.element(control("Other")).toHaveAccessibleDescription("Turn it on.");
      await press("Reset");
      await expect.element(control("Other")).not.toHaveAccessibleDescription();
      const isOn = by === "the tag";
      await expect.poll(() => tag().checked).toBe(isOn);
      expect(sent()).toEqual(isOn ? ["on"] : []);
      // Only the press was a change by the user.
      expect(onChecked.mock.calls).toEqual([[false]]);
      await control().click();
      await expect.poll(() => tag().checked).toBe(!isOn);
      expect(onChecked.mock.calls).toEqual([[false], [!isOn]]);
    });

    test("React resets the form after its action: the answer of the server and the value stay", async () => {
      interface Answer {
        on: boolean;
        count: number;
        error?: string;
      }
      function ActionForm() {
        const [answer, save, pending] = useActionState<Answer, FormData>(
          async ({ count }, data) => {
            await new Promise((done) => setTimeout(done, 30));
            const on = data.has("alerts");
            return on ? { on, count: count + 1, error: "Not now." } : { on, count: count + 1 };
          },
          { on: false, count: 0 },
        );
        return (
          <form action={save}>
            <Field label="Alerts" error={answer.error}>
              <Holder
                by={by}
                name="alerts"
                defaultChecked={by === "the tag" ? answer.on : undefined}
              />
            </Field>
            <Button type="submit" pending={pending}>
              Save
            </Button>
            <output>{answer.count}</output>
          </form>
        );
      }
      render(<ActionForm />);
      const onReset = vi.fn();
      await control().click();
      formTag().addEventListener("reset", onReset);
      for (const count of ["1", "2"]) {
        await press("Save");
        await expect.element(page.getByRole("status")).toHaveTextContent(count);
        await settle();
        expect(onReset).toHaveBeenCalledTimes(Number(count));
        await expect.element(control()).toBeChecked();
        await expect.element(control()).toHaveAccessibleDescription("Not now.");
      }
      await control().click();
      await expect.element(control()).not.toHaveAccessibleDescription();
      await press("Save");
      await expect.element(page.getByRole("status")).toHaveTextContent("3");
      await settle();
      await expect.element(control()).not.toBeChecked();
    });
  });

  test("without a field, the browser shows its own bubble", async () => {
    const stopped: boolean[] = [];
    render(
      <form>
        <Control aria-label="Alerts" required />
        <button>Save</button>
      </form>,
    );
    await expect.element(control()).toBeVisible();
    tag().addEventListener("invalid", (event) => stopped.push(event.defaultPrevented));
    await press("Save");
    await expect.element(control()).toHaveFocus();
    expect(stopped).toEqual([false]);
  });

  test("`className`, `style` and `hidden` go to the box around it, the rest to the tag", async () => {
    const ref = vi.fn();
    const ui = (hidden: boolean) => (
      <Control
        aria-label="Alerts"
        className="mine"
        style={{ marginTop: 5 }}
        hidden={hidden}
        id="own"
        ref={ref}
      />
    );
    render(ui(false));
    await expect.element(control()).toHaveAttribute("id", "own");
    const box = container.querySelector(".mine") as HTMLElement;
    expect(box).toBe(tag().parentElement);
    expect(box.style.marginTop).toBe("5px");
    expect(ref).toHaveBeenLastCalledWith(tag());
    render(ui(true));
    await expect.poll(() => container.querySelector("input")!.checkVisibility()).toBe(false);
  });

  test("warns without a name", async () => {
    const problems = watchProblems();
    render(<Control />);
    await expect.poll(() => String(problems)).toContain("no name for screen readers");
  });
});

test("the thumb of a switch slides, but not for a user who wants less motion", async () => {
  render(<Switch aria-label="Alerts" />);
  const tag = () => page.getByRole("switch").element() as HTMLInputElement;
  await expect.element(page.getByRole("switch")).toBeVisible();
  /** Asks right after a press, while it would be on its way. */
  const slides = () => {
    tag().click();
    const thumb = tag().parentElement!.lastElementChild!;
    return thumb.getAnimations().length > 0;
  };
  expect(slides()).toBe(true);
  await commands.emulateMedia({ reducedMotion: "reduce" });
  try {
    await settle();
    expect(slides()).toBe(false);
  } finally {
    await commands.emulateMedia({ reducedMotion: "no-preference" });
  }
});

test("a reset of the product inside of the layer does not change how it looks", async () => {
  const style = document.createElement("style");
  style.textContent = `@layer tidebase.reset {
    input { display: block; min-height: 90px; padding: 14px; border: 1px solid #666; background: #fff; }
  }`;
  document.head.append(style);
  try {
    render(<Checks />);
    const box = page.getByRole("checkbox", { name: "off checkbox", exact: true });
    await expect.element(box).toBeVisible();
    expect(areaOf(box.element()).height).toBe(44);
    expect(getComputedStyle(box.element()).backgroundColor).toBe("rgba(0, 0, 0, 0)");
    const hidden = [...container.querySelectorAll('[role="group"] > input')];
    expect(hidden).toHaveLength(2);
    expect(hidden.some((it) => it.checkVisibility())).toBe(false);
  } finally {
    style.remove();
  }
});

describe("HTML of the server", () => {
  const box = (name: string) => page.getByLabelText(name, { exact: true });

  test("is complete, has no inline styles, and hydrates", async () => {
    const html = await commands.renderOnServer("checks");
    expect(html).not.toMatch(/<[^>]+\sstyle=|<style/);
    container.innerHTML = html;
    await expect.element(box("동의")).toHaveAccessibleName("동의");
    await expect
      .element(box("동의"))
      .toHaveAccessibleDescription("나중에 바꿀 수 있어요. 동의해 주세요.");
    await expect.element(box("알림")).toBeChecked();
    await expect.element(page.getByRole("group", { name: "쉬는 날" })).toBeVisible();
    expect([sent("days"), sent("held")]).toEqual([["mon"], ["mon"]]);

    const problems = await hydrateFully(html, <ChecksFromServer />);
    await settle();
    expect(problems).toEqual([]);
  });

  test("a press before React arrives is still there, and the product hears of it once", async () => {
    container.innerHTML = await commands.renderOnServer("checks");
    const names = ["동의", "알림", "직접 동의", "직접 알림", "화", "직접 화", "직접 월"];
    for (const name of names) await box(name).click();
    // Nothing can stop this one yet.
    await box("잠긴 동의").click();
    const before = names.map((name) => (box(name).element() as HTMLInputElement).checked);
    expect(before).toEqual([true, false, true, false, true, true, false]);
    const heard: unknown[] = [];
    const problems = hydrate(undefined, <ChecksFromServer onValue={(...it) => heard.push(it)} />);
    await expect.poll(() => heard.length).toBeGreaterThan(0);
    await settle();
    expect(heard).toEqual([
      ["agreed", true],
      ["alerts", false],
      ["days", ["tue"]],
    ]);
    expect(names.map((name) => (box(name).element() as HTMLInputElement).checked)).toEqual(before);
    expect([sent("agree"), sent("alerts"), sent("days"), sent("held")]).toEqual([
      ["on"],
      [],
      ["mon", "tue"],
      ["tue"],
    ]);
    await expect.element(box("잠긴 동의")).toBeChecked();
    expect(problems).toEqual([]);
  });
});
