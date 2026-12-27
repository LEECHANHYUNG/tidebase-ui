---
"@tidebase-ui/react": minor
"@tidebase-ui/tokens": minor
---

테마를 바꿔도 깜빡이지 않게 하고 아이콘 버튼을 더했다.

- `data-theme`의 `light`, `dark`, `system`을 화면 전체와 일부에 쓸 수 있다. 바꾸고 저장하는 `setTheme`, 지금 값을 읽는 `useTheme`, 서버에서 쿠키를 읽는 `toTheme`, `<head>`에 넣는 `themeScript`와 CSP용 `themeScriptHash`를 더했다. `themeScript`는 페이지가 열린 뒤에도 남아, hydration 오류가 나거나 뒤로 가기로 돌아왔을 때 저장된 테마를 다시 적용한다.
- 색, 글자, 모서리, 그림자, 움직임, 높이와 여백의 토큰을 모두 더했다. 색 토큰은 늘 상태로 끝난다. `vars.color.text.onBold`는 `vars.color.text.onBold.default`로, `vars.color.border.focus`는 `vars.color.border.focus.default`로 바뀌었다. CSS 이름은 그대로다.
- `Icon`과 `IconButton`을 더했다. 아이콘은 제품이 `lucide-react`를 설치하거나 SVG를 직접 넣는다. 이름은 `label`로만 적고, `aria-label`과 `aria-labelledby`는 타입 오류가 난다.
