# 새 컴포넌트를 더하는 순서

버튼(`packages/react/src/button.tsx`)이 본보기다. 새 컴포넌트는 버튼의 파일을 옆에 두고 같은 순서로 만든다. 왜 이렇게 하는지는 [결정 기록](./adr/)에 있다.

## 순서

1. **토큰.** 시안의 값을 `packages/tokens/src/primitives.ts`에 적고, `semantic.ts`에서 뜻으로 이름 지어 밝은 테마와 어두운 테마에 함께 더한다. 글자와 바탕의 짝이 늘면 `test/tokens.test.ts`의 명암비 검사에도 더한다. `hover` 같은 상태는 `default` 아래가 아니라 옆에 더한다. `text.brand.default`를 `text.brand.default.hover`처럼 늘리면 이미 있는 CSS 이름이 바뀐다.
2. **스타일.** `packages/react/src/<이름>.css.ts`에 `vars`만 써서 적는다. 레이어는 빌드가 씌우므로 적지 않는다. 초점 표시는 `shared.css.ts`의 `focusRing`을 쓴다. 맨 바깥 태그에 `display`를 적으면 제품이 `hidden`으로 숨겨도 그대로 보이니, `"&[hidden]": { display: "none" }`을 함께 적고 숨겨지는지 테스트로 확인한다. `Button`에 클래스를 더해 모양을 바꿀 때는 선택자에 `button.css.ts`의 `root`를 함께 적는다. 적지 않으면 파일 이름이 `button`보다 앞서는 컴포넌트의 스타일이 진다.
3. **컴포넌트.** `packages/react/src/<이름>.tsx`에 만든다. prop마다 영어로 설명을 단다. 태그를 바꿀 수 있으면 `render.ts`의 `useRender`를, 화면 변화를 소리로 알려야 하면 `announce.ts`를 쓴다. 여닫기나 화살표 키 같은 동작이 있으면 `behaviors/`의 조각을 `create-react-parts.tsx`로 잇는다. 본보기는 `menu.tsx`다.
4. **내보내기.** 단순한 컴포넌트는 `src/index.ts`, 직접 확인할 컴포넌트는 `src/experimental.ts`에 더한다. 어느 쪽인지는 [결정 목록](./decisions.md)의 '완성도'에 있다.
5. **테스트.** `packages/react/test/<이름>.browser.test.tsx`에서 공개 주소로 불러와 사용자가 하는 대로 누르고 친다. 상태마다 `expectAccessible`로 axe를 돌리고, 서버 렌더링할 모습은 `fixture.tsx`에 더한다. 포커스를 옮길 때는 `keys.ts`의 `TAB`을 쓴다.
6. **Storybook.** `apps/storybook/src/<이름>.stories.tsx`에 모든 모양과 상태를 넣는다. 두 테마는 저절로 함께 나온다.
7. **시험 앱.** 서버 컴포넌트, 화면 키보드, 터치처럼 진짜 Next.js나 휴대폰에서 달라질 것이 있으면 `apps/trial`에 화면과 테스트를 더한다. 사람만 확인할 수 있는 것은 [직접 확인할 것](./manual-checks.md)에 적는다.

## 명령

모두 저장소 루트에서 돌린다. 필요한 빌드는 먼저 저절로 돈다.

| 명령 | 하는 일 |
| --- | --- |
| `pnpm test` | 토큰, 빌드 검사, 린트 규칙, 컴포넌트 테스트와 axe(Chromium) |
| `pnpm test:firefox`, `pnpm test:webkit` | 컴포넌트 테스트를 다른 브라우저로 |
| `pnpm test:trial` | Next.js의 개발 서버와 배포용 서버에서 시험 앱 확인 |
| `pnpm lint`, `pnpm format` | Biome 검사, 고치기 |
| `pnpm typecheck` | 타입 검사 |
| `pnpm build` | 패키지, 시험 앱, Storybook 빌드 |
| `pnpm storybook` | Storybook을 열어 두고 고치면서 보기 |

브라우저가 없다는 오류가 나면 `pnpm --filter @tidebase-ui/react exec playwright install chromium firefox webkit`을 한 번 돌린다.

## 빌드나 린트가 막을 때

- **`needs "use client"`:** 훅이나 이벤트를 쓰는 파일인데 표시가 없다. 공개된 파일에서 처음 만나는 파일 맨 위에 적는다.
- **`does not need "use client"`:** 브라우저 전용 코드가 없거나, 이미 표시된 파일만 불러오는 파일이다. 지운다.
- **다른 패키지를 감싼 파일:** `react`와 `react-dom` 말고 다른 패키지를 쓰면 표시가 필요한지 빌드가 알지 못한다. 그 패키지가 브라우저에서만 도는지 보고 직접 정한다.
- **`sideEffects`:** `package.json`의 `sideEffects`에는 CSS만 적는다.
- **`Use a color token instead of a raw color`:** 색을 직접 적었다. 1번으로 돌아가 토큰을 더한다.
- **`isn't specified in ... package.json`:** 쓰는 패키지의 `package.json`에 없는 의존성이다. 그 패키지에 적는다. 여러 패키지가 쓰는 버전은 `pnpm-workspace.yaml`의 `catalog`에 있다.
