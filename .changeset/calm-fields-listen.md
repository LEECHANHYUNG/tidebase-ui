---
"@tidebase-ui/react": minor
---

입력 틀 `Field`, 글 입력창 `TextField`, 여러 줄 입력 `Textarea`를 더했다.

- `Field`가 이름표, 설명, 오류를 입력창에 잇는다. 서버가 만든 HTML에도 이어져 있다.
- 폼을 보낼 때 브라우저의 검사와 직접 만든 `validate`를 함께 돌리고, 틀린 곳을 모두 보여 준 뒤 첫 번째 칸에 포커스를 옮긴다. 브라우저의 문구는 `errorMessages`로 바꾼다.
- 서버의 오류는 `error`에 넣는다. 값을 고치면 사라지고, 다시 보내서 같은 오류가 오면 다시 보인다.
- 한글을 조합하는 중에 누른 `Enter`는 폼을 보내지 않고 `onKeyDown`도 실행하지 않는다.
- 내장 문구에 `required`("Required", "필수")가 늘었다. `koMessages` 대신 문구 묶음을 처음부터 직접 만들었다면 `required`도 적어야 한다.
