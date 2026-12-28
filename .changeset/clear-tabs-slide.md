---
"@tidebase-ui/react": minor
---

위쪽 탭 `Tabs`와 아래쪽 탭 `BottomTabs`를 더했다.

- `Tabs`는 같은 화면에서 여러 내용 중 하나를 보여 준다. 화살표 키로 옮기면 바로 바뀌고, `activation="manual"`이면 `Space`나 `Enter`를 눌러야 바뀐다. `orientation`으로 세로로 놓는다.
- `TabsTab`의 `render`에 링크를 넣으면 탭마다 주소가 생긴다. `TabsPanel`의 `keepMounted`는 적던 글을 남긴다. 서버가 새 내용을 보내는 동안에는 앞의 내용과 포커스가 남는다.
- 선택 표시는 새로 고른 탭으로 미끄러진다. 자바스크립트가 준비되기 전에도 보이고, '동작 줄이기'에서는 미끄러지지 않는다.
- 탭 안의 배너를 키보드로 닫으면 포커스가 그 탭의 내용으로 간다. 고른 탭과 스크롤 자리는 그대로다.
- `BottomTabs`는 화면 아래에 붙어 주요 화면으로 옮겨 주는 링크 묶음이다. 페이지 끝의 내용과 iPhone의 홈 막대를 가리지 않는다.

실험 주소의 동작 조각도 넓혔다.

- `createSelection`이 `role: "tablist"`를 받고, 새 조각 `createTabPanels`가 탭과 내용을 잇는다. 탭은 링크여도 된다.
- `createRovingFocus`에 `keys()`와 `update({ keys })`가 생겼다. Shadow DOM 안에서 포커스가 있는 항목을 다시 그리면 `Tab`이 갈 항목이 바뀌던 문제를 고쳤다.
- `createReactParts`에 태그를 직접 그리는 부품을 위한 `usePart`가 생겼다. 돌려주는 `ref`는 함수이고, 태그가 새로 그려져도 다시 잇는다.
- `createSelection`을 `controlled`로 쓸 때, 바깥에서 값을 바꾸기 전에 원래 고른 것으로 돌아가면 그 값으로도 `onValueChange`가 불린다. 전에는 불리지 않아 떠난 항목이 골라졌다. 전환 버튼 `SegmentedControl`도 같다.
