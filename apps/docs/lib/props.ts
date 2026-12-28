import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createGenerator } from "fumadocs-typescript";

const packageSource = join(process.cwd(), "../../packages/react/src");
/** Public files, in the order in which a component is looked for. */
const publicFiles = ["index.ts", "experimental.ts"].map((name) => join(packageSource, name));

export interface Prop {
  name: string;
  type: string;
  isRequired: boolean;
  description: string;
  default: string | undefined;
}

/**
 * Takes out what TypeScript adds to the names of React's types, and says a function once that is
 * required in one form of the props and optional in the other.
 */
const tidy = (type: string) =>
  type
    .replace(/^(\(.+\)) \| \1$/, "$1")
    .replace(/\bReact\./g, "")
    .replace("ReactElement<unknown, string | JSXElementConstructor<any>>", "ReactElement");

let generator: ReturnType<typeof createGenerator> | undefined;

/**
 * The props that tidebase itself declares for a component, read from its TypeScript code.
 * What it passes on to the HTML tag is left out: there are hundreds of those.
 * @param from A file to read instead of the public ones, and optionally other content for it.
 */
export async function readProps(
  component: string,
  from?: { path: string; content?: string },
): Promise<Prop[]> {
  const typeName = `${component}Props`;
  const path =
    from?.path ??
    publicFiles.find(
      (file) =>
        existsSync(file) && new RegExp(`\\b${typeName}\\b`).test(readFileSync(file, "utf8")),
    );
  if (!path) throw new Error(`No public file exports ${typeName}.`);

  generator ??= createGenerator({ tsconfigPath: join(packageSource, "../tsconfig.json") });
  const own = new Set<string>();
  const [table] = await generator.generateDocumentation(
    { path, ...(from?.content !== undefined && { content: from.content }) },
    typeName,
    {
      transform(_entry, _type, symbol) {
        const isOwn = symbol.declarations.some(({ path }) => !path.includes("/node_modules/"));
        if (isOwn) own.add(symbol.name);
      },
    },
  );
  // `never` marks a prop that is only listed so that nobody can pass it.
  const props =
    table?.entries.filter(({ name, type }) => own.has(name) && !/^never\b/.test(type)) ?? [];
  if (props.length === 0) throw new Error(`${typeName} in ${path} declares no props.`);
  return props
    .map(({ name, type, required, description, tags }) => ({
      name,
      type: tidy(required ? type : type.replace(/ \| undefined$/, "")),
      isRequired: required,
      // Comments are wrapped at the width of the code.
      description: description.replace(/\s+/g, " ").trim(),
      default: tags.find((tag) => tag.name === "default")?.text.trim(),
    }))
    .sort((one, other) => Number(other.isRequired) - Number(one.isRequired));
}
