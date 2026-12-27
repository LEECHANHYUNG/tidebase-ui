import { Card, ListItem, ListItemGroup } from "@tidebase-ui/react";
import { Download, Soup } from "lucide-react";

export default function Basic() {
  return (
    <Card style={{ width: 358 }}>
      <ListItemGroup aria-label="내역">
        <ListItem startIcon={<Soup />} description="식비" amount={8500} amountSign="minus">
          새벽김밥
        </ListItem>
        <ListItem startIcon={<Download />} description="수입" amount={2850000} amountSign="plus">
          12월 월급
        </ListItem>
      </ListItemGroup>
    </Card>
  );
}
