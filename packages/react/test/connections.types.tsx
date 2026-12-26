/**
 * Leaving out a connection a menu needs must be a type error. `pnpm typecheck`
 * runs this file: an unused @ts-expect-error is itself an error.
 */

import { Menu, MenuContent, MenuItem, MenuTrigger } from "@tidebase-ui/react/experimental";
import { createPopup, createRovingFocus } from "@tidebase-ui/react/experimental/behaviors";
import { createReactParts } from "../src/create-react-parts.tsx";

const ids = { trigger: "t", content: "c" };
const name = { from: "trigger" } as const;
const items = createRovingFocus({ itemRole: "menuitem" });

createPopup({ role: "menu", ids, name, items });

// @ts-expect-error The role of the content is missing.
createPopup({ ids, name, items });

// @ts-expect-error The trigger and the content are not linked.
createPopup({ role: "menu", name, items });

// @ts-expect-error The link has only one end.
createPopup({ role: "menu", ids: { trigger: "t" }, name, items });

// @ts-expect-error The menu has no accessible name.
createPopup({ role: "menu", ids, items });

// @ts-expect-error There are no items, so no arrow keys and no first focus.
createPopup({ role: "menu", ids, name });

// @ts-expect-error The items have no role.
createRovingFocus({});

// @ts-expect-error A menu cannot hold items of another role.
createPopup({ role: "menu", ids, name, items: createRovingFocus({ itemRole: "option" }) });

// @ts-expect-error The React bridge needs the parts of an assembled behavior.
createReactParts("Menu", () => ({ isOpen: () => false, subscribe: () => () => {} }));

const parts = createReactParts("Menu", () => createPopup({ role: "menu", ids, name, items }));
// @ts-expect-error The menu has no part with this name.
parts.part("button", "button");

export const complete = (
  <Menu>
    <MenuTrigger>Open</MenuTrigger>
    <MenuContent>
      <MenuItem onSelect={() => {}}>Item</MenuItem>
    </MenuContent>
  </Menu>
);

// @ts-expect-error A trigger without content has no name, and neither does its menu.
export const unnamed = <MenuTrigger />;

// @ts-expect-error An item needs an action.
export const inert = <MenuItem>Item</MenuItem>;

// @ts-expect-error The role belongs to the behavior.
export const otherRole = <MenuContent role="dialog">Item</MenuContent>;
