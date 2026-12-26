import { definePackage } from "@tidebase-ui/build";

export default definePackage({
  cwd: import.meta.dirname,
  entry: { index: "src/index.ts" },
  css: "tokens.css",
});
