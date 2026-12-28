import { Tabs, TabsList, TabsPanel, TabsTab, TextField } from "@tidebase-ui/react";

export default function KeepMounted() {
  return (
    <div style={{ width: "100%", maxWidth: 360 }}>
      <Tabs defaultValue="kept">
        <TabsList aria-label="적은 글">
          <TabsTab value="kept">남는 글</TabsTab>
          <TabsTab value="gone">사라지는 글</TabsTab>
        </TabsList>
        <TabsPanel value="kept" keepMounted>
          <TextField aria-label="남는 메모" placeholder="적고 다른 탭에 다녀온다" />
        </TabsPanel>
        <TabsPanel value="gone">
          <TextField aria-label="사라지는 메모" placeholder="적고 다른 탭에 다녀온다" />
        </TabsPanel>
      </Tabs>
    </div>
  );
}
