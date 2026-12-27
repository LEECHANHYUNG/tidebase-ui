---
"@tidebase-ui/react": minor
---

진행 막대 `ProgressBar`, 불러오는 중 `Skeleton`, 빈 화면 안내 `EmptyState`, 배너 `Banner`를 더했다.

- `ProgressBar`는 `kind`로 진행률(`progress`)과 측정값(`meter`)을 고른다. 최대를 넘은 값은 막대를 가득 채우고 글자로 진짜 비율을 말한다. 끝을 모르는 진행은 진행률에만 쓸 수 있고, 측정값에 쓰면 타입 오류가 난다.
- `Skeleton`은 글자 줄이나 네모 자리를 그린다. `SkeletonGroup`으로 감싸면 스크린리더에 불러오는 중이라고 알린다.
- `EmptyState`는 아이콘, 제목, 설명, 버튼 자리가 있다. `render`로 다른 제목 단계를 넣는다.
- `Banner`는 `tone`으로 종류를 고르고 닫기 버튼이 있다. 나중에 나타난 배너만 스크린리더가 저절로 읽는다. 닫힌 대화상자나 `<details>` 안에 있으면 처음 열릴 때 읽는다. 다른 화면으로 옮길 때 함께 온 배너에는 `announce={false}`를 적는다.
- 배너를 키보드로 닫으면 포커스가 옆자리로 간다. 화살표 키로 값이 바뀌는 묶음으로는 보내지 않는다.
- `Card`는 배너를 닫은 뒤처럼 코드로 포커스를 받았을 때 초점 테두리를 보인다. 평소 모양은 그대로다.
- 내장 문구에 `close`, `important`, `info`, `loading`, `over100`, `success`, `unknown`, `warning`이 늘었다. `Messages`를 직접 만들어 쓴다면 함께 더해야 한다.
