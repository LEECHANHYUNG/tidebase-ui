---
"@tidebase-ui/react": minor
"@tidebase-ui/tokens": minor
---

대화상자 `Dialog`를 더했다. 동작 조각 `createPopup`에는 뒤 화면을 막는 모달 선택지를 더했다. 둘 다 실험이라 사용법이 바뀔 수 있다.

- 제목(`DialogTitle`), 설명(`DialogDescription`), 버튼 자리(`DialogActions`), 닫기 버튼(`DialogClose`), 여는 버튼(`DialogTrigger`)을 이어 쓴다.
- 삭제 확인은 `<Dialog role="alertdialog">`로 만든다. 바깥을 눌러도 닫히지 않고, 처음 포커스가 취소 버튼에 간다. 설명이나 취소 버튼을 빠뜨리면 개발 중에 콘솔에서 알린다.
- `open`, `defaultOpen`, `onOpenChange(open, { reason })`로 열림을 직접 다루거나 맡긴다. `Esc`, 바깥 누르기, 닫기 버튼은 이유가 서로 다르다.
- 닫으면 열기 전의 자리로 포커스가 돌아간다. 그 줄이 지워졌으면 다음 줄의 같은 메뉴 버튼으로 가고, 없으면 목록 자체로 간다. 처음 갈 곳과 돌아갈 곳은 `initialFocus`와 `returnFocus`로 바꾼다.
- 여는 버튼을 여러 번 빠르게 눌러도 그 자리에 뜬 삭제 버튼이 눌리지 않는다. 열린 뒤에 새로 누르기 시작한 것만 받는다.
- 열려 있는 동안 뒤 화면이 스크롤되지 않는다.
- 뒤 화면을 덮는 색 토큰 `vars.color.bg.backdrop.default`를 더했다.

사용법이 바뀐 곳: `<MessagesProvider>`에 직접 만든 문구를 넘기던 제품은 닫기 버튼의 이름 `close`를 더해야 한다. `koMessages`를 쓰면 바꿀 것이 없다.

고친 문제:

- 닫힌 대화상자 안에 처리 중인 버튼이 있으면, 보이지 않는데도 스크린 리더가 '처리 중'을 읽고 대화상자를 연 뒤에는 읽지 않던 것. 이제 열린 뒤에 읽는다.
- 숨은 상자가 크기를 바꾸지 않고 보이게 되면, 그 안의 처리 중인 버튼을 스크린 리더가 읽지 않던 것.
- 메뉴에서 `Esc`를 누르고 있으면 겹쳐 연 메뉴가 모두 닫히던 것. 한 번 누르면 하나만 닫힌다.
