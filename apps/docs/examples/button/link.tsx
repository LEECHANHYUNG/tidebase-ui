import { Button } from "@tidebase-ui/react";
import Link from "next/link";

export default function ButtonLink() {
  return (
    <>
      <Button render={<Link href="/icon-button" />}>아이콘 버튼 글로</Button>
      <Button variant="subtle" disabled render={<Link href="/icon-button" />}>
        못 가는 곳
      </Button>
    </>
  );
}
