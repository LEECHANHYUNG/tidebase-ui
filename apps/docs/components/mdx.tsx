import defaultComponents from "fumadocs-ui/mdx";
import { Example } from "./example";
import { BothThemes, Columns, ComponentCards, Hero } from "./landing";
import { PropTable } from "./prop-table";
import { SampleScreens } from "./sample-screens";
import { TextStyles, TokenTable } from "./token-table";

/** What an article can use without importing it. */
export const components = {
  ...defaultComponents,
  BothThemes,
  Columns,
  ComponentCards,
  Example,
  Hero,
  PropTable,
  SampleScreens,
  TextStyles,
  TokenTable,
};
