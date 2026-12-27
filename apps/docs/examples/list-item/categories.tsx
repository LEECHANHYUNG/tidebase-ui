import { Card, CardTitle, ListItem, ListItemGroup } from "@tidebase-ui/react";
import { Bus, LayoutGrid, ShoppingBasket, Soup, Ticket } from "lucide-react";

export default function Categories() {
  return (
    <Card style={{ width: 358 }}>
      <CardTitle>분류별 비율</CardTitle>
      <ListItemGroup>
        <ListItem startIcon={<Soup />} category={1} amount={486200} amountSign="none">
          식비
        </ListItem>
        <ListItem startIcon={<ShoppingBasket />} category={2} amount={271500} amountSign="none">
          생활
        </ListItem>
        <ListItem startIcon={<Ticket />} category={3} amount={163000} amountSign="none">
          여가
        </ListItem>
        <ListItem startIcon={<Bus />} category={4} amount={148600} amountSign="none">
          교통
        </ListItem>
        <ListItem startIcon={<LayoutGrid />} category={5} amount={115000} amountSign="none">
          기타
        </ListItem>
      </ListItemGroup>
    </Card>
  );
}
