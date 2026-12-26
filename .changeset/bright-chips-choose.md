---
"@tidebase-ui/react": minor
---

하나를 고르는 전환 버튼 `SegmentedControl`과 여러 개를 켜고 끄는 필터 칩 `FilterChips`를 더했다. 동작 조각도 처음으로 공개한다.

- `SegmentedControl`은 언제나 하나가 골라진 라디오다. 한 줄에 같은 너비로 놓이는 모양과, 줄을 바꾸는 칩 모양이 있다. `Field` 안에서 이름표와 오류를 받고 폼으로 값을 보낸다.
- `FilterChips`는 칩마다 켜고 끈다. 폼에는 값을 넣지 않는다.
- `createSelection`을 더하고 `createRovingFocus`를 완성했다. 둘 다 `@tidebase-ui/react/experimental/behaviors`에 있다. 실험이라 사용법이 바뀔 수 있다.
- `createRovingFocus`의 `focus`가 `current`도 받는다. 메뉴가 아닌 역할은 항목마다 `value`를 적어야 한다.
- 조각으로 React 부품을 만드는 `createReactParts`를 `@tidebase-ui/react/experimental/behaviors/react`에 공개했다.
