---
"@tidebase-ui/react": patch
---

달러처럼 소수가 있는 통화에서 무한대가 `$Infinity`로 보이던 문제를 고쳤다. `AmountField`는 폼으로도 `Infinity`를 보냈다. 이제 원화와 똑같이 `AmountField`와 `ListItem`의 금액이 빈칸이 되고, 폼은 빈 값을 보내고, 개발 중에는 콘솔에 오류가 나온다.
