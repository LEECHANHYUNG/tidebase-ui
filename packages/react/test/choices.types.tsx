/**
 * What the types of the components to choose with have to stop. `pnpm typecheck` runs this
 * file: an unused @ts-expect-error is itself an error.
 */

import {
  FilterChips,
  FilterChipsItem,
  SegmentedControl,
  SegmentedControlItem,
} from "@tidebase-ui/react";
import { useState } from "react";

const item = <SegmentedControlItem value="a">A</SegmentedControlItem>;

export const kept = <SegmentedControl defaultValue="a">{item}</SegmentedControl>;

export const held = (
  <SegmentedControl value="a" onValueChange={(value) => value.trim()}>
    {item}
  </SegmentedControl>
);

// @ts-expect-error One item is always chosen, so somebody has to say which.
export const nothingChosen = <SegmentedControl>{item}</SegmentedControl>;

export const both = (
  // @ts-expect-error Only one of the two can keep the value.
  <SegmentedControl value="a" defaultValue="a">
    {item}
  </SegmentedControl>
);

// @ts-expect-error It has no value.
export const valueless = <SegmentedControlItem>A</SegmentedControlItem>;

// @ts-expect-error It has no name.
export const nameless = <SegmentedControlItem value="a" />;

const a = { value: "a", children: "A" };
const group = { defaultValue: "a", children: item };

export const marked = (
  <SegmentedControlItem value="a" id="mine" title="A" aria-describedby="more" data-mine="">
    A
  </SegmentedControlItem>
);

export const markedChip = (
  <FilterChipsItem value="a" id="mine" title="A" aria-describedby="more" data-mine="">
    A
  </FilterChipsItem>
);

// What a component says about its own tag would win, so nobody can write it.

// @ts-expect-error It is a radio.
export const role = <SegmentedControlItem {...a} role="checkbox" />;

// @ts-expect-error `value` of the control decides. TypeScript does not look at such a name by itself.
export const checked = <SegmentedControlItem {...a} aria-checked={true} />;

// @ts-expect-error `disabled` says it.
export const off = <SegmentedControlItem {...a} aria-disabled={true} />;

// @ts-expect-error The control decides which item is in the Tab order.
export const reached = <SegmentedControlItem {...a} tabIndex={0} />;

// @ts-expect-error It is a button.
export const chipRole = <FilterChipsItem {...a} role="switch" />;

// @ts-expect-error `value` of the group decides.
export const pressed = <FilterChipsItem {...a} aria-pressed={true} />;

// @ts-expect-error `readOnly` says it.
export const fixed = <SegmentedControl {...group} aria-readonly={true} />;

// @ts-expect-error `disabled` says it.
export const faded = <FilterChips aria-disabled={true}>{item}</FilterChips>;

export const chip = <FilterChipsItem value="a">A</FilterChipsItem>;

/** The function of `useState` fits as it is. */
export function Chips() {
  const [value, setValue] = useState<string[]>([]);
  return (
    <FilterChips aria-label="Letters" value={value} onValueChange={setValue}>
      {chip}
    </FilterChips>
  );
}

// @ts-expect-error Several chips can be on.
export const single = <FilterChips defaultValue="a">{chip}</FilterChips>;

// @ts-expect-error A chip has no form.
export const sent = <FilterChips name="letters">{chip}</FilterChips>;
