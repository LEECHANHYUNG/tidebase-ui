import { Fragment } from "react";
import { readProps } from "@/lib/props";

const Code = ({ children }: { children: string }) => (
  <code className="wrap-anywhere rounded-md border bg-fd-muted px-1 py-0.5 text-[0.8125rem]">
    {children}
  </code>
);

/** Code comments mark code with backticks, and nothing else. */
const withCode = (text: string) =>
  text
    .split("`")
    .map((part, index) =>
      index % 2 === 1 ? <Code key={index}>{part}</Code> : <Fragment key={index}>{part}</Fragment>,
    );

/** Every prop that tidebase declares for a component, straight from the code. */
export async function PropTable({ component }: { component: string }) {
  const props = await readProps(component);
  return (
    <dl
      className="not-prose my-6 divide-y rounded-2xl border bg-fd-card px-4 text-sm/6"
      data-props-of={component}
    >
      {props.map(({ name, type, isRequired, description, default: initial }) => (
        <div key={name} className="py-4" data-prop={name}>
          <dt className="font-semibold">
            <code>{name}</code>
            {isRequired && <span className="ms-2">필수</span>}
          </dt>
          <dd>
            <p className="mt-1">
              <Code>{type}</Code>
              {initial && (
                <span className="ms-2">
                  기본값 <Code>{initial}</Code>
                </span>
              )}
            </p>
            {/* The article is Korean, and these words are not. */}
            <p className="mt-2" lang="en">
              {withCode(description)}
            </p>
          </dd>
        </div>
      ))}
    </dl>
  );
}
