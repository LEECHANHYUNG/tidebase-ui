import { readFileSync } from "node:fs";
import { join } from "node:path";

/** Takes the same indent off every line. Nothing, if a line has less than that. */
function dedent(lines: string[], by: number): string[] | undefined {
  const indent = " ".repeat(by);
  if (!lines.every((line) => line === "" || line.startsWith(indent))) return;
  return lines.map((line) => line.slice(by));
}

/**
 * The JSX that an example returns, without the function around it. It goes by the indents that
 * Biome writes, so it finds nothing where the example returns something other than JSX.
 */
function cutJsx(file: string): string | undefined {
  const lines = file.split("\n");
  const component = lines.slice(lines.findIndex((it) => it.startsWith("export default function ")));
  const body = component.slice(0, component.indexOf("}"));
  const start = body.findIndex((it) => it.startsWith("  return"));
  const inOneLine = /^ {2}return (<.*>);$/.exec(body[start] ?? "")?.[1];
  if (inOneLine) return inOneLine;
  if (body[start] !== "  return (") return;

  let jsx = dedent(body.slice(start + 1, body.indexOf("  );", start)), 4);
  if (jsx?.[0] === "<>" && jsx.at(-1) === "</>") jsx = dedent(jsx.slice(1, -1), 2);
  return jsx?.[0]?.startsWith("<") ? jsx.join("\n") : undefined;
}

/** The file of an example, and the parts of it that show first. Without `jsx` it cannot be cut. */
export function readExample(name: string) {
  const whole = readFileSync(join(process.cwd(), "examples", `${name}.tsx`), "utf8").trimEnd();
  const imports = (whole.match(/^import [^;]*;$/gm) ?? []).join("\n");
  return { whole, imports, jsx: cutJsx(whole) };
}
