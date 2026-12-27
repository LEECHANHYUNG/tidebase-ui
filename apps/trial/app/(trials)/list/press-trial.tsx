"use client";

import { ListItem } from "@tidebase-ui/react";
import { Ticket } from "lucide-react";
import { useState } from "react";

export function PressTrial() {
  const [count, setCount] = useState(0);
  return (
    <ListItem
      startIcon={<Ticket />}
      category={3}
      description={`${count}번 누름`}
      amount={32000}
      amountSign="minus"
      onClick={() => setCount(count + 1)}
    >
      모퉁이책방
    </ListItem>
  );
}
