import { BottomTabs, BottomTabsItem } from "@tidebase-ui/react";
import { ChartNoAxesColumn, Menu as Lines, Plus } from "lucide-react";
import { expect } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import { TAB } from "./keys.ts";
import { picture } from "./picture.tsx";

const icons = [<ChartNoAxesColumn />, <Lines />, <Plus />];

/** Takes back what is around it. Without a width it would be as narrow as the words. */
const draw = (width: number, names: string[]) => (
  <BottomTabs style={{ width, margin: -16 }}>
    {names.map((name, index) => (
      <BottomTabsItem
        key={name}
        icon={icons[index % 3]}
        current={index === 1}
        render={<a href={`#${name}`} />}
      >
        {name}
      </BottomTabsItem>
    ))}
  </BottomTabs>
);

/** As in the design. */
const tabs = draw(390, ["요약", "내역", "추가"]);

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
  draw(320, ["분류별 지출 요약", "내역", "Subscriptions", "가나다라마바사아자차", "추가"]),
);
