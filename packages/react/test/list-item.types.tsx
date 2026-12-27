/**
 * Mistakes that must be type errors. `pnpm typecheck` runs this file: an unused
 * @ts-expect-error is itself an error.
 */

import { Badge, Card, CardTitle, ListItem } from "@tidebase-ui/react";

const icon = <svg />;

export const expense = (
  <ListItem amount={8500} amountSign="minus">
    Lunch
  </ListItem>
);

export const plain = <ListItem startIcon={icon}>Lunch</ListItem>;

// @ts-expect-error Nobody could tell whether the money went out or came in.
export const unsigned = <ListItem amount={8500}>Lunch</ListItem>;

export const unsure = (sign?: "minus" | "plus") => (
  // @ts-expect-error A sign that may be missing is not enough.
  <ListItem amount={8500} amountSign={sign}>
    Lunch
  </ListItem>
);

// @ts-expect-error A sign alone shows nothing.
export const signOnly = <ListItem amountSign="minus">Lunch</ListItem>;

export const written = (
  // @ts-expect-error A text could come without a sign.
  <ListItem amount="8,500원" amountSign="minus">
    Lunch
  </ListItem>
);

// @ts-expect-error The title is missing.
export const untitled = <ListItem startIcon={icon} />;

export const sixth = (
  // @ts-expect-error There are five categories.
  <ListItem startIcon={icon} category={6}>
    Lunch
  </ListItem>
);

// @ts-expect-error A color and an icon say nothing by themselves.
export const silent = <Badge tone="danger" startIcon={icon} />;

// @ts-expect-error A color has to mean something.
export const colored = <Badge tone="purple">New</Badge>;

// @ts-expect-error There is nothing on it.
export const empty = <Card />;

export const titled = <CardTitle render={<h3>Today</h3>} />;
