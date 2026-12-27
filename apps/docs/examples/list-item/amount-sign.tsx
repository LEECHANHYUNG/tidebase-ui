import { Card, ListItem, ListItemGroup } from "@tidebase-ui/react";

export default function AmountSign() {
  return (
    <Card style={{ width: 358 }}>
      <ListItemGroup aria-label="금액의 부호">
        <ListItem description="지출" amount={8500} amountSign="minus">
          minus
        </ListItem>
        <ListItem description="수입" amount={2850000} amountSign="plus">
          plus
        </ListItem>
        <ListItem description="합계" amount={486200} amountSign="none">
          none
        </ListItem>
      </ListItemGroup>
    </Card>
  );
}
