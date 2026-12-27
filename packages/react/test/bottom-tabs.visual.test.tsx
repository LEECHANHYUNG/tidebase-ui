import { expect } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import { MainTabs } from "./fixture.tsx";
import { TAB } from "./keys.ts";
import { picture } from "./picture.tsx";

/** `fit-content` around it is as narrow as the words. The design has it on a whole screen. */
const tabs = <MainTabs style={{ width: 390, margin: -16 }} />;

picture("looks", tabs);

picture("focus", tabs, async () => {
  await userEvent.keyboard(TAB);
  expect(page.getByRole("link").first().element().matches(":focus-visible")).toBe(true);
});

picture("pressed", tabs, async () => {
  await commands.holdMouse("li:first-child > a", true);
  expect(page.getByRole("link").first().element().matches(":active")).toBe(true);
});

picture(
  "long text on a narrow screen",
  <MainTabs
    style={{ width: 320, margin: -16 }}
    names={["분류별 지출 요약", "내역", "Subscriptions", "가나다라마바사아자차", "추가"]}
  />,
);
