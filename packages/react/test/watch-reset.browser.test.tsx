import { Checkbox, CheckboxGroup, Field, Switch } from "@tidebase-ui/react";
import { createRoot } from "react-dom/client";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { container, render } from "./render.tsx";

// The tags hold the values. After a reset, the product has to hear of the very first press.

const settle = () => new Promise((done) => setTimeout(done, 50));
const heard = vi.fn();
beforeEach(() => {
  heard.mockClear();
});

const kinds: [string, (form?: string) => React.ReactNode, on: unknown][] = [
  [
    "Checkbox",
    (form) => (
      <Field label="It">
        <Checkbox name="it" form={form} onCheckedChange={heard} />
      </Field>
    ),
    true,
  ],
  [
    "Switch",
    (form) => (
      <Field label="It">
        <Switch name="it" form={form} onCheckedChange={heard} />
      </Field>
    ),
    true,
  ],
  [
    "CheckboxGroup",
    (form) => (
      <Field label="All">
        <CheckboxGroup name="it" form={form} onValueChange={heard}>
          <Field label="It">
            <Checkbox value="on" />
          </Field>
        </CheckboxGroup>
      </Field>
    ),
    ["on"],
  ],
];

describe.each(kinds)("%s", (_name, draw, on) => {
  async function pressResetPress(form: HTMLFormElement) {
    const tag = [...form.elements].find((it) => (it as HTMLInputElement).name === "it")!;
    const now = () => new FormData(form).getAll("it");
    await userEvent.click(tag);
    expect(now()).toEqual(["on"]);
    form.reset();
    await settle();
    expect(now()).toEqual([]);
    await userEvent.click(tag);
    expect(now()).toEqual(["on"]);
    expect(heard.mock.calls).toEqual([[on], [on]]);
  }

  test("inside of a shadow root, which a reset does not leave", async () => {
    const shadow = container.attachShadow({ mode: "open" });
    const root = createRoot(shadow.appendChild(document.createElement("div")));
    try {
      root.render(<form>{draw()}</form>);
      await expect.poll(() => shadow.querySelector("[name=it]")).not.toBeNull();
      await settle();
      await pressResetPress(shadow.querySelector("form")!);
    } finally {
      root.unmount();
    }
  });

  test("outside of the form that it belongs to", async () => {
    render(
      <>
        <form id="far" />
        {draw("far")}
      </>,
    );
    await expect.element(page.getByLabelText("It", { exact: true })).toBeVisible();
    await pressResetPress(container.querySelector("form")!);
  });
});

test.each([false, true])(
  "a checkbox that is away during a reset comes back as the form has it, stopped: %s",
  async (isStopped) => {
    const list = (days: string[]) => (
      <form onReset={(event) => isStopped && event.preventDefault()}>
        <Field label="Days">
          <CheckboxGroup name="days" onValueChange={heard}>
            {days.map((day) => (
              <Field key={day} label={day}>
                <Checkbox value={day} />
              </Field>
            ))}
          </CheckboxGroup>
        </Field>
      </form>
    );
    const box = (name: string) => page.getByLabelText(name, { exact: true });
    render(list(["mon", "tue"]));
    await box("tue").click();
    render(list(["mon"]));
    await expect.element(box("tue")).not.toBeInTheDocument();
    container.querySelector("form")!.reset();
    await settle();
    render(list(["mon", "tue"]));
    await expect.element(box("tue")).toBeVisible();
    await box("mon").click();
    const days = isStopped ? ["tue", "mon"] : ["mon"];
    expect(heard).toHaveBeenLastCalledWith(days);
    expect(new FormData(container.querySelector("form")!).getAll("days")).toEqual([...days].sort());
  },
);
