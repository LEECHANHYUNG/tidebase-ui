import { Field, Textarea } from "@tidebase-ui/react";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";
import { Card } from "./fixture.tsx";
import { TAB } from "./keys.ts";
import { picture } from "./picture.tsx";

const text = "친구와 점심\n커피 Coffee";

picture(
  "looks",
  <Card>
    <Textarea aria-label="Filled" defaultValue={text} />
    <Textarea aria-label="Empty" placeholder="메모 Memo" />
    <Textarea aria-label="One line" rows={1} defaultValue="친구와 점심" />
  </Card>,
);

picture(
  "states",
  <Card>
    <Textarea aria-label="Read-only" readOnly defaultValue={text} />
    <Textarea aria-label="Disabled" disabled defaultValue={text} />
    <Field label="메모 Memo" error="100자까지 적을 수 있어요.">
      <Textarea defaultValue={text} />
    </Field>
  </Card>,
);

picture(
  "focus",
  <Card>
    <Textarea aria-label="Memo" defaultValue={text} />
  </Card>,
  async () => {
    await userEvent.keyboard(TAB);
    expect(page.getByRole("textbox").element().matches(":focus-visible")).toBe(true);
  },
);
