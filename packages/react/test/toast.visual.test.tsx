import { BottomTabs, BottomTabsItem } from "@tidebase-ui/react";
import { closeToast, showToast, Toast, type ToastOptions } from "@tidebase-ui/react/experimental";
import { ChartNoAxesColumn, Menu as Lines, Plus } from "lucide-react";
import { afterEach, expect } from "vitest";
import { page, userEvent } from "vitest/browser";
import { TAB } from "./keys.ts";
import { picture } from "./picture.tsx";

const undo = { label: "되돌리기", onSelect() {} };

/** Shows it, and rests a finger on it, so that its time does not run out before the picture. */
async function show(options: ToastOptions) {
  showToast(options);
  const region = page.getByRole("region", { name: "Notification" });
  await expect.element(region.getByText(options.title, { exact: true })).toBeVisible();
  region
    .element()
    .dispatchEvent(
      new PointerEvent("pointerover", { pointerType: "touch", pointerId: 9, bubbles: true }),
    );
}

afterEach(closeToast);

picture("looks", <Toast />, () => show({ title: "저장했어요" }));

/** As in a product, above the tabs. */
picture(
  "with a button above the tabs",
  <>
    <BottomTabs style={{ position: "fixed", inset: "auto 0 0" }}>
      <BottomTabsItem icon={<ChartNoAxesColumn />} render={<a href="#summary" />}>
        요약
      </BottomTabsItem>
      <BottomTabsItem icon={<Lines />} current render={<a href="#list" />}>
        내역
      </BottomTabsItem>
      <BottomTabsItem icon={<Plus />} render={<a href="#add" />}>
        추가
      </BottomTabsItem>
    </BottomTabs>
    <Toast />
  </>,
  () => show({ title: "내역을 지웠어요", description: "모퉁이 식당 8,500원", action: undo }),
);

picture("focus", <Toast />, async () => {
  await show({ title: "내역을 지웠어요", action: undo });
  await userEvent.keyboard("{F6}");
  await userEvent.keyboard(TAB);
  const button = page.getByRole("button", { name: "되돌리기" });
  await expect.element(button).toHaveFocus();
  expect(button.element().matches(":focus-visible")).toBe(true);
});

picture("long text", <Toast />, () =>
  show({
    title: "모퉁이 식당 세 번째 골목 안쪽 지점의 내역을 지웠어요",
    description: "가나다라마바사아자차카타파하가나다라마바사아자차카타파하",
    action: { label: "지운 내역 모두 되돌리기", onSelect() {} },
  }),
);
