/** One JavaScript file of the build. */
export interface Module {
  fileName: string;
  /** File names within the build, and names of other packages. */
  imports: string[];
  isEntry: boolean;
  /** The parsed code, as ESTree. */
  program: Node;
}

/** Any part of parsed code. Only the fields that are read below are checked. */
export interface Node {
  type: string;
  [key: string]: unknown;
}

const DIRECTIVE = "use client";

/** The packages that clientOnlyNames() in check-package.ts knows. */
const REACT = /^(react(\/.*)?|react-dom)$/;

/**
 * "use client" belongs on the first file that needs the browser on every path from a
 * public file, and nowhere else. Without it a server component cannot render the file.
 * Where it is not needed, it sends code to the browser for nothing and turns plain
 * functions into ones that the server cannot call.
 *
 * Other packages cannot be judged from here, so a file that uses one may have it.
 */
export function findBoundaryProblems(modules: Module[], clientOnly: Set<string>): string[] {
  const byName = new Map(modules.map((module) => [module.fileName, module]));
  const isClient = (module: Module) => hasDirective(module.program);
  /** Is it another package? The CSS of every `.css.ts` file is in the list as well. */
  const isUnjudged = (name: string) =>
    !byName.has(name) && !REACT.test(name) && !name.endsWith(".css");

  /** Walks the imports of a file, but not past the next "use client". */
  function reach(start: Module, seen = new Set<Module>()): Set<Module> {
    if (seen.has(start)) return seen;
    seen.add(start);
    for (const name of start.imports) {
      const next = byName.get(name);
      if (!next) continue;
      if (isClient(next)) seen.add(next);
      else reach(next, seen);
    }
    return seen;
  }

  const onServer = new Set<Module>();
  for (const module of modules) {
    if (!module.isEntry) continue;
    if (isClient(module)) onServer.add(module);
    else reach(module, onServer);
  }

  return modules.flatMap((module) => {
    const { fileName } = module;
    if (!isClient(module)) {
      const need = onServer.has(module) && findClientFeature(module.program, clientOnly);
      return need
        ? [`${fileName} uses ${need}, so it or a file that imports it needs "${DIRECTIVE}".`]
        : [];
    }
    if (!onServer.has(module)) {
      return [`${fileName} does not need "${DIRECTIVE}": only client files import it.`];
    }
    const needed = [...reach(module)].some(
      (part) =>
        (part === module || !isClient(part)) &&
        (findClientFeature(part.program, clientOnly) !== undefined ||
          part.imports.some(isUnjudged)),
    );
    return needed
      ? []
      : [`${fileName} does not need "${DIRECTIVE}": nothing in it is client-only.`];
  });
}

const importsOf = (program: Node) =>
  (program.body as Node[]).filter(({ type }) => type === "ImportDeclaration");

const sourceOf = (statement: Node) => (statement.source as { value: string }).value;

/** What a file imports, as written in its code. */
export const importedNames = (program: Node) => importsOf(program).map(sourceOf);

function hasDirective(program: Node): boolean {
  return (program.body as Node[]).some((statement) => statement.directive === DIRECTIVE);
}

/** Names the first thing in a file that a server component cannot use. */
function findClientFeature(program: Node, clientOnly: Set<string>): string | undefined {
  const fromReact = importsOf(program).filter((it) => REACT.test(sourceOf(it)));
  if (fromReact.length === 0) return undefined;

  /** Local names of a whole package, as in `import * as React`. */
  const wholes = new Set<string>();
  for (const statement of fromReact) {
    for (const specifier of statement.specifiers as Node[]) {
      const local = (specifier.local as { name: string }).name;
      if (specifier.type !== "ImportSpecifier") {
        wholes.add(local);
        continue;
      }
      const { name } = specifier.imported as { name: string };
      if (clientOnly.has(name)) return name;
    }
  }

  let found: string | undefined;
  visit(program, (node) => {
    if (node.type === "MemberExpression") {
      const { name: whole } = node.object as { name?: string };
      const { name } = node.property as { name?: string };
      if (whole && name && wholes.has(whole) && clientOnly.has(name)) found ??= name;
    }
    // Compiled JSX: an event handler is a function, which the server cannot send.
    if (node.type === "Property") {
      const { name } = node.key as { name?: string };
      if (name && /^on[A-Z]/.test(name)) found ??= name;
    }
  });
  return found;
}

function visit(node: Node, look: (node: Node) => void): void {
  look(node);
  const children = Object.values(node).flat();
  for (const child of children) {
    if (!isNode(child)) continue;
    // `{ onClick }` in a parameter only reads the prop.
    const readsProp = node.type === "ObjectPattern" && child.type === "Property";
    visit(readsProp ? (child.value as Node) : child, look);
  }
}

const isNode = (value: unknown): value is Node =>
  typeof value === "object" && value !== null && "type" in value;
