import { Field, TextField } from "@tidebase-ui/react";
import { type ReactNode, useRef } from "react";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
// Not public, so there is no address for it. A copy from `src` would know another `Field`.
// @ts-expect-error: the build writes types for public files only.
import * as built from "../dist/field-control.js";
import { render } from "./render.tsx";

const { useFieldControl } = built as typeof import("../src/field-control.ts");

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
