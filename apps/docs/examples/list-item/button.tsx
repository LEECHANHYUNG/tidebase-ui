"use client";

import { Card, ListItem, ListItemGroup } from "@tidebase-ui/react";
import { Ticket } from "lucide-react";
import { useState } from "react";

export default function ListItemButton() {
  const [isPaid, setPaid] = useState(false);
  return (
    <Card style={{ width: 358 }}>
      <ListItemGroup aria-label="정산할 내역">
        <ListItem
          startIcon={<Ticket />}
          description={isPaid ? "정산함" : "눌러서 정산하기"}
          amount={32000}
          amountSign="minus"
          onClick={() => setPaid(!isPaid)}
        >
          모퉁이책방
        </ListItem>
      </ListItemGroup>
    </Card>
  );
}
