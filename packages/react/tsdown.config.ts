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
  cssBefore: ["@tidebase-ui/tokens/tokens.css"],
});
