import { Card, CardTitle, ListItem, ListItemGroup } from "@tidebase-ui/react";
import { Download, Soup } from "lucide-react";
import Link from "next/link";

export default function Links() {
  return (
    <Card style={{ width: 358 }}>
      <CardTitle size="small" end="지출 8,500원">
        12월 24일 목요일
      </CardTitle>
      <ListItemGroup>
        <ListItem
          startIcon={<Soup />}
          description="식비"
          amount={8500}
          amountSign="minus"
          render={<Link href="/list-item#prop" />}
        >
          새벽김밥
        </ListItem>
        <ListItem
          startIcon={<Download />}
          description="수입"
          amount={2850000}
          amountSign="plus"
          render={<Link href="/list-item#prop" />}
        >
          12월 월급
        </ListItem>
      </ListItemGroup>
    </Card>
  );
}
