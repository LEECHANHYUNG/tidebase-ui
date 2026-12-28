import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { readProps } from "../lib/props";

const file = (name: string) => join(import.meta.dirname, "../../../packages/react/src", name);
const namesOf = async (component: string) => (await readProps(component)).map(({ name }) => name);

test("a table has what tidebase declares, and nothing that comes from HTML", async () => {
  expect((await namesOf("Button")).sort()).toEqual(
    // Every new prop of the button has to show up here.
    "disabled pending pendingLabel ref render size tone type variant".split(" "),
  );
});

test("the icon button also shows what it gets from the button, but not what it leaves out", async () => {
  const button = await namesOf("Button");
  const iconButton = await namesOf("IconButton");
  expect(iconButton).toEqual(expect.arrayContaining(button.filter((name) => name !== "size")));
  expect(iconButton).not.toContain("size");
  // It takes `label` in place of these.
  expect(iconButton.filter((name) => name.startsWith("aria-"))).toEqual([]);
  // What has to be there comes first.
  expect(iconButton.slice(0, 2).sort()).toEqual(["children", "label"]);
});

test("a type, a default and a description are read as they are in the code", async () => {
  const props = await readProps("Button");
  expect(props.find(({ name }) => name === "tone")).toEqual({
    name: "tone",
    type: '"brand" | "danger" | "neutral"',
    isRequired: false,
    description: "What it means. `danger` is for actions that destroy something.",
    default: '"brand"',
  });
  expect(props.find(({ name }) => name === "render")?.type).toBe("ReactElement");
});

test("a function that only one form of the props requires is listed once", async () => {
  const props = await readProps("MenuItem");
  expect(props.find(({ name }) => name === "onSelect")).toMatchObject({
    type: "(() => void)",
    isRequired: false,
  });
});

test("a change in the code changes the table", async () => {
  const path = file("button.tsx");
  const before = readFileSync(path, "utf8");
  const content = before
    .replace("Takes the button out of use", "Turns the button off")
    .replace('tone?: "neutral" |', 'tone?: "neutral" | "info" |')
    .replace('@default "brand"', '@default "info"')
    .replace("  pending?: boolean;", "  pending?: boolean;\n  /** New. */\n  added: number;");
  const props = await readProps("Button", { path, content });
  const prop = (name: string) => props.find((it) => it.name === name);
  expect(prop("disabled")?.description).toMatch(/^Turns the button off/);
  expect(prop("tone")).toMatchObject({ default: '"info"' });
  expect(prop("tone")?.type).toContain('"info"');
  expect(prop("added")).toMatchObject({ type: "number", isRequired: true, description: "New." });
});

test("a component that does not exist is an error, not an empty table", async () => {
  await expect(readProps("Slider")).rejects.toThrow("No public file exports SliderProps.");
});
