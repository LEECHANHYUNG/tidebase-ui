# tidebase-ui

휴대폰에서 주로 쓰는 웹앱을 위한 React 19 디자인 시스템입니다. 필요한 컴포넌트가 없으면 화살표 키 이동 같은 동작을 가져와 만들고, 직접 만든 화면에도 컴포넌트와 같은 색과 여백을 쓸 수 있습니다. 소비 관리 웹앱에 먼저 쓰려고 만들고 있습니다.

**아직 npm에 없어 설치할 수 없습니다.** 지금은 문서 사이트에서 써 보거나 저장소를 받아 돌려 볼 수 있습니다.

## 문서와 예제

[tidebase-ui.vercel.app](https://tidebase-ui.vercel.app)의 첫 화면에서 컴포넌트로 만든 내역 입력 화면을 바로 써 볼 수 있습니다. 컴포넌트마다 예제와 전체 코드가 있습니다. 지원하는 브라우저와 아직 확인하지 않은 환경도 첫 화면에 있습니다.

## 제품에 맞추는 방법

### 없는 컴포넌트는 동작을 가져와 만듭니다

고르기와 화살표 키 이동 같은 동작을 모양 없이 따로 불러올 수 있습니다. 아래 코드에 모양만 더하면 색을 고르는 컴포넌트가 됩니다. 화살표 키로 고르는 동작과, 고른 색을 스크린리더에 알리는 `aria-checked`가 이미 들어 있습니다.

```tsx
"use client";

import { createRovingFocus, createSelection } from "@tidebase-ui/react/experimental/behaviors";
import { createReactParts } from "@tidebase-ui/react/experimental/behaviors/react";

const picker = createReactParts("ColorPicker", (_id, value: string) =>
  createSelection({
    role: "radiogroup",
    name: { label: "분류 색" },
    value,
    items: createRovingFocus({ itemRole: "radio", keys: "both" }),
  }),
);
const Group = picker.part("group", "div");
const Item = picker.part("item", "button");

export function ColorPicker() {
  return (
    <picker.Root options="orange">
      <Group>
        <Item options={{ value: "orange" }}>주황</Item>
        <Item options={{ value: "blue" }}>파랑</Item>
      </Group>
    </picker.Root>
  );
}
```

`experimental`이 붙은 동안은 이름과 사용법이 바뀔 수 있습니다. 모양까지 넣은 예제는 [동작 조각](https://tidebase-ui.vercel.app/behaviors)에 있습니다.

### 버튼 모양 그대로 제품의 링크를 씁니다

`render`에 링크를 넣으면 버튼 모양의 링크가 됩니다. 아래는 Next.js의 `Link`를 넣은 예입니다. tidebase-ui는 Next.js를 직접 불러오지 않습니다.

```tsx
import { Button } from "@tidebase-ui/react";
import Link from "next/link";

export const ToHistory = () => <Button render={<Link href="/history" />}>내역 보기</Button>;
```

### 직접 만든 화면에도 같은 색과 여백을 씁니다

컴포넌트가 쓰는 값이 CSS 변수로 나와 있습니다. 이 [토큰](https://tidebase-ui.vercel.app/tokens)으로 화면을 만들면 테마를 바꿀 때 함께 바뀝니다.

```css
.summary {
  padding: var(--tide-space-card);
  border-radius: var(--tide-radius-card);
  background: var(--tide-color-bg-card);
  color: var(--tide-color-text-neutral);
}
```

`data-theme`은 어느 태그에나 적을 수 있습니다. 아래는 이 부분만 어둡게 그립니다. 앱 전체의 테마를 바꾸고 저장하는 방법은 [테마](https://tidebase-ui.vercel.app/theme)에 있습니다.

```tsx
<section className="summary" data-theme="dark">
  <p>이번 달 쓴 돈</p>
  <Button>자세히</Button>
</section>
```

## 저장소에서 돌려 보기

Node.js 26과 pnpm이 필요합니다. pnpm이 없으면 `npm install -g pnpm`으로 설치합니다. 저장소에 적힌 pnpm 버전은 저절로 내려받습니다.

```bash
git clone https://github.com/LEECHANHYUNG/tidebase-ui.git
cd tidebase-ui
pnpm install
pnpm docs:dev
```

`http://localhost:3000`에 문서 사이트가 열립니다.

컴포넌트를 고치며 볼 때는 `pnpm storybook`을 실행하고 `http://localhost:6006`을 엽니다. `packages/react`의 코드를 저장하면 다시 빌드합니다.

## 라이선스

[MIT](./LICENSE)
