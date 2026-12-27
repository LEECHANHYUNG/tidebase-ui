import { Card, ListItem, ListItemGroup } from "@tidebase-ui/react";
import { Bus, LayoutGrid, ShoppingBasket, Soup, Ticket } from "lucide-react";

export default function Category() {
  return (
    <Card style={{ width: 358 }}>
      <ListItemGroup aria-label="분류 색">
        <ListItem startIcon={<Soup />} category={1} description="식비">
          1
        </ListItem>
        <ListItem startIcon={<ShoppingBasket />} category={2} description="생활">
          2
        </ListItem>
        <ListItem startIcon={<Ticket />} category={3} description="여가">
          3
        </ListItem>
        <ListItem startIcon={<Bus />} category={4} description="교통">
          4
        </ListItem>
        <ListItem startIcon={<LayoutGrid />} category={5} description="기타">
          5
        </ListItem>
      </ListItemGroup>
    </Card>
  );
}
