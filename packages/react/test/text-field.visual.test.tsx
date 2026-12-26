import { Field, TextField } from "@tidebase-ui/react";
import { Search, Store } from "lucide-react";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";
import { Card } from "./fixture.tsx";
import { TAB } from "./keys.ts";
import { picture } from "./picture.tsx";

// Dates, times and months are left out: the browser writes them in its own language.
picture(
  "looks",
  <Card>
    <TextField aria-label="Filled" defaultValue="모퉁이 식당 Corner" />
    <TextField aria-label="Empty" placeholder="가게 이름 Shop" />
    <TextField aria-label="Icon" startIcon={<Store />} defaultValue="모퉁이 식당 Corner" />
    <TextField aria-label="Icon, empty" startIcon={<Store />} placeholder="가게 이름 Shop" />
    <TextField aria-label="Search" type="search" startIcon={<Search />} defaultValue="커피" />
  </Card>,
);

picture(
  "states",
  <Card>
    <TextField aria-label="Read-only" readOnly defaultValue="모퉁이 식당 Corner" />
    <TextField aria-label="Disabled" disabled defaultValue="모퉁이 식당 Corner" />
    <TextField aria-label="Icon" disabled startIcon={<Store />} placeholder="가게 이름 Shop" />
    <Field label="Shop" error="없는 가게예요.">
      <TextField startIcon={<Store />} placeholder="가게 이름 Shop" />
    </Field>
  </Card>,
);

picture(
  "focus",
  <Card>
    <TextField aria-label="Shop" startIcon={<Store />} placeholder="가게 이름 Shop" />
  </Card>,
  async () => {
    await userEvent.keyboard(TAB);
    expect(page.getByRole("textbox").element().matches(":focus-visible")).toBe(true);
  },
);
