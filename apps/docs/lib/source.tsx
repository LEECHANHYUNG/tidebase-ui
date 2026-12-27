import { loader } from "fumadocs-core/source";
import { pageSchema } from "fumadocs-core/source/schema";
import { defineDocs } from "fumadocs-mdx/macro";

const docs = defineDocs({
  dir: "content/docs",
  docs: {
    // `component` is the name in the code, such as `Button`. It is optional, like the title.
    schema: pageSchema.extend({ component: pageSchema.shape.title }),
  },
});

export const source = loader(docs.toFumadocsSource(), {
  baseUrl: "/",
  pageTree: {
    transformers: [
      {
        file(node, path) {
          const file = path ? this.storage.read(path) : undefined;
          const component = file?.format === "page" ? file.data.component : undefined;
          if (!component) return node;
          return {
            ...node,
            name: (
              <>
                {node.name}
                <code className="code-name">{component}</code>
              </>
            ),
          };
        },
      },
    ],
  },
});
