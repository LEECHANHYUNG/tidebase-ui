import { Button } from "@tidebase-ui/react";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@tidebase-ui/react/experimental";
import Link from "next/link";

export default function MenuLinks() {
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button variant="subtle" tone="neutral">
            다른 글 보기
          </Button>
        }
      />
      <MenuContent>
        <MenuItem render={<Link href="/button">버튼</Link>} />
        <MenuItem render={<Link href="/icon-button">아이콘 버튼</Link>} />
      </MenuContent>
    </Menu>
  );
}
