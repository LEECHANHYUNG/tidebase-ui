---
"@tidebase-ui/react": minor
---

체크박스 `Checkbox`와 묶음 `CheckboxGroup`, 스위치 `Switch`를 더했다.

- `Field` 안에 넣으면 이름표가 옆에 놓이고, 이름표를 눌러도 바뀐다. 누르는 곳은 높이가 44px 이상이다.
- 폼에는 HTML의 체크박스와 똑같이 들어간다. 묶음은 `name` 하나로 켜진 값을 모두 보낸다.
- `checked`와 `onCheckedChange`, 묶음은 `value`와 `onValueChange`로 직접 다룬다. 폼을 초기화해도 제품의 값과 화면이 어긋나지 않는다.
- `indeterminate`는 일부만 선택된 모양을 보여 준다. 몇 개가 켜졌는지는 제품이 센다.
- `readOnly`는 바꿀 수 없지만 폼에는 들어가고, `required`와 `validate`를 검사하지 않는다.

입력창에 오류가 보이는 동안 제품의 `validate`가 예외를 던지면 화면 전체가 사라지던 문제를 고쳤다. 보이던 오류가 남고, 예외는 브라우저의 `error` 이벤트로 전해진다.

제품이 `onValueChange`나 `onChange`에서 새 값을 받기 전에 폼을 보내면, 검사하지 않은 옛 값이 보내지던 문제를 고쳤다. 이제 보낸 값과 검사한 값이 같다.
