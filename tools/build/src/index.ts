import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { vanillaExtractPlugin } from "@vanilla-extract/rollup-plugin";
import type { TsdownPlugin, UserConfig } from "tsdown";
import { checkPackage } from "./check-package.ts";

/** The oldest browsers we support. ADR 0002 has the reason and the date. */
const BROWSERS = ["chrome125", "edge125", "firefox127", "safari17.5", "ios17.5"];

const LAYER = "tidebase";

export interface PackageOptions {
  /** Folder that holds package.json. */
  cwd: string;
  /** Public files, by the name they get in dist. */
  entry: Record<string, string>;
  /** Name of the one CSS file that every `.css.ts` file ends up in. */
  css: string;
  /** Built CSS of other packages to put first, such as `@tidebase-ui/tokens/tokens.css`. */
  cssBefore?: string[];
}

/** The build that every published package shares. */
export function definePackage({ cwd, entry, css, cssBefore = [] }: PackageOptions): UserConfig {
  return {
    cwd,
    entry,
    // One JavaScript file per source file, so that a product keeps only what it uses.
    unbundle: true,
    platform: "neutral",
    target: BROWSERS,
    dts: true,
    // Nothing from node_modules may end up in dist, such as a second copy of React.
    deps: { onlyBundle: [] },
    // It warns about every "use client". checkPackage() looks at the result instead.
    inputOptions: { checks: { moduleLevelDirective: false } },
    outputOptions: { assetFileNames: "[name][extname]" },
    plugins: [
      vanillaExtractPlugin({
        cwd,
        extract: { name: css },
        // The default depends on NODE_ENV.
        identifiers: "debug",
      }),
      finishCss(cwd, css, cssBefore),
      checkPackage(cwd),
    ],
  };
}

/** Puts every rule in the layer here, so no component can forget to. */
function finishCss(cwd: string, css: string, before: string[]): TsdownPlugin {
  return {
    name: "tidebase:finish-css",
    generateBundle(_options, bundle) {
      const file = bundle[css];
      if (file?.type !== "asset") return;
      const { resolve } = createRequire(join(cwd, "package.json"));
      file.source = [
        ...before.map((name) => readFileSync(resolve(name), "utf8").trimEnd()),
        `@layer ${LAYER} {\n${String(file.source).trimEnd()}\n}`,
        "",
      ].join("\n");
    },
  };
}
