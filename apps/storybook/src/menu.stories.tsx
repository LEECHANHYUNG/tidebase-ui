import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button, IconButton } from "@tidebase-ui/react";
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuEmpty,
  MenuGroup,
  MenuItem,
  type MenuProps,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubTrigger,
  MenuTrigger,
} from "@tidebase-ui/react/experimental";
import { Ellipsis } from "lucide-react";
import { useState } from "react";

const nothing = () => {};

const trigger = (name: string) => (
  <MenuTrigger
    render={
      <Button variant="subtle" tone="neutral">
        {name}
      </Button>
    }
  />
);

const actions = (
  <>
    <MenuItem onSelect={nothing}>고치기</MenuItem>
    <MenuItem onSelect={nothing}>복사하기</MenuItem>
    <MenuSeparator />
    <MenuItem onSelect={nothing}>지우기</MenuItem>
  </>
);

const meta = {
  title: "Menu (experimental)",
  component: Menu,
  args: {
    children: (
      <>
        {trigger("내역 고치기")}
        <MenuContent>{actions}</MenuContent>
      </>
    ),
  },
  argTypes: {
    wrap: { control: "boolean" },
    open: { control: false },
    defaultOpen: { control: false },
    children: { control: false },
  },
} satisfies Meta<typeof Menu>;

export default meta;
/** `Omit` makes one type of the two that `open` and `defaultOpen` have. */
type Story = StoryObj<Omit<MenuProps, never>>;

export const Playground: Story = {};

/** One theme only, because opening one of two menus closes the other. */
export const OpenAtFirst: Story = { args: { defaultOpen: true } };

export const FromAnIconButton: Story = {
  args: {
    children: (
      <>
        <MenuTrigger
          render={
            <IconButton label="새벽김밥 더 보기" variant="subtle" tone="neutral">
              <Ellipsis />
            </IconButton>
          }
        />
        <MenuContent>{actions}</MenuContent>
      </>
    ),
  },
};

export const Submenus: Story = {
  args: {
    children: (
      <>
        {trigger("새벽김밥")}
        <MenuContent>
          <MenuItem onSelect={nothing}>고치기</MenuItem>
          <MenuSub>
            <MenuSubTrigger>분류 바꾸기</MenuSubTrigger>
            <MenuContent>
              <MenuItem onSelect={nothing}>식비</MenuItem>
              <MenuItem onSelect={nothing}>교통</MenuItem>
              <MenuSub>
                <MenuSubTrigger>다른 분류</MenuSubTrigger>
                <MenuContent>
                  <MenuItem onSelect={nothing}>경조사</MenuItem>
                  <MenuItem onSelect={nothing}>반려동물</MenuItem>
                </MenuContent>
              </MenuSub>
            </MenuContent>
          </MenuSub>
        </MenuContent>
      </>
    ),
  },
};

export const ItemsToChoose: Story = {
  args: {
    children: (
      <>
        {trigger("보기 설정")}
        <MenuContent>
          <MenuGroup label="함께 보기">
            <MenuCheckboxItem defaultChecked>수입</MenuCheckboxItem>
            <MenuCheckboxItem>이체</MenuCheckboxItem>
            <MenuCheckboxItem defaultChecked disabled>
              지출
            </MenuCheckboxItem>
          </MenuGroup>
          <MenuSeparator />
          <MenuRadioGroup label="순서" defaultValue="new">
            <MenuRadioItem value="new">최근 내역부터</MenuRadioItem>
            <MenuRadioItem value="amount">큰 금액부터</MenuRadioItem>
          </MenuRadioGroup>
        </MenuContent>
      </>
    ),
  },
};

export const Links: Story = {
  args: {
    children: (
      <>
        {trigger("이동")}
        <MenuContent>
          <MenuItem render={<a href="#budget">예산</a>} />
          <MenuItem render={<a href="#history">지난 내역</a>} />
          <MenuItem disabled render={<a href="#report">보고서</a>} />
        </MenuContent>
      </>
    ),
  },
};

export const Disabled: Story = {
  args: {
    children: (
      <>
        {trigger("지난달 내역")}
        <MenuContent>
          <MenuItem onSelect={nothing}>영수증 보기</MenuItem>
          <MenuItem disabled onSelect={nothing}>
            고치기
          </MenuItem>
          <MenuSub>
            <MenuSubTrigger disabled>분류 바꾸기</MenuSubTrigger>
            <MenuContent>
              <MenuItem onSelect={nothing}>식비</MenuItem>
            </MenuContent>
          </MenuSub>
        </MenuContent>
      </>
    ),
  },
};

export const TriggerOutOfUse: Story = {
  render: () => (
    <>
      <Menu>
        <MenuTrigger render={<Button disabled>비활성</Button>} />
        <MenuContent>{actions}</MenuContent>
      </Menu>
      <Menu>
        <MenuTrigger render={<Button pending>저장하는 중</Button>} />
        <MenuContent>{actions}</MenuContent>
      </Menu>
    </>
  ),
};

export const Empty: Story = {
  args: {
    children: (
      <>
        {trigger("숨긴 가게")}
        <MenuContent>
          <MenuEmpty>숨긴 가게가 없어요.</MenuEmpty>
        </MenuContent>
      </>
    ),
  },
};

/** Scrolls inside, and long words do not take it off the screen. */
export const ManyAndLongItems: Story = {
  args: {
    children: (
      <>
        {trigger("가게 고르기")}
        <MenuContent>
          <MenuItem onSelect={nothing}>
            모퉁이 식당 세 번째 골목 안쪽 지점에서 받은 영수증 모두 보기
          </MenuItem>
          {Array.from({ length: 30 }, (_, index) => (
            <MenuItem key={index} onSelect={nothing}>
              {`${index + 1}번째 가게`}
            </MenuItem>
          ))}
        </MenuContent>
      </>
    ),
  },
};

/** The product keeps `open`, and shows why it changed. */
export const HeldByTheProduct: Story = {
  render: function Render() {
    const [isOpen, setOpen] = useState(false);
    const [last, setLast] = useState("아직 없음");
    return (
      <>
        <Menu
          open={isOpen}
          onOpenChange={(open, { reason }) => {
            setOpen(open);
            setLast(`${open ? "열림" : "닫힘"}: ${reason}`);
          }}
        >
          {trigger("내역 고치기")}
          <MenuContent>{actions}</MenuContent>
        </Menu>
        <output aria-label="마지막 이유">{last}</output>
      </>
    );
  },
};
