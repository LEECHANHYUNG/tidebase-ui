---
"@tidebase-ui/react": minor
---

메뉴 `Menu`를 완성했다. 동작 조각 `createPopup`과 `createPosition`의 모양을 정하고 `createTypeahead`를 더했다. 모두 실험이라 사용법이 바뀔 수 있다.

- 하위 메뉴(`MenuSub`, `MenuSubTrigger`), 켜고 끄는 항목(`MenuCheckboxItem`), 하나만 고르는 항목(`MenuRadioGroup`, `MenuRadioItem`), 링크 항목(`MenuItem`의 `render`), 비활성 항목, 제목이 있는 묶음(`MenuGroup`), 구분선(`MenuSeparator`), 항목이 없을 때의 안내(`MenuEmpty`)를 더했다.
- 메뉴 버튼을 `<MenuTrigger render={<IconButton label="더 보기"><Ellipsis /></IconButton>} />`처럼 그린다. 버튼의 이름이 메뉴의 이름도 된다.
- `open`, `defaultOpen`, `onOpenChange(open, { reason })`로 열림을 직접 다루거나 맡긴다. `<MenuContent>`는 열려 있을 때만 그려도 된다.
- 글자를 치면 그 글자로 시작하는 항목으로 간다. 한글은 `ㅅㅣㄱ`처럼 자모를 이어 친 대로 찾는다. 다른 글로 찾게 하려면 `searchText`를 적는다.
- 고른 뒤 닫을지는 `closeOnSelect`, 끝에서 처음으로 돌아갈지는 `wrap`으로 정한다.

사용법이 바뀐 곳: `createPopup`의 `open("last")`는 `open("program", { focus: "last" })`가 되었다. 부품이 아직 화면에 없을 때 `open()`을 불러도 오류가 나지 않고, 부품이 놓이면 뜬다. `<MenuContent>`에는 이제 모양이 있다.

고친 문제:

- `<MenuContent>`에 준 최대 크기, 바깥 여백, `aria-label`이 무시되던 것.
- CSS `zoom`이 걸린 곳에서 메뉴가 떨리던 것.
- `overflow` 상자 밖으로 나온 버튼이 스크롤로 사라져도 메뉴가 남던 것.
- 메뉴 버튼의 `<label>`을 누르면 닫혔다가 다시 열리던 것.
- 입력창에 포커스를 둔 채 메뉴가 열려 있으면 `Shift`와 화살표로 글자를 고를 수 없던 것.
- 겹쳐 연 것이 `Esc` 한 번에 모두 닫히던 것.
- 항목에서 `Enter`를 누르고 있으면 포커스를 넘겨받은 버튼까지 눌리던 것.
- 메뉴 버튼의 이름이나 부품을 빠뜨려도 아무 말이 없던 것. 개발 중에 콘솔에서 알린다.
- `render`에 넣은 컴포넌트가 1초가 지나도 아무것도 그리지 않으면, 개발 중에 그 까닭일 수 있는 것을 함께 알린다. 늦게 그리는 컴포넌트에는 1초 동안 알리지 않는다.
