import { readFileSync } from "node:fs";
import { packedFiles } from "@tidebase-ui/build/packed-files";
import { build, type Rolldown } from "vite";
import { expect, test } from "vitest";

/** Bundles a few lines of a product, as its own build would. */
async function bundle(code: string) {
  const { output } = (await build({
    configFile: false,
    root: import.meta.dirname,
    logLevel: "silent",
    // Vitest sets it to "test", which would keep the warnings for development.
    define: { "process.env.NODE_ENV": '"production"' },
    build: {
      write: false,
      minify: false,
      modulePreload: false,
      rolldownOptions: { input: "product", external: /^react(-dom)?(\/|$)/ },
    },
    plugins: [
      {
        name: "product",
        enforce: "pre",
        resolveId: (id) => (id === "product" ? `${import.meta.dirname}/product.js` : undefined),
        load: (id) => (id.endsWith("/product.js") ? code : undefined),
      },
    ],
  })) as Rolldown.RolldownOutput;
  const js = output
    .filter((it) => it.type === "chunk")
    .map((it) => it.code.replace(/^\/\/.*$/gm, ""));
  const css = output.filter((it) => it.type === "asset" && it.fileName.endsWith(".css"));
  return {
    js: js.join("\n").trim(),
    css: css.map((it) => String((it as Rolldown.OutputAsset).source)).join("\n"),
  };
}

test("a product gets only the components it uses", async () => {
  const { js, css } = await bundle(`
    import { Button } from "@tidebase-ui/react";
    import { Menu, MenuContent } from "@tidebase-ui/react/experimental";
    console.log(Button);
  `);
  expect(js).toContain("button_root");
  expect(js).not.toContain("menuitem");
  expect(js).not.toContain("showPopover");
  expect(css).toBe("");
});

test("warnings for development are left out", async () => {
  const { js } = await bundle('import { Button } from "@tidebase-ui/react"; console.log(Button);');
  expect(js).not.toContain("does not pass on");
  expect(js).not.toContain("data-tide-render");
});

test("class names do not stay behind when their component is not used", async () => {
  const { js } = await bundle('import { Button } from "@tidebase-ui/react"; console.log("mine");');
  expect(js).toBe('console.log("mine");');
});

test("styles.css survives the build of a product", async () => {
  const { css } = await bundle('import "@tidebase-ui/react/styles.css";');
  expect(css).toContain(".button_root");
  expect(css).toContain("--tide-color-bg-brand-bold:");
});

test("every rule is in the tidebase layer", () => {
  const css = readFileSync(new URL("../dist/styles.css", import.meta.url), "utf8");
  let depth = 0;
  const outside = css.split("\n").filter((line) => {
    const isOutside = depth === 0 && line !== "" && line !== "@layer tidebase {";
    depth += line.split("{").length - line.split("}").length;
    return isOutside;
  });
  expect(outside).toEqual([]);
  expect(depth).toBe(0);
});

test("it can be packed, with the code, types and CSS of every public path", () => {
  const files = packedFiles(new URL("..", import.meta.url).pathname);
  for (const name of ["index", "experimental", "behaviors/index"]) {
    expect(files).toContain(`dist/${name}.js`);
    expect(files).toContain(`dist/${name}.d.ts`);
  }
  expect(files).toContain("dist/styles.css");
  expect(files.filter((name) => !name.startsWith("dist/")).sort()).toEqual([
    "LICENSE",
    "package.json",
  ]);
});
