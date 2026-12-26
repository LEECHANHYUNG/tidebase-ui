import { vars } from "@tidebase-ui/tokens";
import type { CSSProperties } from "react";

type Group = keyof typeof vars;
interface Token {
  /** How to write it in TypeScript. */
  path: string;
  /** `var(--tide-…)` */
  reference: string;
}

function list(path: string, tokens: object): Token[] {
  return Object.entries(tokens).flatMap(([name, value]: [string, string | object]) => {
    const next = /^\d/.test(name) ? `${path}[${name}]` : `${path}.${name}`;
    return typeof value === "string" ? [{ path: next, reference: value }] : list(next, value);
  });
}

/** How to show the value of a token. Groups that have no shape are not in here. */
const samples: Partial<Record<Group, (reference: string) => CSSProperties>> = {
  color: (reference) => ({ background: reference, borderRadius: "50%" }),
  radius: (reference) => ({ borderStartStartRadius: reference, width: 48, height: 48 }),
  shadow: (reference) => ({ boxShadow: reference, borderRadius: 8, border: 0 }),
  space: (reference) => ({ width: reference, height: 12, border: 0, background: "currentColor" }),
};

/** Every token of a group, straight from the package. */
export function TokenTable({ group }: { group: Group }) {
  const sample = samples[group];
  return (
    <ul className="not-prose my-6 divide-y rounded-2xl border bg-fd-card px-4 text-sm">
      {list(`vars.${group}`, vars[group]).map(({ path, reference }) => (
        <li key={path} className="flex items-center gap-4 py-3" data-token={path}>
          {sample && (
            <span className="flex w-12 shrink-0 justify-center" aria-hidden="true">
              <span className="block size-8 border" style={sample(reference)} />
            </span>
          )}
          <span className="min-w-0 wrap-anywhere">
            <code className="block">{path}</code>
            <code className="block text-fd-muted-foreground">{reference.slice(4, -1)}</code>
          </span>
        </li>
      ))}
    </ul>
  );
}
