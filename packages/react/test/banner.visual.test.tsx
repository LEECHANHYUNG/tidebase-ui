import { Banner } from "@tidebase-ui/react";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";
import { TAB } from "./keys.ts";
import { picture } from "./picture.tsx";

const banners = (
  <div style={{ display: "grid", gap: 12, width: 358 }}>
    <Banner tone="info">다음 달부터 예산이 새로 시작돼요.</Banner>
    <Banner tone="success">지난달 내역을 모두 가져왔어요.</Banner>
    <Banner tone="warning">이번 달 예산을 90% 썼어요. 모퉁이 식당에서 쓴 돈이 가장 많아요.</Banner>
    <Banner tone="danger">저장하지 못했어요. 연결을 확인해 주세요.</Banner>
  </div>
);

picture("tones", banners);

picture("focus", banners, async () => {
  await userEvent.keyboard(TAB + TAB);
  expect(page.getByRole("button").nth(1).element().matches(":focus-visible")).toBe(true);
});
