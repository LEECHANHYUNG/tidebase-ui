import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { build } from "tsdown";
import { afterAll, beforeEach, expect, test } from "vitest";
import { definePackage } from "../src/index.ts";

// Inside this package, so that the fixtures find React.
const cwd = join(import.meta.dirname, "../.tmp/fixture");

function write(files: Record<string, string>) {
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(dirname(join(cwd, name)), { recursive: true });
    writeFileSync(join(cwd, name), content);
  }
}

const run = () =>
  build({
    ...definePackage({ cwd, entry: { index: "src/index.ts" }, css: "styles.css" }),
    config: false,
    logLevel: "silent",
  });

const read = (name: string) => readFileSync(join(cwd, "dist", name), "utf8");

const manifest = (fields: object) =>
  JSON.stringify({
    name: "fixture",
    type: "module",
    peerDependencies: { react: "*", "react-dom": "*" },
    ...fields,
  });

/** A package that is right. Each test below breaks one thing. */
const good = {
  "package.json": manifest({ sideEffects: ["**/*.css"] }),
  "tsconfig.json": JSON.stringify({
    extends: "../../../../tsconfig.base.json",
    compilerOptions: { strict: false },
    include: ["src"],
  }),
  "src/index.ts": `
    export { Counter } from "./counter.tsx";
    export { Title } from "./title.tsx";
    export { add } from "./add.ts";
  `,
  "src/counter.tsx": `
    "use client";
    import { useCount } from "./use-count.ts";
    import * as styles from "./counter.css.ts";
    export function Counter() {
      const [count, add] = useCount();
      return <button className={styles.root} onClick={add}>{count}</button>;
    }
  `,
  "src/use-count.ts": `
    import { useState } from "react";
    import { add } from "./add.ts";
    export function useCount() {
      const [count, setCount] = useState(0);
      return [count, () => setCount(add)] as const;
    }
  `,
  "src/counter.css.ts": `
    import { style } from "@vanilla-extract/css";
    export const root = style({ color: "inherit" });
  `,
  "src/title.tsx": "export const Title = ({ onRead, text }) => <h1 title={onRead}>{text}</h1>;",
  "src/add.ts": "export const add = (value: number) => value + 1;",
};

/** A package from someone else. Whether it needs the browser cannot be seen from here. */
const other = {
  "package.json": manifest({ sideEffects: ["**/*.css"], dependencies: { other: "*" } }),
  "node_modules/other/package.json": '{ "name": "other", "type": "module", "main": "index.js" }',
  "node_modules/other/index.js": "export const Chart = () => null;",
};

beforeEach(() => {
  rmSync(cwd, { recursive: true, force: true });
  write(good);
});
afterAll(() => rmSync(cwd, { recursive: true, force: true }));

test("writes one JavaScript file per source file and one CSS file in the layer", async () => {
  await run();
  const written = readdirSync(join(cwd, "dist")).sort();
  // Real packages write these too, in the same go. They must not get in the way of the check.
  expect(written).toContain("counter.d.ts");
  expect(written.filter((name) => !name.endsWith(".d.ts"))).toEqual([
    "add.js",
    "counter.css.js",
    "counter.js",
    "index.js",
    "styles.css",
    "title.js",
    "use-count.js",
  ]);
  expect(read("counter.js")).toMatch(/^"use client";/);
  for (const name of ["index.js", "title.js", "use-count.js", "add.js"]) {
    expect(read(name)).not.toContain("use client");
  }
  expect(read("styles.css")).toMatch(/^@layer tidebase \{\n\.counter_root__\w+ \{/);
});

test("puts the CSS of other packages first", async () => {
  write({
    "node_modules/other/package.json": '{ "name": "other" }',
    "node_modules/other/other.css": "@layer tidebase { :root { --tide-a: 1px; } }\n",
  });
  const config = definePackage({
    cwd,
    entry: { index: "src/index.ts" },
    css: "styles.css",
    cssBefore: ["other/other.css"],
  });
  await build({ ...config, config: false, logLevel: "silent" });
  expect(read("styles.css")).toMatch(
    /^@layer tidebase \{ :root [^\n]+\n@layer tidebase \{\n\.counter_root/,
  );
});

test.each<[string, Record<string, string>, RegExp]>([
  [
    '"use client" is missing where a hook is used',
    { "src/counter.tsx": good["src/counter.tsx"].replace('"use client";', "") },
    /use-count\.js uses useState, so it or a file that imports it needs "use client"/,
  ],
  [
    '"use client" is missing where an event handler is set',
    { "src/title.tsx": "export const Title = () => <h1 onClick={() => {}}>Title</h1>;" },
    /title\.js uses onClick/,
  ],
  [
    '"use client" is missing where a hook is used through the whole of React',
    {
      "src/title.tsx": `
        import * as React from "react";
        export const Title = () => <h1>{React.useState(0)[0]}</h1>;
      `,
    },
    /title\.js uses useState/,
  ],
  [
    '"use client" is missing where a hook of React DOM is used',
    {
      "src/title.tsx": `
        import { useFormStatus } from "react-dom";
        export const Title = () => <h1>{String(useFormStatus().pending)}</h1>;
      `,
    },
    /title\.js uses useFormStatus/,
  ],
  [
    '"use client" is missing where a portal is used through the whole of React DOM',
    {
      "src/title.tsx": `
        import * as ReactDOM from "react-dom";
        export const Title = ({ to }) => ReactDOM.createPortal(<h1>Title</h1>, to);
      `,
    },
    /title\.js uses createPortal/,
  ],
  [
    '"use client" is on a component without anything client-only',
    { "src/title.tsx": '"use client"; export const Title = () => <h1>Title</h1>;' },
    /title\.js does not need "use client": nothing in it is client-only/,
  ],
  [
    '"use client" is on a component that only has styles',
    {
      "src/title.tsx": `
        "use client";
        import * as styles from "./counter.css.ts";
        export const Title = () => <h1 className={styles.root}>Title</h1>;
      `,
    },
    /title\.js does not need "use client": nothing in it is client-only/,
  ],
  [
    '"use client" is on a plain function',
    { "src/add.ts": `"use client"; ${good["src/add.ts"]}` },
    /add\.js does not need "use client": nothing in it is client-only/,
  ],
  [
    '"use client" is on a file that only client files import',
    { "src/use-count.ts": `"use client"; ${good["src/use-count.ts"]}` },
    /use-count\.js does not need "use client": only client files import it/,
  ],
  [
    '"use client" is on a component that uses React DOM for what also works on the server',
    {
      "src/title.tsx": `
        "use client";
        import { preload } from "react-dom";
        export const Title = () => (preload("/a.css", { as: "style" }), <h1>Title</h1>);
      `,
    },
    /title\.js does not need "use client": nothing in it is client-only/,
  ],
  [
    '"use client" is on the public file, and every client file has its own',
    { "src/index.ts": `"use client"; ${good["src/index.ts"]}` },
    /index\.js does not need "use client": nothing in it is client-only/,
  ],
  [
    '"use client" is on a file with another package that only client files import',
    {
      ...other,
      "src/use-count.ts": `"use client"; import "other"; ${good["src/use-count.ts"]}`,
    },
    /use-count\.js does not need "use client": only client files import it/,
  ],
  ["`sideEffects` is missing", { "package.json": manifest({}) }, /needs a `sideEffects` list/],
  [
    "`sideEffects` is false",
    { "package.json": manifest({ sideEffects: false }) },
    /needs a `sideEffects` list/,
  ],
  [
    "`sideEffects` leaves out the CSS",
    { "package.json": manifest({ sideEffects: ["./other.css"] }) },
    /leaves out dist\/styles\.css/,
  ],
  [
    "`sideEffects` lists JavaScript made from styles",
    { "package.json": manifest({ sideEffects: ["*.css", "*.css.js"] }) },
    /must not list dist\/counter\.css\.js/,
  ],
  [
    "React is not declared, so it would be copied into dist",
    { "package.json": manifest({ sideEffects: ["**/*.css"], peerDependencies: {} }) },
    /react/,
  ],
  [
    "JavaScript imports CSS",
    {
      "package.json": manifest({ sideEffects: ["**/*.css"], dependencies: { other: "*" } }),
      "src/add.ts": `import "other/other.css"; ${good["src/add.ts"]}`,
    },
    /add\.js imports CSS/,
  ],
])("the build fails when %s", async (_name, change, message) => {
  write(change);
  await expect(run()).rejects.toThrow(message);
});

test.each<[string, Record<string, string>]>([
  [
    "a hook of React DOM",
    {
      "src/title.tsx": `
        "use client";
        import { useFormStatus } from "react-dom";
        export const Title = () => <h1>{String(useFormStatus().pending)}</h1>;
      `,
    },
  ],
  [
    "a portal",
    {
      "src/title.tsx": `
        "use client";
        import { createPortal } from "react-dom";
        export const Title = ({ to }) => createPortal(<h1>Title</h1>, to);
      `,
    },
  ],
  [
    "a component of another package",
    {
      ...other,
      "src/title.tsx": `
        "use client";
        import { Chart } from "other";
        export const Title = () => <Chart />;
      `,
    },
  ],
  [
    "a component of another package, through a file without a mark of its own",
    {
      ...other,
      "src/title.tsx": `
        "use client";
        import { Wrapped } from "./wrapped.tsx";
        export const Title = () => <Wrapped />;
      `,
      "src/wrapped.tsx": `
        import { Chart } from "other";
        export const Wrapped = () => <Chart />;
      `,
    },
  ],
])('"use client" may stay on a file whose only reason is %s', async (_name, change) => {
  write(change);
  await run();
  expect(read("title.js")).toMatch(/^"use client";/);
});
