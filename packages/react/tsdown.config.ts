import { definePackage } from "@tidebase-ui/build";

export default definePackage({
  cwd: import.meta.dirname,
  entry: {
    experimental: "src/experimental.ts",
    "behaviors/index": "src/behaviors/index.ts",
  },
  css: "styles.css",
  cssBefore: ["@tidebase-ui/tokens/tokens.css"],
});
