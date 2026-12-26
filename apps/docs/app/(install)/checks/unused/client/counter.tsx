"use client";

import { useState } from "react";
import { Button } from "../../parts";

export function Counter() {
  const [count, setCount] = useState(0);
  return <Button onClick={() => setCount(count + 1)}>{count}번 누름</Button>;
}
