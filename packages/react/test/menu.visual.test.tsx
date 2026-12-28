import { Button, IconButton } from "@tidebase-ui/react";
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuEmpty,
  MenuGroup,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubTrigger,
  MenuTrigger,
} from "@tidebase-ui/react/experimental";
import { Ellipsis } from "lucide-react";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";
import { picture } from "./picture.tsx";

const nothing = () => {};

/** Opens the menu with the keyboard, so that the focus ring is in the picture. */
async function openMenu(name: string) {
  (page.getByRole("button", { name }).element() as HTMLElement).focus();
  await userEvent.keyboard("{Enter}");
  await expectOpen(name);
}

/** It fades in, and a picture from before that would be paler. */
async function expectOpen(name: string) {
  const menu = page.getByRole("menu", { name });
  await expect.element(menu).toBeVisible();
  await Promise.all(document.getAnimations().map((it) => it.finished));
  expect(getComputedStyle(menu.element()).opacity).toBe("1");
}

async function expectRingOn(role: "menuitem" | "menuitemcheckbox", name: string) {
  const item = page.getByRole(role, { name });
  await expect.element(item).toHaveFocus();
  expect(item.element().matches(":focus-visible")).toBe(true);
}

picture(
  "actions",
  <Menu>
    <MenuTrigger
      render={
        <IconButton label="더 보기 More" variant="subtle" tone="neutral">
          <Ellipsis />
        </IconButton>
      }
    />
    <MenuContent>
      <MenuItem onSelect={nothing}>고치기 Edit</MenuItem>
      <MenuItem render={<a href="#receipt">영수증 Receipt</a>} />
      <MenuItem disabled onSelect={nothing}>
        합치기 Merge
      </MenuItem>
      <MenuSeparator />
      <MenuItem onSelect={nothing}>모퉁이 식당 세 번째 골목 안쪽 지점 내역 모두 지우기</MenuItem>
    </MenuContent>
  </Menu>,
  async () => {
    await openMenu("더 보기 More");
    await expectRingOn("menuitem", "고치기 Edit");
  },
);

picture(
  "items to choose",
  <Menu>
    <MenuTrigger render={<Button variant="subtle">보기 View</Button>} />
    <MenuContent>
      <MenuGroup label="함께 보기 Show">
        <MenuCheckboxItem defaultChecked>수입 Income</MenuCheckboxItem>
        <MenuCheckboxItem>이체 Transfers</MenuCheckboxItem>
        <MenuCheckboxItem defaultChecked disabled>
          지출 Expenses
        </MenuCheckboxItem>
      </MenuGroup>
      <MenuSeparator />
      <MenuRadioGroup label="순서 Order" defaultValue="new">
        <MenuRadioItem value="new">최근 내역부터 Newest</MenuRadioItem>
        <MenuRadioItem value="amount">큰 금액부터 Largest</MenuRadioItem>
      </MenuRadioGroup>
    </MenuContent>
  </Menu>,
  async () => {
    await openMenu("보기 View");
    await expectRingOn("menuitemcheckbox", "수입 Income");
  },
);

picture(
  "submenu",
  <Menu>
    <MenuTrigger render={<Button variant="subtle">내역 Entry</Button>} />
    <MenuContent>
      <MenuItem onSelect={nothing}>고치기 Edit</MenuItem>
      <MenuSub>
        <MenuSubTrigger>분류 Category</MenuSubTrigger>
        <MenuContent>
          <MenuItem onSelect={nothing}>식비 Food</MenuItem>
          <MenuItem onSelect={nothing}>교통 Bus</MenuItem>
        </MenuContent>
      </MenuSub>
      <MenuItem onSelect={nothing}>지우기 Delete</MenuItem>
    </MenuContent>
  </Menu>,
  async () => {
    await openMenu("내역 Entry");
    await userEvent.keyboard("{ArrowDown}{ArrowRight}");
    await expectOpen("분류 Category");
    await expectRingOn("menuitem", "식비 Food");
    // Next to the item that opens it, and not below.
    const [submenu, item] = [
      page.getByRole("menu", { name: "분류 Category" }),
      page.getByRole("menuitem", { name: "분류 Category" }),
    ].map((it) => it.element().getBoundingClientRect());
    expect(submenu!.left).toBeGreaterThanOrEqual(item!.right);
  },
);

picture(
  "empty",
  <Menu>
    <MenuTrigger render={<Button variant="subtle">숨긴 가게 Hidden</Button>} />
    <MenuContent>
      <MenuEmpty>숨긴 가게가 없어요. None.</MenuEmpty>
    </MenuContent>
  </Menu>,
  async () => {
    await openMenu("숨긴 가게 Hidden");
    await expectRingOn("menuitem", "숨긴 가게가 없어요. None.");
  },
);
