import { Field, TextField } from "@tidebase-ui/react";
import { type ComponentProps, type ReactNode, useRef } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
// Not public, so there is no address for it. A copy from `src` would know another `Field`.
// @ts-expect-error: the build writes types for public files only.
import * as built from "../dist/field-control.js";
import { expectAccessible } from "./axe.ts";
import { container, render } from "./render.tsx";

const { FieldContext, useFieldControl } = built as typeof import("../src/field-control.ts");

// Controls that the public ones do not cover yet: focus goes to another tag than the one the
// browser checks, or there are several tags inside. docs/adding-a-component.md explains how.

interface ShapeProps {
  hiddenFirst?: boolean;
  required?: boolean | undefined;
  disabled?: boolean | undefined;
  children?: ReactNode;
}

const states = ({ required, disabled }: ShapeProps) => ({
  "data-required": required ? "" : undefined,
  "data-disabled": disabled ? "" : undefined,
});

/** A button that opens a list, which is always open here. */
function Select({ hiddenFirst = false, required, disabled, children }: ShapeProps) {
  const input = useRef<HTMLSelectElement>(null);
  const target = useRef<HTMLButtonElement>(null);
  const link = useFieldControl({
    component: "Select",
    input,
    target,
    validate: undefined,
    errorMessages: { valueMissing: "Pick one." },
    own: {},
  });
  const hidden = (
    <select
      ref={input}
      required={required}
      disabled={disabled}
      tabIndex={-1}
      aria-hidden="true"
      style={{ position: "absolute", opacity: 0, pointerEvents: "none" }}
    >
      <option value="" />
    </select>
  );
  return (
    <div>
      {hiddenFirst && hidden}
      <button
        {...link}
        {...states({ required, disabled })}
        ref={target}
        type="button"
        role="combobox"
        aria-expanded="true"
        aria-controls="list"
        disabled={disabled}
        style={{ minHeight: 44 }}
      />
      {!hiddenFirst && hidden}
      {children}
    </div>
  );
}

/** Several controls with one label for all of them. */
function Group({ required, disabled, children }: ShapeProps) {
  const input = useRef<HTMLInputElement>(null);
  const target = useRef<HTMLDivElement>(null);
  const link = useFieldControl({
    component: "Group",
    input,
    target,
    validate: undefined,
    errorMessages: undefined,
    own: {},
  });
  return (
    // biome-ignore lint/a11y/useSemanticElements: a <fieldset> would bring its own `disabled`.
    <div {...link} {...states({ required, disabled })} ref={target} role="group" tabIndex={-1}>
      <input ref={input} tabIndex={-1} aria-hidden="true" hidden />
      <FieldContext value={undefined}>{children}</FieldContext>
    </div>
  );
}

const labelOf = (name: string) => page.getByText(name, { exact: true }).element();
const colorOf = (name: string) => getComputedStyle(labelOf(name)).color;
const isRequired = (name: string) =>
  labelOf(name).closest("label")!.querySelector("[aria-hidden]")!.checkVisibility();

describe("focus goes to the first error", () => {
  const form = (children: ReactNode) => (
    <form onSubmit={(event) => event.preventDefault()}>
      {children}
      <button>Save</button>
    </form>
  );
  const save = () => page.getByRole("button", { name: "Save" }).click();

  test.each([true, false])(
    "with the hidden tag in front of the button: %s",
    async (hiddenFirst) => {
      render(
        form(
          <>
            <Field label="Category">
              <Select required hiddenFirst={hiddenFirst} />
            </Field>
            <Field label="Shop">
              <TextField required />
            </Field>
          </>,
        ),
      );
      await save();
      await expect.element(page.getByRole("combobox")).toHaveFocus();
      await expect.element(page.getByText("Pick one.")).toBeVisible();
    },
  );

  test("a plain <input> in front of it still comes first", async () => {
    render(
      form(
        <>
          <input aria-label="Plain" required />
          <Field label="Category">
            <Select required hiddenFirst />
          </Field>
        </>,
      ),
    );
    await save();
    await expect.element(page.getByRole("textbox")).toHaveFocus();
    await expect.element(page.getByText("Pick one.")).toBeVisible();
  });
});

describe("the label shows the state of its own control", () => {
  const Item = (props: ComponentProps<"input">) => (
    <input type="checkbox" aria-label="Item" style={{ width: 28, height: 28 }} {...props} />
  );
  const Option = ({ disabled }: { disabled: boolean }) => (
    <div id="list" role="listbox" aria-label="List">
      <div
        role="option"
        aria-selected="false"
        aria-disabled={disabled}
        data-disabled={disabled ? "" : undefined}
        tabIndex={-1}
      >
        One
      </div>
    </div>
  );
  /** `now` turns on every state. Without it, nothing is disabled or required. */
  const inside = (now: boolean) => (
    <>
      <Field label="plain">
        <TextField />
      </Field>
      <Field label="group, item disabled">
        <Group>
          <Item disabled={now} data-required={now ? "" : undefined} />
          <Item />
        </Group>
      </Field>
      <Field label="select, option disabled">
        <Select>
          <Option disabled={now} />
        </Select>
      </Field>
      <Field label="group with fields">
        <Group>
          <Field label="inner disabled">
            <TextField disabled={now} />
          </Field>
          <Field label="inner required">
            <TextField required={now} />
          </Field>
          <Field label="inner plain">
            <TextField />
          </Field>
        </Group>
      </Field>
      <Field label="text disabled">
        <TextField disabled={now} />
      </Field>
      <Field label="select disabled">
        <Select disabled={now} />
      </Field>
      <Field label="group disabled and required">
        <Group disabled={now} required={now}>
          <Item disabled={now} />
        </Group>
      </Field>
      <fieldset disabled={now}>
        <legend>
          <Field label="text in the legend">
            <TextField />
          </Field>
        </legend>
        <Field label="text in a fieldset">
          <TextField />
        </Field>
        <Field label="select in a fieldset">
          <Select />
        </Field>
        <Field label="group in a fieldset">
          <Group>
            <Item />
            <Field label="inner in a fieldset">
              <TextField />
            </Field>
          </Group>
        </Field>
      </fieldset>
    </>
  );
  const disabled = [
    "inner disabled",
    "text disabled",
    "select disabled",
    "group disabled and required",
    "text in a fieldset",
    "select in a fieldset",
    "group in a fieldset",
    "inner in a fieldset",
  ];
  const enabled = [
    "plain",
    "group, item disabled",
    "select, option disabled",
    "group with fields",
    "inner required",
    "inner plain",
    "text in the legend",
  ];

  test.each([
    ["drawn at once", () => render(inside(true))],
    [
      "HTML of the server",
      () => {
        container.innerHTML = renderToString(inside(true));
      },
    ],
    [
      "changed later",
      async () => {
        render(inside(false));
        await expect.element(page.getByText("plain", { exact: true })).toBeVisible();
        const all = [...enabled, ...disabled];
        expect(new Set(all.map(colorOf)).size).toBe(1);
        expect(all.filter(isRequired)).toEqual([]);
        render(inside(true));
        await expect.element(page.getByLabelText("text disabled")).toBeDisabled();
      },
    ],
  ])("%s", async (_name, draw) => {
    await draw();
    await expect.element(page.getByText("plain", { exact: true })).toBeVisible();
    const [grey, normal] = [colorOf("text disabled"), colorOf("plain")];
    expect(grey).not.toBe(normal);
    const all = [...enabled, ...disabled];
    expect(all.filter((it) => colorOf(it) === grey)).toEqual(disabled);
    expect(all.filter((it) => colorOf(it) === normal)).toEqual(enabled);
    expect(all.filter(isRequired)).toEqual(["inner required", "group disabled and required"]);
  });

  test("with an item disabled, the label can still be read", async () => {
    render(
      <main style={{ background: "var(--tide-color-bg-page)" }}>
        <Field label="Days">
          <Group>
            <Item disabled />
          </Group>
        </Field>
      </main>,
    );
    await expect.element(page.getByRole("group")).toHaveAccessibleName("Days");
    await expectAccessible(container);
  });
});
