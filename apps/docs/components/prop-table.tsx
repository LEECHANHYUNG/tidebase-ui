import { Fragment } from "react";
import { readProps } from "@/lib/props";

/** Code comments mark code with backticks, and nothing else. */
const withCode = (text: string) =>
  text
    .split("`")
    .map((part, index) =>
      index % 2 === 1 ? <code key={index}>{part}</code> : <Fragment key={index}>{part}</Fragment>,
    );

/** Every prop that tidebase declares for a component, straight from the code. */
export async function PropTable({ component }: { component: string }) {
  const props = await readProps(component);
  return (
    <dl className="my-6 divide-y rounded-2xl border bg-fd-card px-4" data-props-of={component}>
      {props.map(({ name, type, isRequired, description, default: initial }) => (
        <div key={name} className="py-3" data-prop={name}>
          <dt className="m-0">
            <code>{name}</code>
            {isRequired && <span className="ms-2 text-sm">필수</span>}
          </dt>
          <dd className="m-0 mt-2 ps-0 text-sm">
            <p className="m-0">
              <code>{type}</code>
              {initial && (
                <span className="ms-2">
                  기본값 <code>{initial}</code>
                </span>
              )}
            </p>
            {/* The article is Korean, and these words are not. */}
            <p className="m-0 mt-2" lang="en">
              {withCode(description)}
            </p>
          </dd>
        </div>
      ))}
    </dl>
  );
}
