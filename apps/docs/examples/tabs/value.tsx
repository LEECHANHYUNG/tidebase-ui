"use client";

import { Button, Tabs, TabsList, TabsPanel, TabsTab } from "@tidebase-ui/react";
import { useState } from "react";

export default function Value() {
  const [view, setView] = useState("month");
  return (
    <div style={{ width: "100%", maxWidth: 360 }}>
      <Tabs value={view} onValueChange={setView}>
        <TabsList aria-label="보는 방법">
          <TabsTab value="month">월별</TabsTab>
          <TabsTab value="category">분류별</TabsTab>
        </TabsList>
        <TabsPanel value="month">
          <Button onClick={() => setView("category")}>분류별로 보기</Button>
        </TabsPanel>
        <TabsPanel value="category">식비에 가장 많이 썼어요.</TabsPanel>
      </Tabs>
    </div>
  );
}
