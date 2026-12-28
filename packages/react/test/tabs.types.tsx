/**
 * What `<Tabs>` and `<BottomTabs>` cannot do without must be a type error. `pnpm typecheck`
 * runs this file: an unused @ts-expect-error is itself an error.
 */

import { BottomTabs, BottomTabsItem, Tabs, TabsList, TabsPanel, TabsTab } from "@tidebase-ui/react";
import {
  createRovingFocus,
  createSelection,
  createTabPanels,
  type TabSelection,
} from "@tidebase-ui/react/experimental/behaviors";
import { createReactParts } from "@tidebase-ui/react/experimental/behaviors/react";

const items = createRovingFocus({ itemRole: "tab", keys: "horizontal" });
const panels = createTabPanels({ ids: { item: "t", panel: "p" } });
const name = { label: "Views" };

export const complete: TabSelection = createSelection({
  role: "tablist",
  name,
  panels,
  items,
  value: "a",
});

// @ts-expect-error The list has no accessible name.
createSelection({ role: "tablist", panels, items, value: "a" });

// @ts-expect-error Tabs and panels are not linked.
createSelection({ role: "tablist", name, items, value: "a" });

// @ts-expect-error The link has only one end.
createTabPanels({ ids: { item: "t" } });

// @ts-expect-error There are no items, so no arrow keys.
createSelection({ role: "tablist", name, panels, value: "a" });

const radios = createRovingFocus({ itemRole: "radio" });
// @ts-expect-error A list of tabs cannot hold items of another role.
createSelection({ role: "tablist", name, panels, items: radios, value: "a" });

// @ts-expect-error Always one of them, so never a list.
createSelection({ role: "tablist", name, panels, items, value: ["a"] });

// @ts-expect-error Radios have no panels.
createSelection({ role: "radiogroup", name, panels, items: radios, value: "a" });

// @ts-expect-error Nobody can take the whole list out of use.
complete.update({ disabled: true });

const parts = createReactParts("Views", () => complete);
export function Link() {
  const part = parts.usePart("item", { value: "a", tag: "a" });
  // @ts-expect-error A tab says `aria-selected`.
  part["aria-checked"];
  return (
    <a href="#a" {...part}>
      {part.tabIndex === 0 ? part.id : part["aria-selected"]}
    </a>
  );
}
/** As the docs say: all of it goes on the tag. */
export const Tag = () => (
  <button {...parts.usePart("item", { value: "a" })}>
    <div {...parts.usePart("panel", { value: "a" })} />
  </button>
);
// @ts-expect-error Nobody can tell which tab this is.
export const nameless = () => parts.usePart("item", {});

const list = <TabsList aria-label="Views">{null}</TabsList>;
export const held = [
  <Tabs key="0" value="a">
    {list}
  </Tabs>,
  <Tabs key="1" defaultValue="a" orientation="vertical" activation="manual">
    {list}
  </Tabs>,
];

// @ts-expect-error One tab is always chosen, so it has to be said which.
export const unchosen = <Tabs>{list}</Tabs>;

export const both = (
  // @ts-expect-error Either the product keeps the value or the component does.
  <Tabs value="a" defaultValue="b">
    {list}
  </Tabs>
);

// @ts-expect-error Its panel is found by the value.
export const valueless = <TabsTab>A</TabsTab>;

// @ts-expect-error Its tab is found by the value.
export const ownerless = <TabsPanel>A</TabsPanel>;

export const roleless = (
  // @ts-expect-error The role belongs to the component.
  <TabsTab value="a" role="button">
    A
  </TabsTab>
);

export const selected = (
  // @ts-expect-error `value` of <Tabs> says so.
  <TabsTab value="a" aria-selected>
    A
  </TabsTab>
);

export const moved = (
  // @ts-expect-error The panel points at the `id`.
  <TabsTab value="a" id="mine">
    A
  </TabsTab>
);

// @ts-expect-error `value` of <Tabs> says so.
export const hidden = <TabsPanel value="a" hidden />;

const link = <a href="#a" />;
export const bottom = (
  <BottomTabs aria-label="Screens">
    <BottomTabsItem icon={<svg />} render={link} current>
      A
    </BottomTabsItem>
  </BottomTabs>
);

// @ts-expect-error It is always a link.
export const linkless = <BottomTabsItem icon={<svg />}>A</BottomTabsItem>;

// @ts-expect-error It always has an icon.
export const iconless = <BottomTabsItem render={link}>A</BottomTabsItem>;

export const twice = (
  // @ts-expect-error `current` writes it.
  <BottomTabsItem icon={<svg />} render={link} aria-current="page">
    A
  </BottomTabsItem>
);
