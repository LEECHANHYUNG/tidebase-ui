---
"@tidebase-ui/react": minor
---

카드 `Card`, 배지 `Badge`, 목록 항목 `ListItem`을 더했다.

- `Card`는 카드 바탕과 모서리, 그림자를 그린다. `CardTitle`은 `<h2>`이고 `render`로 다른 제목 단계를 넣는다. 합계처럼 제목에 딸린 글은 `end`에 넣는다.
- `Badge`는 `tone`으로 뜻을 고르고 아이콘을 넣을 수 있다. 글자가 없으면 개발 중에 콘솔에서 알린다.
- `ListItem`은 아이콘, 제목, 설명, 금액이 있는 한 줄이다. `render`에 링크를 넣으면 줄 전체가 링크, `onClick`을 넣으면 버튼이 된다. `ListItemGroup`이 `<ul>`을 그린다.
- 금액은 숫자 `amount`와 부호 `amountSign`으로 받는다. 부호를 빠뜨리면 타입 오류가 난다. 쉼표, `−`와 `+`, 통화는 컴포넌트가 적는다.
