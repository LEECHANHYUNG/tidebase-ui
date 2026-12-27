"use client";

import { Banner, Button } from "@tidebase-ui/react";
import { useState } from "react";

export default function Later() {
  const [isFailed, setFailed] = useState(false);
  return (
    <div style={{ display: "grid", gap: 16, width: 358 }}>
      <Banner tone="danger" open={isFailed} onOpenChange={setFailed}>
        저장하지 못했어요. 연결을 확인해 주세요.
      </Banner>
      <Button onClick={() => setFailed(true)}>저장</Button>
    </div>
  );
}
