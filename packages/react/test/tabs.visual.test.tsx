import { expect } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import { Card, ManyTabs, TabStates } from "./fixture.tsx";
import { TAB } from "./keys.ts";
import { picture } from "./picture.tsx";

const states = (
  <Card>
    <TabStates />
  </Card>
);

picture("looks", states);

picture("focus", states, async () => {
  await userEvent.keyboard(TAB);
  expect(page.getByRole("tab").first().element().matches(":focus-visible")).toBe(true);
});

picture("pressed", states, async () => {
  await commands.holdMouse("[role=tab]:nth-child(2)", true);
  expect(page.getByRole("tab").nth(1).element().matches(":active")).toBe(true);
});

picture(
  "more than fit on a narrow screen",
  <Card width={288}>
    <ManyTabs defaultValue="7" />
  </Card>,
  async () => {
    await expect.element(page.getByRole("tab", { name: "7월" }).first()).toBeInViewport();
  },
);
