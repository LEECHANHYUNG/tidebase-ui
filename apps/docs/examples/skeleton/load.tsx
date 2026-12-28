"use client";

import { Button, Card, Skeleton, SkeletonGroup } from "@tidebase-ui/react";
import { useState } from "react";

export default function Load() {
  const [isLoading, setLoading] = useState(false);

  function load() {
    setLoading(true);
    setTimeout(() => setLoading(false), 3000);
  }

  return (
    <div style={{ display: "grid", gap: 16, width: 358 }}>
      {isLoading ? (
        <SkeletonGroup label="내역 불러오는 중">
          <Card>
            <Skeleton style={{ width: "30%" }} />
            <Skeleton style={{ width: "60%" }} />
          </Card>
        </SkeletonGroup>
      ) : (
        <Card>
          새벽김밥
          <br />
          모퉁이책방
        </Card>
      )}
      <Button onClick={load}>다시 불러오기</Button>
    </div>
  );
}
