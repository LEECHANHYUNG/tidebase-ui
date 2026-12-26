import defaultComponents from "fumadocs-ui/mdx";
import { Example } from "./example";
import { PropTable } from "./prop-table";
import { TokenTable } from "./token-table";

/** What an article can use without importing it. */
export const components = { ...defaultComponents, Example, PropTable, TokenTable };
