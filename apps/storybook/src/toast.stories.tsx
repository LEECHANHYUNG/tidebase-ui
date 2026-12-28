import type { Meta, StoryObj } from "@storybook/react-vite";
import { BottomTabs, BottomTabsItem, Button } from "@tidebase-ui/react";
import { closeToast, showToast, Toast, type ToastOptions } from "@tidebase-ui/react/experimental";
import { ChartNoAxesColumn, Menu, Plus } from "lucide-react";
import { useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

const undo = { label: "되돌리기", onSelect: () => showToast({ title: "되돌렸어요" }) };

/** The part of the page that was used last. A story shows twice, but there is one toast. */
let used: object | undefined;
const parts = new Set<() => void>();

/** Draws the toast in the theme in which something was pressed. */
function OneToast({ part }: { part: object }) {
  const isUsed = useSyncExternalStore(
    (listener) => {
      parts.add(listener);
      return () => void parts.delete(listener);
    },
    () => used === part,
  );
  return isUsed && <Toast />;
}

function Trial({ toasts }: { toasts: Record<string, ToastOptions> }) {
  const [part] = useState(() => ({}));
  const show = (options: ToastOptions) => {
    flushSync(() => {
      used = part;
      for (const listener of parts) listener();
    });
    showToast(options);
  };
  return (
    <>
      {Object.entries(toasts).map(([name, options]) => (
        <Button key={name} variant="subtle" onClick={() => show(options)}>
          {name}
        </Button>
      ))}
      <OneToast part={part} />
    </>
  );
}

const meta = {
  title: "Toast (experimental)",
  component: Trial,
  args: { toasts: { 저장했어요: { title: "저장했어요" } } },
  argTypes: { toasts: { control: "object" } },
} satisfies Meta<typeof Trial>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Contents: Story = {
  args: {
    toasts: {
      글만: { title: "저장했어요" },
      설명까지: { title: "내역을 옮겼어요", description: "12월에서 11월로" },
      버튼까지: {
        title: "내역을 지웠어요",
        description: "모퉁이 식당 8,500원",
        action: undo,
      },
    },
  },
};

export const LongText: Story = {
  args: {
    toasts: {
      "긴 글": {
        title: "모퉁이 식당 세 번째 골목 안쪽 지점의 내역을 지웠어요",
        description: "가나다라마바사아자차카타파하가나다라마바사아자차카타파하",
        action: { ...undo, label: "지운 내역 모두 되돌리기" },
      },
    },
  },
};

/** It is right above the bar, and at the end of the screen once that is gone. */
export const AboveTheTabs: Story = {
  args: { toasts: { 지우기: { title: "내역을 지웠어요", action: undo } } },
  render: function AboveTheTabs(args) {
    const [hidden, setHidden] = useState(false);
    return (
      <>
        <Trial {...args} />
        <Button variant="subtle" onClick={() => setHidden(!hidden)}>
          아래쪽 탭 {hidden ? "보이기" : "숨기기"}
        </Button>
        <BottomTabs
          aria-label="주요 화면"
          hidden={hidden}
          style={{ position: "fixed", insetInline: 0 }}
        >
          <BottomTabsItem icon={<ChartNoAxesColumn />} render={<a href="#summary" />}>
            요약
          </BottomTabsItem>
          <BottomTabsItem icon={<Menu />} current render={<a href="#list" />}>
            내역
          </BottomTabsItem>
          <BottomTabsItem icon={<Plus />} render={<a href="#more" />}>
            추가
          </BottomTabsItem>
        </BottomTabs>
      </>
    );
  },
};

/** The browser blocks everything outside of the dialog, but not the toast. */
export const WithAModalDialog: Story = {
  args: { toasts: { 지우기: { title: "내역을 지웠어요", action: undo } } },
  render: function WithAModalDialog(args) {
    const dialog = useRef<HTMLDialogElement>(null);
    return (
      <>
        <Button onClick={() => dialog.current?.showModal()}>대화상자 열기</Button>
        <dialog ref={dialog} aria-label="내역">
          <Trial {...args} />
          <Button variant="subtle" onClick={() => dialog.current?.close()}>
            닫기
          </Button>
        </dialog>
      </>
    );
  },
};

export const Closing: Story = {
  args: { toasts: { 보이기: { title: "저장했어요" } } },
  render: (args) => (
    <>
      <Trial {...args} />
      <Button variant="subtle" onClick={closeToast}>
        코드로 닫기
      </Button>
    </>
  ),
};
