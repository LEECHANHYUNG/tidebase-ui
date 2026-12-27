import { ServerCodeBlock } from "fumadocs-ui/components/codeblock.rsc";
import { type ExampleName, examples } from "@/examples";
import { codeThemes } from "@/lib/code-themes";
import { readExample } from "@/lib/example-code";

interface Hast {
  type: string;
  value?: string;
  children?: Hast[];
}
const textOf = ({ value, children }: Hast): string => value ?? children?.map(textOf).join("") ?? "";

const look = {
  lang: "tsx",
  themes: codeThemes,
  codeblock: { className: "rounded-none border-0" },
};

/**
 * Several tags in a row are no valid code, and get the wrong colors. So they are colored inside
 * of a fragment, and its two lines are taken out again.
 */
const Tags = ({ imports, jsx }: { imports: string | undefined; jsx: string }) => (
  <ServerCodeBlock
    {...look}
    code={`${imports ? `${imports}\n\n` : ""}<>\n${jsx}\n</>`}
    transformers={[
      {
        code(code) {
          const lines = code.children.filter((it) => it.type === "element");
          code.children = lines
            .filter((line) => !/^<\/?>$/.test(textOf(line)))
            .flatMap((line, index) => (index ? [{ type: "text", value: "\n" }, line] : [line]));
        },
      },
    ]}
  />
);

/**
 * Shows an example at work, and the JSX that draws it. The rest of its file unfolds.
 * @param withImports Also shows what to import. For the first example of an article.
 */
export function Example({ name, withImports }: { name: ExampleName; withImports?: boolean }) {
  const Content = examples[name];
  const { whole, imports, jsx } = readExample(name);
  return (
    // `not-prose` keeps the styles for links and images in an article out.
    <div className="demo not-prose">
      <div className="example" data-example={name}>
        <Content />
      </div>
      {jsx ? (
        <>
          <Tags imports={withImports ? imports : undefined} jsx={jsx} />
          <details>
            <summary>전체 코드 {whole.split("\n").length}줄</summary>
            <ServerCodeBlock {...look} code={whole} />
          </details>
        </>
      ) : (
        <ServerCodeBlock {...look} code={whole} />
      )}
    </div>
  );
}
