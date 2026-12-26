import { relative } from "node:path";
import { build, type Rolldown } from "vite";

export interface Bundle {
  js: string;
  css: string;
  /** Files with code that made it into `js`, relative to the package. */
  files: string[];
}

/**
 * Bundles a few lines of a product, as its own build would. React is left out.
 * @param cwd The package whose dependencies, and whose own name, the code can import.
 */
export async function bundle(cwd: string, code: string, { minify = false } = {}): Promise<Bundle> {
  const product = `${cwd}/product.js`;
  const { output } = (await build({
    configFile: false,
    root: cwd,
    logLevel: "silent",
    // Vitest sets it to "test", which would keep the warnings for development.
    define: { "process.env.NODE_ENV": '"production"' },
    build: {
      write: false,
      minify,
      cssMinify: minify,
      modulePreload: false,
      rolldownOptions: { input: "product", external: /^react(-dom)?(\/|$)/ },
    },
    plugins: [
      {
        name: "product",
        enforce: "pre",
        resolveId: (id) => (id === "product" ? product : undefined),
        load: (id) => (id === product ? code : undefined),
      },
    ],
  })) as Rolldown.RolldownOutput;
  const chunks = output.filter((it) => it.type === "chunk");
  const css = output.filter((it) => it.type === "asset" && it.fileName.endsWith(".css"));
  return {
    js: chunks
      .map((it) => it.code.replace(/^\/\/.*$/gm, ""))
      .join("\n")
      .trim(),
    css: css.map((it) => String((it as Rolldown.OutputAsset).source)).join("\n"),
    files: chunks
      .flatMap(({ modules }) => Object.entries(modules))
      .filter(([id, { renderedLength }]) => id !== product && renderedLength > 0)
      .map(([id]) => relative(cwd, id))
      .sort(),
  };
}
