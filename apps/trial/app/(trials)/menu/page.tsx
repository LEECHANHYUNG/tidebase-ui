import { IconButton } from "@tidebase-ui/react";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@tidebase-ui/react/experimental";
import { Ellipsis } from "lucide-react";
import Link from "next/link";
import { CornerMenu, EntryMenu, FieldMenu, HiddenShopsMenu, ViewMenu } from "./menu-trial";

/** Stays a server component: a menu that only has links needs no code of its own in the browser. */
export default async function Page({ searchParams }: PageProps<"/menu">) {
  const isDark = (await searchParams).theme === "dark";
  const here = isDark ? "/menu?theme=dark" : "/menu";
  return (
    <main className="form-trial" data-theme={isDark ? "dark" : undefined}>
      <h1>메뉴 시험</h1>
      <nav>
        <Link href={isDark ? "/menu" : "/menu?theme=dark"}>테마 바꾸기</Link>
      </nav>
      <section>
        <h2>하위 메뉴</h2>
        <EntryMenu />
      </section>
      <section>
        <h2>고르는 항목</h2>
        <ViewMenu />
      </section>
      <section>
        <h2>링크</h2>
        <Menu>
          <MenuTrigger
            render={
              <IconButton label="이동" variant="subtle" tone="neutral">
                <Ellipsis />
              </IconButton>
            }
          />
          <MenuContent>
            <MenuItem render={<Link href={`${here}#budget`}>예산</Link>} />
            <MenuItem render={<Link href="/list">지난 내역</Link>} />
          </MenuContent>
        </Menu>
      </section>
      <section>
        <h2>항목이 없을 때</h2>
        <HiddenShopsMenu />
      </section>
      <section>
        <h2>입력창 옆</h2>
        <FieldMenu />
      </section>
      <div className="space" />
      <CornerMenu />
    </main>
  );
}
