import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ServerCodeBlock } from "fumadocs-ui/components/codeblock.rsc";
import { type ExampleName, examples } from "@/examples";
import { codeThemes } from "@/lib/code-themes";

/** Shows an example at work, and the file it comes from. */
export function Example({ name }: { name: ExampleName }) {
  const Content = examples[name];
  const code = readFileSync(join(process.cwd(), "examples", `${name}.tsx`), "utf8").trimEnd();
  return (
    <>
      {/* `not-prose` keeps the styles for links and images in an article out. */}
      <div className="example not-prose" data-example={name}>
        <Content />
      </div>
      <ServerCodeBlock lang="tsx" code={code} themes={codeThemes} />
    </>
  );
}
