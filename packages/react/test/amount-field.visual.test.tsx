import { AmountField, Field, koMessages, MessagesProvider } from "@tidebase-ui/react";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";
import { Card } from "./fixture.tsx";
import { TAB } from "./keys.ts";
import { picture } from "./picture.tsx";

picture(
  "looks",
  <MessagesProvider messages={koMessages}>
    <Card>
      <AmountField aria-label="Won" defaultValue={18500} />
      <AmountField aria-label="Empty" placeholder="0" />
      <AmountField aria-label="Dollars" currency="USD" defaultValue={1234.5} />
      <AmountField aria-label="Long unit" currency="TWD" defaultValue={1234} />
      <AmountField aria-label="Own unit" currency="USD" currencyLabel="달러" defaultValue={12} />
    </Card>
  </MessagesProvider>,
);

picture(
  "states",
  <MessagesProvider messages={koMessages}>
    <Card>
      <AmountField aria-label="Read-only" readOnly defaultValue={18500} />
      <AmountField aria-label="Disabled" disabled defaultValue={18500} />
      <Field label="금액" error="50,000원까지 적을 수 있어요.">
        <AmountField required defaultValue={185000} />
      </Field>
    </Card>
  </MessagesProvider>,
);

// A card on a screen that is 320px wide, less the edges of the screen.
picture(
  "the largest amount on the smallest screen",
  <MessagesProvider messages={koMessages}>
    <Card width={288}>
      <Field label="금액">
        <AmountField defaultValue={12345678} />
      </Field>
    </Card>
  </MessagesProvider>,
);

picture(
  "focus",
  <MessagesProvider messages={koMessages}>
    <Card>
      <AmountField aria-label="Amount" defaultValue={18500} />
    </Card>
  </MessagesProvider>,
  async () => {
    await userEvent.keyboard(TAB);
    expect(page.getByRole("textbox").element().matches(":focus-visible")).toBe(true);
    // Some systems select everything on the way in. The color of that is not ours.
    (page.getByRole("textbox").element() as HTMLInputElement).setSelectionRange(6, 6);
  },
);
