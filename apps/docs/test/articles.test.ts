import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import * as stable from "@tidebase-ui/react";
import * as experimental from "@tidebase-ui/react/experimental";
import { expect, test } from "vitest";
import { readProps } from "../lib/props";

const app = join(import.meta.dirname, "..");
const articles = globSync("content/docs/**/*.mdx", { cwd: app })
  .map((name) => readFileSync(join(app, name), "utf8"))
  .join("\n");
const all = (pattern: RegExp) => [...articles.matchAll(pattern)].map((match) => match[1]!);
const tables = all(/<PropTable component="(\w+)"/g);
const shown = all(/<Example name="([^"]+)"/g);

/** Trials of ticket 2. Ticket 17 writes the article about the menu and empties this list. */
const WITHOUT_ARTICLE = [
  "Menu",
  "MenuCheckboxItem",
  "MenuContent",
  "MenuEmpty",
  "MenuGroup",
  "MenuItem",
  "MenuRadioGroup",
  "MenuRadioItem",
  "MenuSeparator",
  "MenuSub",
  "MenuSubTrigger",
  "MenuTrigger",
];

const components = Object.keys({ ...stable, ...experimental }).filter((name) =>
  /^[A-Z]/.test(name),
);

test("every public component has a table of props in an article", () => {
  const missing = components.filter((name) => !tables.includes(name));
  expect(missing.sort()).toEqual(WITHOUT_ARTICLE);
});

test("every table is about a public component, and every prop in it is explained", async () => {
  expect(components).toEqual(expect.arrayContaining(tables));
  for (const component of tables) {
    for (const { name, description } of await readProps(component)) {
      expect(description, `${component} ${name}`).not.toBe("");
    }
  }
});

test("every example is in an article and on the page that has only styles.css", () => {
  const files = globSync("examples/*/*.tsx", { cwd: app }).map((name) =>
    name.replace(/^examples\/|\.tsx$/g, ""),
  );
  const index = readFileSync(join(app, "examples/index.ts"), "utf8");
  expect(files.filter((name) => !index.includes(`"${name}": `))).toEqual([]);
  expect(files.filter((name) => !shown.includes(name))).toEqual([]);
});
