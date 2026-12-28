import { Badge, Button, Card, CardTitle, ListItem, ListItemGroup } from "@tidebase-ui/react";
import { Soup, Ticket, TriangleAlert } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { examples } from "@/examples";
import { repository } from "@/lib/shared-layout";
import { source } from "@/lib/source";

/** What tidebase is, and where to look next. */
export const Hero = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="hero">
    <h1>{title}</h1>
    {children}
    <div className="not-prose flex flex-wrap gap-2">
      <Button size="small" render={<Link href="#컴포넌트" />}>
        컴포넌트 보기
      </Button>
      <Button size="small" variant="subtle" tone="neutral" render={<a href={repository} />}>
        GitHub에서 코드 보기
      </Button>
    </div>
  </div>
);

/** Two blocks of an article next to each other, where there is room for both. */
export const Columns = ({ children }: { children: ReactNode }) => (
  <div className="columns">{children}</div>
);

/** The same card in both themes, whatever the theme of the site is. */
export const BothThemes = () => (
  <div className="not-prose @container">
    <div className="grid gap-4 @xl:grid-cols-2">
      {[
        { theme: "light", label: "밝게" },
        { theme: "dark", label: "어둡게" },
      ].map(({ theme, label }) => (
        <figure key={theme}>
          <figcaption className="mb-2 text-sm text-fd-muted-foreground">{label}</figcaption>
          <div className="board" data-theme={theme} inert>
            <Card>
              <CardTitle
                size="small"
                render={<h3>이번 주</h3>}
                end={
                  <Badge tone="warning" startIcon={<TriangleAlert />}>
                    예산 90%
                  </Badge>
                }
              />
              <ListItemGroup>
                <ListItem
                  startIcon={<Soup />}
                  category={1}
                  description="식비"
                  amount={8500}
                  amountSign="minus"
                >
                  새벽김밥
                </ListItem>
                <ListItem
                  startIcon={<Ticket />}
                  category={3}
                  description="여가"
                  amount={32000}
                  amountSign="minus"
                >
                  모퉁이책방
                </ListItem>
              </ListItemGroup>
            </Card>
          </div>
        </figure>
      ))}
    </div>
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
      <ul className="grid grid-cols-1 gap-2 @sm:grid-cols-2 @sm:gap-4 @3xl:grid-cols-3">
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

export const Footer = () => (
  <footer className="border-t">
    <ul className="mx-auto flex max-w-[1200px] flex-wrap gap-x-6 gap-y-2 px-4 py-8 text-sm text-fd-muted-foreground [&_a]:hover:text-fd-foreground">
      <li>
        <a href={`${repository}/blob/main/LICENSE`}>MIT 라이선스</a>
      </li>
      <li>
        <a href={repository}>GitHub</a>
      </li>
      <li>
        <Link href="/install">설치</Link>
      </li>
    </ul>
  </footer>
);
