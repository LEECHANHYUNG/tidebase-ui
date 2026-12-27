import { Button } from "@tidebase-ui/react";
import Link from "next/link";
import type { ReactNode } from "react";
import { examples } from "@/examples";
import { source } from "@/lib/source";
import { ExpenseForm } from "./expense-form";

/** What tidebase is, next to a screen that works. */
export function Hero({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="@container">
      <div className="grid items-center gap-10 @3xl:grid-cols-[minmax(0,1fr)_340px]">
        <div>
          <Link
            href="/install"
            className="not-prose inline-block rounded-full border px-3 py-1 text-[0.8125rem] text-fd-muted-foreground hover:text-fd-foreground"
          >
            아직 npm에 올리지 않았다
          </Link>
          <h1 className="mt-4 mb-3 text-[2.125rem]/[1.3] font-bold text-balance">{title}</h1>
          <div className="text-lg text-fd-muted-foreground">{children}</div>
          <div className="not-prose mt-6 flex flex-wrap gap-3">
            <Button render={<Link href="/install" />}>시작하기</Button>
            <Button variant="subtle" tone="neutral" render={<Link href="#컴포넌트" />}>
              컴포넌트 보기
            </Button>
          </div>
        </div>
        <div className="not-prose w-full max-w-[380px] rounded-[32px] bg-(--tide-color-bg-page) p-5 text-(--tide-color-text-neutral)">
          <ExpenseForm />
        </div>
      </div>
    </div>
  );
}

/** Three short points next to each other, from a list in the article. */
export const Points = ({ children }: { children: ReactNode }) => (
  <div className="@container mt-12 text-[0.9375rem]/relaxed text-fd-muted-foreground [&_strong]:mb-1 [&_strong]:block [&_strong]:text-base [&_strong]:font-semibold [&_ul]:m-0 [&_ul]:grid [&_ul]:list-none [&_ul]:gap-6 [&_ul]:p-0 @2xl:[&_ul]:grid-cols-3 [&_li]:m-0 [&_li]:p-0">
    {children}
  </div>
);

/** The pages below "컴포넌트" in the menu, each with its first example in examples/index.ts. */
function findComponents() {
  const nodes = source.getPageTree().children;
  const start = nodes.findIndex((it) => it.type === "separator" && it.name === "컴포넌트") + 1;
  const end = nodes.findIndex((it, index) => index >= start && it.type === "separator");
  return nodes.slice(start, end === -1 ? undefined : end).flatMap((node) => {
    if (node.type !== "page") return [];
    const example = Object.entries(examples).find(([name]) =>
      `/${name}`.startsWith(`${node.url}/`),
    );
    return [{ url: node.url, name: node.name, Preview: example?.[1] }];
  });
}

/** Every component as a card that opens its article. */
export function ComponentCards() {
  return (
    <div className="not-prose @container">
      <ul className="grid grid-cols-1 gap-4 @sm:grid-cols-2 @3xl:grid-cols-3">
        {findComponents().map(({ url, name, Preview }) => (
          <li key={url} className="component-card" data-component-card>
            {/* Not in the link: a preview can have links and fields, which HTML forbids there. */}
            <div className="preview" inert>
              {Preview && <Preview />}
            </div>
            <Link href={url} className="link">
              {name}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
