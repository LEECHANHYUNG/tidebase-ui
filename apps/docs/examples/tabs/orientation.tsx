import { Tabs, TabsList, TabsPanel, TabsTab } from "@tidebase-ui/react";

export default function Orientation() {
  return (
    <div style={{ width: "100%", maxWidth: 360 }}>
      <Tabs defaultValue="account" orientation="vertical">
        <TabsList aria-label="설정">
          <TabsTab value="account">계정</TabsTab>
          <TabsTab value="alert">알림</TabsTab>
          <TabsTab value="budget">예산</TabsTab>
        </TabsList>
        <TabsPanel value="account">이름과 이메일을 바꿔요.</TabsPanel>
        <TabsPanel value="alert">예산을 넘으면 알려 줘요.</TabsPanel>
        <TabsPanel value="budget">한 달 예산은 150만 원이에요.</TabsPanel>
      </Tabs>
    </div>
  );
}
