/**
 * What the types of the checkbox and the switch have to stop. `pnpm typecheck` runs this
 * file: an unused @ts-expect-error is itself an error.
 */

import { Checkbox, CheckboxGroup, Switch } from "@tidebase-ui/react";

export const checked = (
  <Checkbox
    name="agree"
    value="yes"
    validate={(on) => (on ? undefined : "Turn it on.")}
    onCheckedChange={(on: boolean) => on}
    onChange={(event) => event.currentTarget.checked}
  />
);

export const several = (days: readonly string[]) => (
  <CheckboxGroup value={days} onValueChange={(next: string[]) => next} validate={(it) => it[0]}>
    <Checkbox value="mon" />
  </CheckboxGroup>
);

// @ts-expect-error A switch is on or off, and nothing in between.
export const mixed = <Switch indeterminate />;

// @ts-expect-error It is always a checkbox.
export const radio = <Checkbox type="radio" />;

// @ts-expect-error That is `defaultChecked`.
export const start = <Switch defaultValue="on" />;

// @ts-expect-error The words belong to the label of the `Field`.
export const labelled = <Checkbox>I agree</Checkbox>;

// @ts-expect-error A group has several values.
export const one = <CheckboxGroup value="mon">{null}</CheckboxGroup>;

// @ts-expect-error A promise would always count as an error.
export const later = <Switch validate={async () => undefined} />;
