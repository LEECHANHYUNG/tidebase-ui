/**
 * A button that shows only an icon needs a name. Leaving it out must be a type error.
 * `pnpm typecheck` runs this file: an unused @ts-expect-error is itself an error.
 */

import { Icon, IconButton, toTheme, useTheme } from "@tidebase-ui/react";
import type { HTMLAttributes } from "react";

const icon = <svg />;

export const named = <IconButton label="Add">{icon}</IconButton>;

// @ts-expect-error The name is missing.
export const unnamed = <IconButton>{icon}</IconButton>;

// @ts-expect-error A name that may be missing is not enough.
export const maybeNamed = (label?: string) => <IconButton label={label}>{icon}</IconButton>;

// @ts-expect-error There is one way to name it.
export const otherName = <IconButton aria-label="Add">{icon}</IconButton>;

export const twoNames = (
  // @ts-expect-error With a name already, this one would do nothing.
  <IconButton label="Add" aria-label="Plus">
    {icon}
  </IconButton>
);

export const nameFromElsewhere = (
  // @ts-expect-error This would win over the name.
  <IconButton label="Add" aria-labelledby="id">
    {icon}
  </IconButton>
);

// @ts-expect-error The icon is missing.
export const empty = <IconButton label="Add" />;

// @ts-expect-error A link needs a name just as much.
export const link = <IconButton render={<a href="/add" />}>{icon}</IconButton>;

export const decoration = <Icon>{icon}</Icon>;

export const image = <Icon label="Food">{icon}</Icon>;

// @ts-expect-error Screen readers would not hear it: only `label` makes the icon an image.
export const unheard = <Icon aria-label="Food">{icon}</Icon>;

// @ts-expect-error The same.
export const unheardFromElsewhere = <Icon aria-labelledby="heading">{icon}</Icon>;

// @ts-expect-error Neither do they come in with the props of another element.
export const passedOn = (props: HTMLAttributes<HTMLSpanElement>) => <Icon {...props}>{icon}</Icon>;

// @ts-expect-error A color has to mean something.
export const colored = <Icon tone="purple">{icon}</Icon>;

export const fromCookie = () => useTheme(toTheme(undefined));

// @ts-expect-error A cookie can hold anything, so it has to go through toTheme().
export const unchecked = (cookie: string | undefined) => useTheme(cookie);
