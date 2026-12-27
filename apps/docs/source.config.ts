import { defineConfig } from "fumadocs-mdx/config";
import { codeThemes } from "./lib/code-themes";

export default defineConfig({
  mdxOptions: {
    rehypeCodeOptions: { themes: codeThemes },
    // Text only. By default the search also finds the tags in an article, such as `<Example>`.
    remarkStructureOptions: { types: ["heading", "paragraph", "blockquote", "table"] },
  },
});
