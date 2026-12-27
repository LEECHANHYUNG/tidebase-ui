import defaultComponents from "fumadocs-ui/mdx";
import { Example } from "./example";
import { ComponentCards, Hero, Points } from "./intro";
import { PropTable } from "./prop-table";
import { TextStyles, TokenTable } from "./token-table";

/** What an article can use without importing it. */
export const components = {
  ...defaultComponents,
  ComponentCards,
  Example,
  Hero,
  Points,
  PropTable,
  TextStyles,
  TokenTable,
};
