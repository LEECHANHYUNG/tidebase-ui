/**
 * Leaving out a connection a component needs must be a type error. `pnpm typecheck`
 * runs this file: an unused @ts-expect-error is itself an error.
 */

import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuEmpty,
  MenuGroup,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSub,
  MenuSubTrigger,
  MenuTrigger,
} from "@tidebase-ui/react/experimental";
import {
  createPopup,
  createRovingFocus,
  createSelection,
  createTypeahead,
  type Part,
  type PopupOptions,
} from "@tidebase-ui/react/experimental/behaviors";
import { createReactParts } from "@tidebase-ui/react/experimental/behaviors/react";
import { createRef } from "react";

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

const popup = createPopup({ role: "menu", ids, name, items, open: true, controlled: true });
const sub = createPopup({ role: "menu", ids, name, items, parent: popup });
createPopup({ role: "menu", ids, name, items, parent: sub });

// @ts-expect-error A submenu belongs to a menu, not to its options.
createPopup({ role: "menu", ids, name, items, parent: { role: "menu" } });

// @ts-expect-error Only the user can press outside.
popup.open("outside-press");

// @ts-expect-error An item is one of these, or a plain one.
popup.parts.item.attributes({ type: "switch" });

/** A function of a product that hands on whatever it gets. */
export const openAtOnce = (options: PopupOptions) => createPopup(options).open();

const anchor = createRef<HTMLAnchorElement>();
const div = createRef<HTMLDivElement>();
export const refs = (
  <>
    <MenuItem ref={anchor} render={<a href="/settings">Settings</a>} />
    <MenuItem ref={div} onSelect={() => {}}>
      Copy
    </MenuItem>
    {/* @ts-expect-error Without `render` it is a <div>. */}
    <MenuItem ref={anchor} onSelect={() => {}}>
      Copy
    </MenuItem>
  </>
);

const find = { items: () => [""], textOf: (it: string) => it, current: () => "" };
createTypeahead({ ...find, onMatch: () => {} });

// @ts-expect-error Nothing happens with what it finds.
createTypeahead(find);

// @ts-expect-error The items have no role.
createRovingFocus({});

// @ts-expect-error A menu cannot hold items of another role.
createPopup({ role: "menu", ids, name, items: createRovingFocus({ itemRole: "option" }) });

// @ts-expect-error The React bridge needs the parts of an assembled behavior.
createReactParts("Menu", () => ({ isOpen: () => false, subscribe: () => () => {} }));

const parts = createReactParts("Menu", () => createPopup({ role: "menu", ids, name, items }));
// @ts-expect-error The menu has no part with this name.
parts.part("button", "button");

const radios = createRovingFocus({ itemRole: "radio", keys: "both" });
const label = { label: "Letters" };

createSelection({ role: "radiogroup", name: label, value: "a", items: radios });
createSelection({ role: "group", name: { from: "element" }, value: ["a"] });

// @ts-expect-error The role of the group is missing.
createSelection({ name: label, value: "a", items: radios });

// @ts-expect-error The group has no accessible name.
createSelection({ role: "radiogroup", value: "a", items: radios });

// @ts-expect-error One radio is always chosen.
createSelection({ role: "radiogroup", name: label, items: radios });

// @ts-expect-error There are no items, so no arrow keys.
createSelection({ role: "radiogroup", name: label, value: "a" });

// @ts-expect-error A radiogroup cannot hold items of another role.
createSelection({ role: "radiogroup", name: label, value: "a", items });

// @ts-expect-error Only one radio can be chosen.
createSelection({ role: "radiogroup", name: label, value: ["a"], items: radios });

// @ts-expect-error Several buttons can be on.
createSelection({ role: "group", name: label, value: "a" });

// @ts-expect-error Buttons that are on or off have no arrow keys.
createSelection({ role: "group", name: label, value: [], items: radios });

// @ts-expect-error Buttons that are on or off cannot be read-only.
createSelection({ role: "group", name: label, value: [], readOnly: true });

// @ts-expect-error Nothing tells this item from the others, so Tab would not find it.
radios.item.attributes();

const letters = createReactParts("Letters", (_id, value: string) =>
  createSelection({ role: "radiogroup", name: label, value, items: radios }),
);
const Letter = letters.part("item", "button");

export const assembled = (
  <letters.Root options="a">
    <Letter options={{ value: "a" }}>A</Letter>
  </letters.Root>
);

// @ts-expect-error The Root has to be told what the recipe asks for.
export const unset = <letters.Root>A</letters.Root>;

// @ts-expect-error The item has no value.
export const valueless = <Letter>A</Letter>;

// @ts-expect-error Whether it is checked belongs to the behavior.
export const wrong = <Letter options={{ value: "a" }} role="checkbox" />;

// @ts-expect-error The same, for a name that TypeScript does not look at by itself.
export const wrongState = <Letter options={{ value: "a" }} aria-checked={false} />;

/** Only what a part writes itself is taken. */
export const free = <Letter options={{ value: "a" }} id="mine" aria-label="A" />;

const tabs = createRovingFocus({ itemRole: "tab" });
const own = createReactParts("Tabs", () => ({
  parts: {
    list: {
      attributes: () => ({ role: "tablist" }),
      mount: (element: HTMLElement) => tabs.mountContainer(element),
    },
    // Does not say what it writes, so it could be anything.
    unknown: {} as Part,
  },
  subscribe: tabs.subscribe,
}));
const [List, Unknown] = [own.part("list", "div"), own.part("unknown", "div")];
export const named = <List id="mine" hidden aria-label="Views" />;
export const guarded = <Unknown aria-label="Views" />;

// @ts-expect-error The part has a role already.
export const roles = <List role="menu" />;

// @ts-expect-error It may write an `id` of its own.
export const identified = <Unknown id="mine" />;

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

export const anchored = (
  <MenuItem id="mine" onSelect={() => {}}>
    Item
  </MenuItem>
);

// @ts-expect-error The trigger is found by its `id`.
export const moved = <MenuTrigger id="mine">Open</MenuTrigger>;

// @ts-expect-error The role belongs to the behavior.
export const otherRole = <MenuContent role="dialog">Item</MenuContent>;

const action = <MenuItem onSelect={() => {}}>Item</MenuItem>;
const link = <a href="#item">Item</a>;

/** Any way to keep it, and every kind of item. */
export const whole = (
  <Menu open onOpenChange={(open: boolean) => open}>
    <MenuTrigger render={<button />}>Open</MenuTrigger>
    <MenuContent aria-label="Items" className="mine">
      <MenuItem render={link} />
      <MenuCheckboxItem checked>On</MenuCheckboxItem>
      <MenuRadioGroup label="Order" value="a">
        <MenuRadioItem value="a">A</MenuRadioItem>
      </MenuRadioGroup>
      <MenuSub>
        <MenuSubTrigger>More</MenuSubTrigger>
        <MenuContent />
      </MenuSub>
    </MenuContent>
  </Menu>
);

export const both = (
  // @ts-expect-error Either the product keeps it, or the menu.
  <Menu open defaultOpen>
    {action}
  </Menu>
);

export const bothOn = (
  // @ts-expect-error The same for what is on.
  <MenuCheckboxItem checked defaultChecked>
    On
  </MenuCheckboxItem>
);

export const bothChosen = (
  // @ts-expect-error The same for what is chosen.
  <MenuRadioGroup value="a" defaultValue="a">
    {action}
  </MenuRadioGroup>
);

// @ts-expect-error Nothing tells it from the others.
export const nameless = <MenuRadioItem>A</MenuRadioItem>;

// @ts-expect-error Without a title a line between the items is enough.
export const untitled = <MenuGroup>{action}</MenuGroup>;

// @ts-expect-error An empty menu has to say so.
export const silent = <MenuEmpty />;

// @ts-expect-error A submenu needs something to open it with, and a name.
export const closed = <MenuSubTrigger />;

export const lies = (
  // @ts-expect-error It is on or off, and the behavior says which.
  <MenuItem aria-checked onSelect={() => {}}>
    Item
  </MenuItem>
);
