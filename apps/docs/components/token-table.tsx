import { readFileSync } from "node:fs";
import { join } from "node:path";
import { vars } from "@tidebase-ui/tokens";
import type { CSSProperties, ReactNode } from "react";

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

const nameOf = (reference: string) => reference.slice("var(".length, -")".length);

let css: string | undefined;

/** The value of a token that is the same in every theme, from the CSS that products load. */
function readValue(reference: string): string {
  css ??= readFileSync(
    join(process.cwd(), "node_modules/@tidebase-ui/tokens/dist/tokens.css"),
    "utf8",
  );
  const value = new RegExp(`${nameOf(reference)}:([^;}]+)`).exec(css)?.[1]?.trim();
  if (!value) throw new Error(`tokens.css has no value for ${reference}.`);
  return value;
}

/** With the size in pixels for whoever did not change the size of text. */
function Value({ of }: { of: string }) {
  const value = readValue(of);
  const rem = /^([\d.]+)rem$/.exec(value)?.[1];
  return (
    <span className="max-w-1/2 shrink-0 text-end tabular-nums @xl:min-w-32">
      {value}
      {rem && <span className="text-fd-muted-foreground"> ({Number(rem) * 16}px)</span>}
    </span>
  );
}

/** Colors and shadows differ between the themes, and their values are not public. */
const InBothThemes = ({ style }: { style: CSSProperties }) =>
  (["light", "dark"] as const).map((theme) => (
    <span
      key={theme}
      className="flex w-(--column) shrink-0 items-center justify-center overflow-clip bg-(--tide-color-bg-page) py-(--around)"
      data-theme={theme}
      aria-hidden="true"
    >
      <span className="size-7 rounded-full border border-fd-border" style={style} />
    </span>
  ));

/** How to show the other tokens. Groups that have no shape are not in here. */
const shapes: Partial<Record<Group, (reference: string) => CSSProperties>> = {
  radius: (reference) => ({
    width: 40,
    height: 40,
    borderColor: "currentColor",
    borderWidth: "2px 0 0 2px",
    borderStartStartRadius: reference,
  }),
  space: (reference) => ({ width: reference, height: 16, background: "currentColor" }),
};

function Row({ token, before, after }: { token: Token; before?: ReactNode; after?: ReactNode }) {
  return (
    <li className="flex items-center gap-4" data-token={token.path}>
      {before}
      <span className="min-w-0 flex-1 py-2 wrap-anywhere @xl:flex @xl:gap-4 @xl:*:flex-1">
        <code className="block">{token.path}</code>
        <code className="block text-fd-muted-foreground">{nameOf(token.reference)}</code>
      </span>
      {after}
    </li>
  );
}

const List = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => (
  <div className="not-prose @container my-4 text-[0.8125rem]/5" style={style}>
    {children}
  </div>
);

/**
 * Every token of a group, straight from the package.
 * @param of Only these parts of the group, such as `text` of the colors.
 */
export function TokenTable({ group, of }: { group: Group; of?: string[] }) {
  const tokens = list(`vars.${group}`, vars[group]).filter(
    ({ path }) => !of || of.some((part) => new RegExp(`^vars\\.${group}\\.${part}\\b`).test(path)),
  );
  if (group === "color" || group === "shadow") {
    const style = (reference: string) =>
      group === "color"
        ? { background: reference }
        : { background: vars.color.bg.card.default, boxShadow: reference, border: 0 };
    // A shadow needs room around it to show.
    const room =
      group === "color"
        ? { "--column": "44px", "--around": "8px" }
        : { "--column": "88px", "--around": "32px" };
    return (
      <List style={room as CSSProperties}>
        <p className="flex text-fd-muted-foreground *:w-(--column) *:text-center">
          <span>밝게</span>
          <span>어둡게</span>
        </p>
        <ul className="mt-1 divide-y border-y">
          {tokens.map((token) => (
            <Row
              key={token.path}
              token={token}
              before={
                <span className="flex self-stretch">
                  <InBothThemes style={style(token.reference)} />
                </span>
              }
            />
          ))}
        </ul>
      </List>
    );
  }
  const shape = shapes[group];
  return (
    <List>
      <ul className="divide-y border-y">
        {tokens.map((token) => (
          <Row
            key={token.path}
            token={token}
            before={
              shape && (
                <span className="flex w-12 shrink-0 py-2" aria-hidden="true">
                  <span className="block" style={shape(token.reference)} />
                </span>
              )
            }
            after={<Value of={token.reference} />}
          />
        ))}
      </ul>
    </List>
  );
}

const { family, ...styles } = vars.font;

/** Every style of text, written in that style, with its tokens. */
export function TextStyles({ samples }: { samples: Record<keyof typeof styles, string> }) {
  const fontFamily = family;
  return (
    <List>
      <ul className="divide-y border-y">
        <Row
          token={{ path: "vars.font.family", reference: family }}
          after={<Value of={family} />}
        />
      </ul>
      {(Object.keys(styles) as (keyof typeof styles)[]).map((name) => {
        const { size, weight, lineHeight } = styles[name];
        return (
          <div key={name} className="mt-8">
            <p
              className="mb-2 wrap-anywhere"
              style={{ fontFamily, fontSize: size, fontWeight: weight, lineHeight }}
            >
              {samples[name]}
            </p>
            <ul className="divide-y border-y">
              {list(`vars.font.${name}`, styles[name]).map((token) => (
                <Row key={token.path} token={token} after={<Value of={token.reference} />} />
              ))}
            </ul>
          </div>
        );
      })}
    </List>
  );
}
