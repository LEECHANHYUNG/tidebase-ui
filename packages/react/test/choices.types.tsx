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
