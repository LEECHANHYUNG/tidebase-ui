import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { formatSizes, measurePackage } from "../src/size.ts";
import { createWorkspace, repository, type Workspace } from "./workspace.ts";

const folder = "packages/react";
let workspace: Workspace;

/** Small components at the real public addresses of @tidebase-ui/react. */
const source = {
  "index.ts": 'export { Button } from "./button.tsx";',
  "experimental.ts": 'export { Menu, MenuItem } from "./menu.tsx";',
  "button.tsx": `
    import { useId } from "react";
    import { root } from "./button.css.ts";
    export const Button = () => <button type="button" className={root} id={useId()} />;
  `,
  "button.css.ts": `
    import { style } from "@vanilla-extract/css";
    export const root = style({ color: "inherit" });
  `,
  "menu.tsx": `
    export const Menu = () => <div>menu</div>;
    export const MenuItem = () => <div>item</div>;
  `,
  "behaviors/index.ts": 'export { createPopup } from "./create-popup.ts";',
  "behaviors/create-popup.ts": "export const createPopup = () => 1;",
  "behaviors/react.ts": 'export { createReactParts } from "../create-react-parts.tsx";',
  "create-react-parts.tsx": "export const createReactParts = () => 1;",
  "card.tsx": "export const Card = () => <div>card</div>;",
};

beforeEach(() => {
  workspace = createWorkspace();
  workspace.install(folder);
  workspace.write(
    `${folder}/tsconfig.json`,
    '{ "extends": "../../tsconfig.base.json", "include": ["src"] }',
  );
  workspace.write(
    `${folder}/tsdown.config.ts`,
    `
      import { definePackage } from "@tidebase-ui/build";
      export default definePackage({
        cwd: import.meta.dirname,
        entry: {
          index: "src/index.ts",
          experimental: "src/experimental.ts",
          "behaviors/index": "src/behaviors/index.ts",
          "behaviors/react": "src/behaviors/react.ts",
        },
        css: "styles.css",
      });
    `,
  );
});
afterEach(() => workspace.dispose());

/** Runs the real build, because it writes public files in another shape than their source. */
function build(changes: Record<string, string> = {}) {
  for (const [name, code] of Object.entries({ ...source, ...changes })) {
    workspace.write(`${folder}/src/${name}`, code);
  }
  workspace.run(
    join(repository, folder, "node_modules/.bin/tsdown"),
    "--config",
    `${folder}/tsdown.config.ts`,
  );
}

const measure = () => measurePackage(workspace.path(folder));
const names = async () => (await measure()).map(({ name }) => name);

test("one row for each component with all of its parts, one for the CSS, none for behaviors", async () => {
  build();
  expect(await names()).toEqual(["Button", "Menu, MenuItem", "styles.css"]);
});

test.each<[string, Record<string, string>, string[]]>([
  [
    "index has a second component",
    { "index.ts": `${source["index.ts"]} export { Card } from "./card.tsx";` },
    ["Button", "Card", "Menu, MenuItem", "styles.css"],
  ],
  [
    "experimental has a second component",
    { "experimental.ts": `${source["experimental.ts"]} export { Card } from "./card.tsx";` },
    ["Button", "Card", "Menu, MenuItem", "styles.css"],
  ],
  [
    "one public file has a component with parts next to simple ones",
    {
      "index.ts": `${source["index.ts"]} ${source["experimental.ts"]}`,
      "experimental.ts": 'export { Card } from "./card.tsx";',
    },
    ["Button", "Menu, MenuItem", "Card", "styles.css"],
  ],
  [
    "components have another name outside than inside",
    {
      "index.ts": `
        export { Button as Action } from "./button.tsx";
        export { default as Card, Inner as CardTitle } from "./card.tsx";
        export { Card as Tile } from "./tile.tsx";
      `,
      "card.tsx": `
        const Card = () => <div>card</div>;
        export default Card;
        export const Inner = () => <h2>title</h2>;
      `,
      "tile.tsx": "export const Card = () => <div>tile</div>;",
    },
    ["Action", "Card, CardTitle", "Tile", "Menu, MenuItem", "styles.css"],
  ],
  [
    "the only component of a public file has another name outside",
    { "index.ts": 'export { Button as Action } from "./button.tsx";' },
    ["Action", "Menu, MenuItem", "styles.css"],
  ],
  [
    "a public file passes on everything of a file",
    { "index.ts": `export * from "./button.tsx"; export * from "./card.tsx";` },
    ["Button", "Card", "Menu, MenuItem", "styles.css"],
  ],
])("still one row for each component when %s", async (_name, changes, rows) => {
  build(changes);
  expect(await names()).toEqual(rows);
});

test("only the size of the component that grew changes, and React does not count", async () => {
  const index = `${source["index.ts"]} export { Card } from "./card.tsx";`;
  build({ "index.ts": index });
  const before = await measure();
  build({
    "index.ts": index,
    "button.tsx": source["button.tsx"].replace("/>", `title="${"0123456789".repeat(100)}" />`),
  });
  const after = await measure();
  expect(after[0]!.minified - before[0]!.minified).toBeGreaterThan(1000);
  expect(after.slice(1)).toEqual(before.slice(1));
  expect(before[0]!.minified).toBeLessThan(300);
  expect(formatSizes(after)).toMatch(/\| `Button` \| 1\.\d\d kB \| 0\.\d\d kB \|/);
});

test.each<[string, Record<string, string>, string]>([
  [
    "makes something itself",
    { "index.ts": 'export { Card } from "./card.tsx"; export const title = () => 1;' },
    "cannot be told apart",
  ],
  ["passes on another package", { "index.ts": 'export * from "react";' }, "cannot be told apart"],
  ["exports nothing", { "index.ts": "export {};" }, "exports no component"],
])("it fails when a public file %s", async (_name, changes, message) => {
  build(changes);
  await expect(measure()).rejects.toThrow(message);
});

test.each([
  ["a file is missing", "menu.js", undefined],
  ["a component is missing", "menu.js", "export const Menu = 1;"],
  ["the CSS is empty", "styles.css", ""],
])("it fails when dist is damaged: %s", async (_name, file, content) => {
  build();
  if (content === undefined) workspace.remove(`${folder}/dist/${file}`);
  else workspace.write(`${folder}/dist/${file}`, content);
  await expect(measure()).rejects.toThrow();
});
