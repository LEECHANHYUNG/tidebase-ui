import { Button, Field, SegmentedControl, SegmentedControlItem } from "@tidebase-ui/react";
import { Bus, ShoppingBasket, Soup, Ticket, TrendingDown } from "lucide-react";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";
import { Card } from "./fixture.tsx";
import { picture } from "./picture.tsx";

const kinds = (
  <>
    <SegmentedControlItem value="out">지출 Out</SegmentedControlItem>
    <SegmentedControlItem value="in" startIcon={<TrendingDown />}>
      수입 In
    </SegmentedControlItem>
  </>
);
const categories = (
  <>
    <SegmentedControlItem value="food" startIcon={<Soup />}>
      식비
    </SegmentedControlItem>
    <SegmentedControlItem value="life" startIcon={<ShoppingBasket />}>
      생활
    </SegmentedControlItem>
    <SegmentedControlItem value="fun" startIcon={<Ticket />}>
      여가
    </SegmentedControlItem>
    <SegmentedControlItem value="bus" startIcon={<Bus />} disabled>
      교통
    </SegmentedControlItem>
    <SegmentedControlItem value="more">기타</SegmentedControlItem>
  </>
);

picture(
  "looks",
  <Card>
    <SegmentedControl aria-label="Kind" defaultValue="out">
      {kinds}
    </SegmentedControl>
    <Field label="분류 Category">
      <SegmentedControl variant="chips" defaultValue="food">
        {categories}
      </SegmentedControl>
    </Field>
  </Card>,
);

picture(
  "states",
  <Card>
    <Field label="읽기 전용 Read-only">
      <SegmentedControl defaultValue="out" readOnly>
        {kinds}
      </SegmentedControl>
    </Field>
    <Field label="비활성 Disabled">
      <SegmentedControl defaultValue="out" disabled>
        {kinds}
      </SegmentedControl>
    </Field>
    <Field label="분류 Category" requiredLabel="필수" error="다른 분류를 골라 주세요.">
      <SegmentedControl variant="chips" defaultValue="life" required>
        {categories}
      </SegmentedControl>
    </Field>
  </Card>,
);

picture(
  "sent with a wrong value",
  <form>
    <Card>
      <Field label="종류 Kind">
        <SegmentedControl
          defaultValue="out"
          validate={() => "지금은 수입만 적을 수 있어요."}
          name="kind"
        >
          {kinds}
        </SegmentedControl>
      </Field>
      <Button type="submit">저장 Save</Button>
    </Card>
  </form>,
  async () => {
    (page.getByRole("button", { name: "저장 Save" }).element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByText("지금은 수입만 적을 수 있어요.")).toBeVisible();
    const chosen = page.getByRole("radio", { name: "지출 Out" });
    await expect.element(chosen).toHaveFocus();
    expect(chosen.element().matches(":focus-visible")).toBe(true);
  },
);
