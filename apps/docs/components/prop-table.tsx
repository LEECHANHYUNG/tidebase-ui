import { Fragment } from "react";
import { readProps } from "@/lib/props";

const Code = ({ children }: { children: string }) => (
  <code className="wrap-anywhere rounded-md bg-fd-muted px-1 py-0.5 text-[0.8125rem]">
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

/** Name and type, default, description. Where there is no room for three columns, they stack. */
const columns =
  "@xl:grid @xl:grid-cols-[minmax(0,12rem)_minmax(0,6.5rem)_minmax(0,1fr)] @xl:gap-x-4";

/** Every prop that tidebase declares for a component, straight from the code. */
export async function PropTable({ component }: { component: string }) {
  const props = await readProps(component);
  return (
    <div className="not-prose @container my-6 text-sm/6">
      {/* Each value says what it is, so these are only for the eye. */}
      <div
        className={`${columns} hidden border-b pb-2 text-[0.8125rem] font-medium text-fd-muted-foreground`}
        aria-hidden="true"
      >
        <span>이름과 타입</span>
        <span>기본값</span>
        <span>설명</span>
      </div>
      <dl className="divide-y border-b" data-props-of={component}>
        {props.map(({ name, type, isRequired, description, default: initial }) => (
          <div key={name} className={`${columns} py-3 @xl:grid-rows-[auto_1fr]`} data-prop={name}>
            <dt className="font-semibold @xl:col-start-1">
              <code>{name}</code>
              {isRequired && <span className="ms-2">필수</span>}
            </dt>
            <dd className="@xl:col-start-1">
              <Code>{type}</Code>
            </dd>
            {initial && (
              <dd className="@xl:col-start-2 @xl:row-span-2 @xl:row-start-1">
                <span className="@xl:sr-only">기본값 </span>
                <Code>{initial}</Code>
              </dd>
            )}
            {/* The article is Korean, and these words are not. */}
            <dd className="max-@xl:mt-1 @xl:col-start-3 @xl:row-span-2 @xl:row-start-1" lang="en">
              {withCode(description)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
