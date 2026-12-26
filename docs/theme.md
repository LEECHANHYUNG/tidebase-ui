# 테마 쓰는 법

테마는 `<html data-theme="…">`의 값으로 정해진다. 값은 `light`, `dark`, `system` 세 가지이고, `system`은 CSS만으로 기기 설정을 따라간다. 고른 값은 `tide-theme` 쿠키 하나에 저장한다.

## 1. 모든 페이지의 `<head>`에 스크립트를 넣는다

스크립트는 화면을 그리기 전에 저장된 테마를 적용하고, 쿠키의 기한을 다시 늘린다. **`<body>` 끝이나 `useEffect`로 옮기면 다른 색이 먼저 보인다.** 페이지가 열려 있는 동안에도 남아서 아래 두 경우에 저장된 테마를 다시 적용한다.

- **hydration 오류:** 서버와 브라우저가 그린 글자가 다르면 React가 페이지를 다시 그리면서 `<html>`을 코드에 적힌 `data-theme`으로 되돌린다.
- **뒤로 가기와 앞으로 가기:** 브라우저가 떠났던 페이지를 메모리에서 되살리면 스크립트가 다시 돌지 않는다. 그 사이 다른 페이지에서 테마를 바꿨을 수 있다.

### 정적 페이지

페이지를 미리 만들 때는 누가 볼지 모르므로 `system`으로 적어 둔다.

```tsx
import { themeScript } from "@tidebase-ui/react";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" data-theme="system" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
```

`suppressHydrationWarning`이 필요한 까닭은 React가 시작하기 전에 스크립트가 `data-theme`을 바꾸기 때문이다. 서버가 만든 HTML과 다르다는 경고를 `<html>` 태그에서만 끈다. 안쪽 태그의 경고는 그대로 나온다.

### 쿠키를 읽는 서버 페이지

HTML에 처음부터 맞는 테마가 들어가서 자바스크립트가 꺼져 있어도 색이 맞다. 쿠키에는 무엇이든 들어 있을 수 있으니 꼭 `toTheme`을 거친다. 모르는 값은 `system`이 된다.

```tsx
import { themeCookieName, themeScript, toTheme } from "@tidebase-ui/react";
import { cookies } from "next/headers";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const theme = toTheme((await cookies()).get(themeCookieName)?.value);
  return (
    <html lang="ko" data-theme={theme}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
```

## 2. 테마를 바꾸고 읽는다

```tsx
"use client";

import { setTheme, type Theme, useTheme } from "@tidebase-ui/react";

export function ThemePicker({ onServer }: { onServer?: Theme }) {
  const theme = useTheme(onServer);
  return (
    <button type="button" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
      지금: {theme}
    </button>
  );
}
```

- **서버 페이지:** 서버가 `toTheme`으로 읽은 값을 `useTheme`에 넘긴다. 첫 화면부터 맞는 값이 나온다.
- **정적 페이지:** 넘길 값이 없다. `useTheme`은 처음에 `system`이었다가 React가 시작하면 실제 값이 된다. 색은 처음부터 맞고, 고른 버튼 표시처럼 이 값으로 그리는 것만 잠깐 다르다.

## 3. 화면 일부만 다른 테마로

어느 태그에나 `data-theme`을 적을 수 있고, 몇 겹이든 가장 가까운 값이 이긴다. 그 안에서 연 메뉴도 같은 테마다. 바탕과 글자의 색은 저절로 칠해지지 않으니 함께 적는다.

```css
.preview {
  background: var(--tide-color-bg-page);
  color: var(--tide-color-text-neutral);
}
```

## 엄격한 CSP

`script-src`에 스크립트의 해시값을 적으면 `unsafe-inline` 없이 실행된다. 스크립트가 바뀌면 값도 바뀌므로 복사하지 말고 불러와서 쓴다.

```ts
import { themeScriptHash } from "@tidebase-ui/react";

const policy = `script-src 'self' '${themeScriptHash}'`;
```

Next.js는 정적 페이지에 자기 인라인 스크립트도 넣는다. 그 스크립트를 허용하는 방법은 Next.js 문서를 따른다.

## 알아 둘 것

- **Safari에서는 7일 넘게 열지 않으면 고른 테마가 사라지고 `system`으로 돌아간다.** Safari는 [7일 동안 쓰지 않은 사이트](https://webkit.org/tracking-prevention/)에서 자바스크립트로 쓴 쿠키를 지운다. 1번의 스크립트가 있는 페이지를 열 때마다 쿠키를 새로 쓴다. 홈 화면에 추가한 웹앱은 지우는 대상이 아니다.
- `<html>`에 `data-theme`이 없으면 밝은 테마다.
- 미리 보기처럼 저장하지 않고 `<html>`의 `data-theme`을 직접 바꿔도 된다. 새로 고치거나 1번의 두 경우가 생기면 저장된 테마로 돌아간다. 다만 속성을 지우고 곧바로 다시 적으면 React가 되돌린 것과 구별할 수 없어 저장된 테마가 적용된다. 지우지 말고 값만 바꾼다.
