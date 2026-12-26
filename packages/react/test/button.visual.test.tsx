import { Button } from "@tidebase-ui/react";
import { expect } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import { looks } from "./fixture.tsx";
import { TAB } from "./keys.ts";
import { picture } from "./picture.tsx";

const save = <Button>저장 Save</Button>;
const button = page.getByRole("button");

picture(
  "looks",
  looks.flatMap((look) =>
    (["medium", "small"] as const).map((size) => (
      <Button key={`${look.variant} ${look.tone} ${size}`} {...look} size={size}>
        저장 Save
      </Button>
    )),
  ),
);

picture(
  "states",
  <>
    {(["bold", "subtle"] as const).flatMap((variant) => [
      <Button key={`${variant} disabled`} variant={variant} disabled>
        저장 Save
      </Button>,
      <Button key={`${variant} pending`} variant={variant} pending>
        저장 Save
      </Button>,
    ])}
    <Button render={<a href="#history" />}>내역 History</Button>
  </>,
);

picture("focus", save, async () => {
  await userEvent.keyboard(TAB);
  expect(button.element().matches(":focus-visible")).toBe(true);
});

picture("hover", save, async () => {
  await commands.holdMouse("button", false);
  expect(button.element().matches(":hover:not(:active)")).toBe(true);
});

picture("pressed", save, async () => {
  await commands.holdMouse("button", true);
  expect(button.element().matches(":active")).toBe(true);
});
