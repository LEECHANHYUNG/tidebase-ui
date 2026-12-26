import { Button, Field, koMessages, MessagesProvider, TextField } from "@tidebase-ui/react";
import { Store } from "lucide-react";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";
import { Card } from "./fixture.tsx";
import { picture } from "./picture.tsx";

const shop = page.getByRole("textbox", { name: "가게 Shop" });

picture(
  "parts",
  <MessagesProvider messages={koMessages}>
    <Card>
      <Field label="가게 Shop">
        <TextField defaultValue="모퉁이 식당" />
      </Field>
      <Field label="가게 Shop" description="영수증에 적힌 이름">
        <TextField required startIcon={<Store />} placeholder="모퉁이 식당" />
      </Field>
      <Field label="가게 Shop" description="영수증에 적힌 이름" error="없는 가게예요.">
        <TextField required startIcon={<Store />} defaultValue="모퉁이 식당" />
      </Field>
      <Field label="가게 Shop" description="영수증에 적힌 이름">
        <TextField required disabled defaultValue="모퉁이 식당" />
      </Field>
    </Card>
  </MessagesProvider>,
);

picture(
  "long text in a narrow place",
  <MessagesProvider messages={koMessages}>
    <Card width={220}>
      <Field
        label="이번 달에 가장 자주 간 가게의 이름과 지점"
        description="영수증에 적힌 이름을 그대로 적으면 나중에 찾기 쉬워요."
        error="같은 이름의 가게가 두 곳 있어요. 지점 이름까지 적어 주세요. averyveryverylongwordwithoutspaces"
      >
        <TextField required defaultValue="모퉁이 식당 세 번째 골목 안쪽 지점" />
      </Field>
    </Card>
  </MessagesProvider>,
);

picture(
  "sent without a value",
  <form>
    <Card>
      <Field label="가게 Shop">
        <TextField
          name="shop"
          required
          placeholder="모퉁이 식당"
          // The words of the browser would change with its language and its version.
          errorMessages={{ valueMissing: "가게를 적어 주세요." }}
        />
      </Field>
      <Button type="submit">저장 Save</Button>
    </Card>
  </form>,
  async () => {
    (page.getByRole("button").element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(shop).toHaveAccessibleDescription("가게를 적어 주세요.");
    await expect.element(shop).toHaveFocus();
    expect(shop.element().matches(":focus-visible")).toBe(true);
  },
);
