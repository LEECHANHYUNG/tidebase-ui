# 새 컴포넌트를 더하는 순서

버튼(`packages/react/src/button.tsx`)이 본보기다. 새 컴포넌트는 버튼의 파일을 옆에 두고 같은 순서로 만든다. 왜 이렇게 하는지는 [결정 기록](./adr/)에 있다.

## 순서

1. **토큰.** 먼저 `packages/tokens/src/semantic.ts`에 쓸 토큰이 있는지 본다. 없으면 시안의 값을 `primitives.ts`에 적고, `semantic.ts`에서 뜻으로 이름 지어 밝은 테마와 어두운 테마에 함께 더한다.
   - **색은 늘 상태로 끝난다.** 상태가 하나뿐이어도 `card: { default: … }`로 적고, 상태를 더할 때는 `default` 옆에 `hover`를 적는다. 그래야 이미 있는 `vars` 경로와 CSS 이름이 바뀌지 않는다. 어기면 타입 오류가 난다. 세기가 `default`이면 그 칸은 뺀다. 기본 글자는 `text.neutral.default`, 옅은 글자는 `text.neutral.subtle.default`다.
   - **글자, 아이콘, 테두리, 분류 색을 더하면** `test/pairs.ts`에 어느 바탕 위에 놓이는지 적는다. 적지 않으면 테스트가 실패한다. 새 바탕을 더해도 그 위에 놓일 글자와 함께 적는다.
   - 이름의 목록은 `test/names.txt`에 있다. `packages/tokens`에서 `pnpm exec vitest run -u`로 다시 만들고, 이미 있던 줄이 사라지지 않았는지 본다.
2. **스타일.** `packages/react/src/<이름>.css.ts`에 `vars`만 써서 적는다. 레이어는 빌드가 씌우므로 적지 않는다. 초점 표시는 `shared.css.ts`의 `focusRing`을 쓴다. 맨 바깥 태그에 `display`를 적으면 제품이 `hidden`으로 숨겨도 그대로 보이니, `"&[hidden]": { display: "none" }`을 함께 적고 숨겨지는지 테스트로 확인한다. `Button`에 클래스를 더해 모양을 바꿀 때는 선택자에 `button.css.ts`의 `root`를 함께 적는다. 적지 않으면 파일 이름이 `button`보다 앞서는 컴포넌트의 스타일이 진다. 본보기는 `icon-button.css.ts`다. 테마를 구분하는 스타일은 적지 않는다. 색 토큰이 [테마](../apps/docs/content/docs/theme.mdx)를 따라간다.
3. **컴포넌트.** `packages/react/src/<이름>.tsx`에 만든다. prop마다 영어로 설명을 단다. 태그를 바꿀 수 있으면 `render.ts`의 `useRender`를, 화면 변화를 소리로 알려야 하면 `announce.ts`를 쓴다. 여닫기, 고르기, 화살표 키 같은 동작이 있으면 `behaviors/`의 조각을 `create-react-parts.tsx`로 잇는다. 본보기는 `menu.tsx`와 `segmented-control.tsx`다. 값을 받는 컴포넌트는 아래 ['입력 틀에 잇기'](#입력-틀에-잇기)를 따른다. 스크린리더가 읽는 문구를 안에 넣으면 `messages.tsx`의 `Messages`와 `ko.ts`에 함께 더하고, 제품이 바꿀 수 있게 prop도 둔다. 한쪽에만 더하면 타입 오류가 난다.
4. **내보내기.** 단순한 컴포넌트는 `src/index.ts`, 직접 확인할 컴포넌트는 `src/experimental.ts`에 더한다. 어느 쪽인지는 [결정 목록](./decisions.md)의 '완성도'에 있다.
5. **테스트.** `packages/react/test/<이름>.browser.test.tsx`에서 공개 주소로 불러와 사용자가 하는 대로 누르고 친다. 상태마다 `expectAccessible`로 axe를 돌리고, 서버 렌더링할 모습은 `fixture.tsx`에 더한다. 포커스를 옮길 때는 `keys.ts`의 `TAB`을 쓴다. 타입이 막아야 하는 실수가 있으면 `<이름>.types.tsx`에 `@ts-expect-error`로 적는다. `pnpm typecheck`가 확인한다. 테두리나 색으로 상태를 보여 주면 `forced-colors.browser.test.tsx`에 더해 Windows 고대비 모드에서도 보이는지 확인한다.
6. **기준 사진.** `packages/react/test/<이름>.visual.test.tsx`에서 `picture.tsx`의 `picture`로 2~5가지 모습을 찍는다. 두 테마는 저절로 함께 찍는다. 본보기는 `button.visual.test.tsx`다.
   - 모든 조합을 찍지 않는다. 단순한 것은 한 장에 모으고, 메뉴처럼 열리는 것은 상태마다 따로 찍는다. 예시 화면 전체는 찍지 않는다.
   - 내용의 크기만큼 찍는다. 메뉴처럼 위에 열리거나 틀 밖에 그려지는 것이 있으면 저절로 화면 전체(390×664)를 찍는다. 화면도 벗어나면 `It does not fit on the screen`으로 실패하니 화면 안에 들어오게 한다.
   - 글꼴은 저절로 기다린다. 입력창의 값과 셋째 인자에서 친 글자도 그렇다.
   - 움직임은 저절로 멈추고, 글자 커서는 저절로 숨는다. 오늘 날짜처럼 바뀌는 값은 고정한다. 브라우저의 언어로 나오는 글(기본 오류 문구, 날짜 칸)은 넣지 않는다.
   - 누르거나 열어야 나오는 모습은 셋째 인자에서 만들고, 정말 그 상태가 됐는지 `expect`로 확인한다. 확인하지 않으면 잘못된 모습이 기준이 된다.
   - 사진은 내 컴퓨터에서 만들지 않는다. PR을 열고 [기준 사진 넣기](#기준-사진-넣기)를 따른다.
7. **Storybook.** `apps/storybook/src/<이름>.stories.tsx`에 모든 모양과 상태를 넣는다. 두 테마는 저절로 함께 나온다. 스토리는 가로로 놓이므로, 너비를 채우는 컴포넌트는 너비를 정한 상자에 넣는다. 본보기는 `field.stories.tsx`다.
8. **문서 글과 prop 표.** 문서 사이트(`apps/docs`)에 한국어 글을 더한다. 본보기는 `button.mdx`다.
   - **예제:** `examples/<이름>/<예제>.tsx`에 하나씩 만들고 `examples/index.ts`에 적는다. 화면에 나오는 것과 글에 나오는 코드가 같은 파일이다. 글에는 `export default function`이 돌려주는 JSX만 보이고, 파일 전체는 '전체 코드'로 펼친다. JSX를 돌려주지 않거나 백틱으로 감싼 글이 여러 줄이면 자르지 않고 파일 전체가 보인다. `variant`처럼 값을 고르는 prop은 예제를 하나씩 나누고, 화면의 글자를 값의 이름으로 적는다. `index.ts`에 처음 적은 예제가 소개 글의 카드에 나온다. 예제도 가로로 놓이니, 폼은 너비를 적은 `<form>`으로 감싼다. 본보기는 `field/validate.tsx`다.
   - **글:** `content/docs/<이름>.mdx`에 쓰고 `content/docs/meta.json`의 `pages`에 적는다. 머리말의 `component`에 코드 이름을 적으면 제목, 사이드바, 검색에 함께 나온다. 설명 바로 아래에 대표 예제를 `<Example name="<이름>/basic" withImports />`로 넣는다. `withImports`는 불러오는 코드까지 보여 주므로 여기에만 적고, import 코드를 따로 두지 않는다. 그다음에 쓰는 법, 모양, 상태, 주의할 것, prop 표를 차례로 적는다. 나머지 예제는 `<Example name="<이름>/<예제>" />`로 넣는다. 부품이 여럿이어도 글은 하나다.
   - **prop 표:** `<PropTable component="<컴포넌트>" />`를 넣는다. 부품마다 하나씩이다. `src/index.ts`나 `src/experimental.ts`가 내보내는 `<컴포넌트>Props` 타입에서 타입, 영어 설명, `@default`를 읽으므로 손으로 적지 않는다. HTML 속성은 나오지 않는다.
   - **실험 컴포넌트:** 글의 첫 문단에 사용법이 바뀔 수 있다고 적는다.
   - `pnpm test:docs`가 예제를 `styles.css`만 있는 화면과 비교하고, 390px 폭과 두 테마에서 axe를 돌린다.
9. **시험 앱.** 서버 컴포넌트, 화면 키보드, 터치처럼 진짜 Next.js나 휴대폰에서 달라질 것이 있으면 `apps/trial`에 화면과 테스트를 더한다. 사람만 확인할 수 있는 것은 [직접 확인할 것](./manual-checks.md)에 적는다.
10. **변경 설명 파일.** `pnpm changeset`을 실행해 어느 패키지가 어떻게 달라지는지 적고 함께 커밋한다. 이 글이 배포할 때 변경 기록이 된다. 패키지를 쓰는 사람에게 달라지는 것이 없으면 `pnpm changeset --empty`로 빈 파일을 만든다.
11. **용량.** `pnpm size`로 새 컴포넌트가 표에 나오는지, 다른 컴포넌트가 뜻하지 않게 커지지 않았는지 본다. 표의 한 줄은 `src/index.ts`나 `src/experimental.ts`가 내보내는 파일 하나다. 부품이 여럿이면 한 파일에서 내보내야 한 줄로 나온다.

## 기준 사진 넣기

기준 사진은 GitHub Actions의 Linux Chromium에서만 만든다. 운영체제가 다르면 글자가 조금씩 다르게 그려진다. 새 컴포넌트의 첫 사진을 더할 때도, 이미 있던 사진을 바꿀 때도 `Pictures` 워크플로(`.github/workflows/pictures.yml`)가 찍어 PR의 브랜치에 커밋한다. 누군가 실행할 때만 돈다. push마다 저절로 고치면 잘못된 모양이 그대로 기준이 된다.

1. PR을 연다. 새 모습에는 견줄 사진이 없으므로 `Pictures of components`가 실패한다. 정상이다.
2. PR 번호를 넣어 실행하고, 끝날 때까지 본다. 저장소에 쓰기 권한이 있어야 한다.

   ```bash
   gh workflow run pictures.yml -f pull_request=<PR 번호>
   gh run list --workflow pictures.yml --limit 3
   gh run watch <실행 번호> --exit-status
   ```

   새 사진과 바뀐 사진만 커밋 하나로 올라간다. 실행 화면에 더한 사진과 바뀐 사진의 목록이 나온다. 바꿀 사진이 없으면 커밋하지 않는다.
3. 브랜치에서 `git pull --ff-only`로 받아 **사진을 한 장씩 연다.** 비어 있거나, 글꼴이 다르거나, 오류 창이 찍혔으면 `git revert <커밋>`으로 되돌리고 코드를 고친 뒤 다시 실행한다.
4. **PR의 검사를 다시 돌린다.** 워크플로의 커밋은 검사를 저절로 시작시키지 않고 승인을 기다리게 한다([GitHub 문서](https://docs.github.com/en/actions/concepts/security/github_token)). PR에서 `Approve workflows to run`을 누르거나, 자기 계정으로 PR을 닫았다 연다. 3번에서 새 커밋을 올렸으면 검사가 이미 돌고 있으니 하지 않아도 된다.

   ```bash
   gh pr close <PR 번호> && gh pr reopen <PR 번호>
   ```

   이번에는 `Pictures of components`가 통과해야 한다. `Checks`를 `gh workflow run`으로 돌리지는 않는다. 그 결과는 PR의 필수 검사로 인정되지 않는다.

`사진을 찍지 않았습니다`나 `사진을 커밋하지 않았습니다`로 끝나면 아무것도 커밋되지 않았다. 실행 화면에 이유가 나온다.

- **그 사이 브랜치에 새 커밋이 올라왔다:** 덮어쓰지 않는다. 다시 실행하면 그 커밋까지 넣어 찍는다.
- **base와 충돌하거나, base에서 같은 사진이 바뀌었다:** base를 브랜치에 합쳐 올린 뒤 다시 실행한다.
- **커밋할 수 없는 파일이 있다:** `packages/react/test`의 기준 사진 자리에 있는 PNG만 받는다. 하나라도 어긋나면 모두 거절한다. 사진의 이름에는 영문자, 숫자, `-`, `_`, `.`만 쓴다.
- **기본 브랜치의 워크플로로만 실행한다:** `--ref`를 빼고 실행한다.
- **사진을 찍지 못했다:** 빌드나 테스트가 다른 이유로 실패했다. `Take pictures`의 기록을 본다.

**포크의 PR에는 쓸 수 없다.** 실패한 `Checks` 실행에서 `gh run download <실행 번호> --name new-pictures`로 사진을 받아, 포크의 브랜치에 직접 커밋한다.

**이미 있던 사진이 바뀌면:** PR 본문의 맨 앞에 어느 컴포넌트의 모양이 왜 바뀌었는지 적는다. `Approval of changed pictures`가 실패하고 `기준 사진 확인: …` 한 줄을 보여 준다. 관리자가 사진을 보고 그 한 줄만 댓글로 남긴 뒤 검사를 다시 돌리면 통과한다. 워크플로가 커밋한 사진도 똑같다. 사진이 또 바뀌면 글자가 달라져 다시 막힌다. 새 사진을 더하는 것은 막지 않는다.

**세션은 이 댓글을 스스로 남기지 않는다.** 세션이 관리자의 계정을 쓰므로 검사는 둘을 구분하지 못한다.

## 입력 틀에 잇기

값을 받는 컴포넌트는 `Field` 안에서 이름표, 설명, 오류를 받고 폼을 보낼 때 검사된다. `field-control.ts`의 `useFieldControl` 하나를 부르고, 돌려받은 속성을 **포커스를 받는 태그**에 펼친다. `Field`는 고치지 않는다. 본보기는 `use-text-control.ts`다. 글을 치는 컴포넌트는 `useTextControl`을 부르면 한글 조합 중의 `Enter`까지 처리된다.

- **`input`:** 브라우저가 검사하고 폼에 넣는 태그다. `type="hidden"`은 브라우저가 검사하지 않으니 쓰지 않는다.
- **`target`:** 포커스를 받는 태그가 `input`과 다를 때만 적는다. 선택 상자라면 `input`은 화면에서 숨긴 `<select>`, `target`은 버튼이다. 숨긴 태그는 `Tab`과 스크린리더에서 뺀다. 둘의 순서는 상관없다. `Field` 없이 쓰면 브라우저가 숨긴 태그로 포커스를 보내니, 첫 키를 누를 때 버튼으로 넘긴다. `onFocus`에서 바로 넘기면 Firefox에서 말풍선이 닫히지 않고 남는다.
- **`validate`:** 제품의 함수를 지금 값으로 부르는 함수를 넘긴다. 체크박스는 켜졌는지, 금액 입력창은 숫자를 넘기면 된다. `setCustomValidity`는 쓰지 않는다. 이유는 `validation.ts`에 있다.
- **제품이 값을 직접 다룰 수 있으면** `use-kept.ts`의 `useKept`를 쓴다.
  - **왜:** 폼을 보내면 `validation.ts`의 `checkAll`이 제품이 넣은 값을 먼저 그리고, 그 값을 검사해 보낸다. 제품이 `onValueChange`에서 새 값을 받기 전에 폼을 보내면, 이때 제품의 옛 값이 그려져 옛 값이 보내진다. `useKept`는 제품이 답할 때까지 사용자의 값을 돌려준다.
  - **어떻게:** 제품의 `value`와, 화면의 값을 읽는 함수를 넘긴다. 그리는 곳에는 모두 `value` 대신 돌려받은 값을 쓰고, 함께 나온 `keeper`를 `useFieldControl`에 넘긴다. 배열처럼 그릴 때마다 새로 만들어지는 값은 셋째 인자로 비교하는 함수를 넘긴다. 묶음은 안쪽 항목이 아니라 묶음이 한 번만 쓴다.
  - `useTextControl`과 `useCheckControl`은 이미 쓴다. 보이는 글자와 값이 달라 `useTextControl`에 `value`를 넘기지 않으면 `keeper`를 직접 넘긴다. 본보기는 `amount-field.tsx`다.
  - 사용자가 값을 바꾸면 제품에 알리기 전에 `keeper.letGo()`를 부른다. 부르지 않으면 앞에 지킨 옛 값이 다음 저장에 섞일 수 있다.
  - 보낼 값을 숨긴 태그에 직접 써 넣는 컴포넌트는 `useKept`를 쓰지 않는다. `segmented-control.tsx`가 그렇다. 제품이 답할 때까지 숨긴 태그가 사용자의 값을 들고 있고, `value`가 그대로면 React도 그 태그를 다시 쓰지 않는다. 지킨 값이 없으니 `letGo()`도 부르지 않는다.
  - 새 컴포넌트를 `send-while-setting.browser.test.tsx`의 `kinds`에 더한다. 값을 넣고 보내기, 보내고 받기, 끝내 받지 않기, 숨기며 보내기를 모두 본다.
  - `save-again.browser.test.tsx`의 `kinds`에도 더한다. **저장 버튼은 테스트 도구로 진짜로 누른다.** `requestSubmit()`이나 `element.click()`으로는 폼을 읽기 전에 옛 값이 그려지는 문제가 보이지 않는다.
- **버튼 안에 값을 보여 주면** 돌려받은 `aria-labelledby` 뒤에 값의 `id`를 붙인다. `aria-labelledby`가 버튼 안의 글을 덮어서, 붙이지 않으면 날짜를 골라도 스크린리더는 이름표만 읽는다. `role="combobox"`인 버튼은 값이 따로 읽혀 붙이지 않아도 된다.
- **버튼이 이름표에 이어지면** 이름표를 누를 때 버튼도 눌린다. 선택 상자와 날짜 선택은 열린다. HTML이 원래 하는 일이다.
- **묶음:** 돌려받은 속성은 `role="radiogroup"`이나 `role="group"`인 태그에 펼치고, `target`은 그 안에서 `Tab`이 가는 태그로 한다. `isGroup: true`를 함께 적는다. 적지 않으면 이름이 있어도 안쪽 태그에 이름이 없다는 경고가 나온다. 이름은 묶음에 `aria-labelledby`로 이어지고, 이름표를 눌러도 포커스는 옮겨지지 않는다. 본보기는 `segmented-control.tsx`와 `checkbox.tsx`의 `CheckboxGroup`이다.
  - **이름이 빠졌는지**는 `createSelection`이 본다. 이 조각을 쓰지 않는 묶음은 `CheckboxGroup`처럼 직접 확인한다.
  - **`role="group"`에는 `aria-invalid`를 적을 수 없다.** 묶음에서는 빼고 안쪽 태그마다 적는다. 포커스가 안쪽 태그로 가므로 그 태그의 `aria-describedby`에도 오류의 `id`를 넣는다. `radiogroup`에는 적을 수 있어 전환 버튼은 둘 다 묶음에만 둔다.
  - **안쪽에 값을 받는 다른 컴포넌트가 들어가면** `<FieldContext value={undefined}>`로 감싼다. 감싸지 않으면 안쪽 체크박스가 묶음의 이름과 `id`를 받는다.
- **묶음 안으로 포커스가 들어오면** 묶음에 `focus` 이벤트를 직접 낸다. `Field`는 이름표를 이은 태그의 `focus`를 듣고 서버의 오류를 따로 알리지 않는다. 안쪽 버튼의 `focus`는 묶음까지 올라오지 않아, 내지 않으면 스크린리더가 오류를 두 번 읽는다.
- **라디오 묶음:** 첫 라디오만 `input`으로 넘기지 않는다. 다른 라디오를 골라도 서버의 오류가 남고, 첫 라디오가 비활성이면 `validate`가 돌지 않은 채 폼이 보내진다. 묶음의 값을 담은 숨긴 태그를 `input`으로 한다. 고른 항목이 화면에 없으면 진짜 라디오처럼 값이 보내지지 않게 `selectedIndex`를 `-1`로 둔다.
- **보이는 글자와 보내는 값이 다르면** 보이는 `<input>`을 `input`으로 하고 `name`은 적지 않는다. 보내는 값은 `name`이 있는 숨긴 태그에 따로 둔다. **`type="hidden"`은 쓰지 않는다.** React가 다시 그릴 때마다 처음 값을 써 넣고 폼을 초기화해도 비지 않는다. 효과로 되돌려도 `<Activity>`로 숨긴 동안에는 효과가 돌지 않아 틀린 값이 간다. 본보기는 `amount-field.tsx`의 숨긴 `<select>`다. **검색형 선택 상자는 다르다.** 보이는 칸은 비어 있어도 고른 값이 있을 수 있으니, 고른 값을 담은 숨긴 `<select>`를 `input`으로, 보이는 칸을 `target`으로 한다. `useTextControl`은 둘을 나누지 못하므로 `useFieldControl`을 부르고, 조합 중의 `Enter`는 `composition.ts`로 막는다.
- **상태:** 돌려받은 속성을 펼친 그 태그에 `data-required`와 `data-disabled`를 붙인다. `Field`가 이것을 보고 "필수"를 보여 주고 이름표의 색을 바꾼다. 안쪽의 항목에 붙인 것은 보지 않으니, 비활성인 항목이나 날짜는 이름표를 흐리게 하지 않는다. `<fieldset disabled>`는 저절로 알아차린다. 묶음은 `role`이 `group`이나 `radiogroup`일 때만 그렇다.
- **`input` 이벤트 없이 값이 바뀌면** 서버의 오류가 저절로 사라지지 않고, 이 값에 기대는 다른 칸도 다시 검사되지 않는다. 사용자가 바꾼 값이 `input`에 그려진 뒤 `input` 이벤트를 직접 낸다. 폼이 초기화될 때는 내지 않는다. 그때 내면 서버의 답이 사라진다. 묶음 안의 태그가 이미 `input` 이벤트를 내면 `FieldContext`의 `changed()`만 부른다. 본보기는 `CheckboxGroup`이다.
- **제품의 함수를 부르기 전에** 새 값을 숨긴 태그에 넣는다. React는 그 뒤에 그리므로, 넣지 않으면 `onValueChange` 안에서 읽거나 보낸 폼에 앞의 값이 들어간다. 제품이 받아들이지 않거나 함수가 예외를 던지면 화면의 값으로 되돌린다. `validate`에는 조각의 값이 아니라 숨긴 태그의 값을 넘긴다. 그래야 실제로 보낼 값을 검사한다. `noValidate` 폼은 `checkAll`이 제품의 답을 먼저 그려 주지 않으니, 제품의 함수가 도는 동안 `submit`을 듣고 직접 그린다.
- **초기화:** 폼의 값은 브라우저가 되돌린다. 화면과 React가 기억하는 값은 우리가 맞춘다.
  - **글을 치는 칸:** 화면의 글도 브라우저가 되돌린다. 제품이 `value`로 다루면 React가 기억한 글만 `watch-reset.ts`의 `showToReact`로 화면에 맞춘다. 맞추지 않으면 같은 값을 다시 넣어도 `onChange`가 오지 않는다. 아래는 고른 값을 숨긴 태그에 담는 컴포넌트의 이야기다.
  - **폼의 값:** 숨긴 `<select>`에 `<option>`을 둘 둔다. 하나에는 초기화하면 돌아갈 값을, 다른 하나에는 그 밖의 값을 담는다. 돌아갈 값은 `defaultValue`이고, 제품이 직접 다루면 `value`다. 그러면 `form.reset()` 바로 다음 줄에서 읽거나 보내도 되돌아간 값이고, 제품이 초기화를 막으면 고른 값이 그대로 남는다. 초기화를 들은 뒤에 코드로 되돌리면 그 사이에 보낸 폼에 앞의 값이 들어간다.
  - **화면:** 조각이 기억하는 값은 브라우저가 되돌리지 못한다. `watch-reset.ts`의 `watchReset`으로 초기화를 듣고 `defaultValue`로 되돌린다. `window`에서 직접 들으면 Shadow DOM 안의 초기화를 놓친다. `value`로 직접 다루는 값은 그대로 둔다.
  - **빈 값:** `required`인 `<select>`는 맨 위의 `<option>`이 빈 값일 때만 막는다. 고른 값이 비어 있으면 그 `<option>`을 맨 위로 옮긴다.
  - 본보기는 `segmented-control.tsx`의 `createEntry`다.
- **`<Activity mode="hidden">`으로 숨긴 동안에도** 값은 폼으로 간다. 그동안 React의 effect는 돌지 않고, `ref`는 비고, 조각의 변화도 듣지 못한다. 마지막에 그린 값을 기억하는 일은 `useInsertionEffect`에 둔다. 이것만 숨긴 동안에도 돌고, 컴포넌트가 사라질 때 정리된다. 초기화는 태그가 화면에 있어야 들을 수 있으니 `useLayoutEffect`에서 듣기 시작하고, 끝내는 일은 `useInsertionEffect`의 정리에 둔다. `value`로 다루는 값은 조각이 아니라 prop에서 읽는다. 같은 폼에 둔 `TextField`와 견준다. 본보기는 `activity.browser.test.tsx`다.
- **숨긴 태그의 종류:** 고른 값은 숨긴 `<select>`에 담는다. `type="text"`로 하면 글 칸이 둘인 폼이 되어, 저장 버튼이 없는 폼을 글 입력창의 `Enter`로 보낼 수 없다. 포커스가 갔을 때 목록이 열리지 않게 `Tab`이 아닌 키를 막는다. 브라우저가 옛 값을 되살리지 않게 `autoComplete="off"`를 적는다.
- **읽기 전용:** 체크박스와 `<select>`에는 읽기 전용이 없어 브라우저가 검사한다. 읽기 전용일 때는 `required`를 빼고, `validate`에서 아무것도 돌려주지 않는다. 고칠 수 없는 값이 폼을 막으면 안 된다.
- **글자 크기:** 글을 치는 칸은 `max(16px, …)`로 적는다. 더 작으면 iPhone의 Safari가 화면을 키운다.
- **`checked`로 다루는 체크박스:** React는 `defaultChecked`를 처음 값으로 남겨 둔다. 그대로 두면 폼을 초기화할 때 화면과 제품의 값이 어긋난다. 본보기는 `use-check-control.ts`다.
- **이름표를 옆에 놓으려면** `field.css.ts`에 배치를 더한다. 태그의 순서는 바꾸지 않는다. `type="checkbox"`인 태그에는 이미 있다. 체크박스는 이름표가 뒤에, 스위치는 앞에 놓인다.

금액 입력창, 체크박스, 스위치, 전환 버튼은 이 방법으로 이었다. 선택 상자는 시험용 모양을 이어 봤고 세 브라우저에서 됐다. 필터 칩은 폼에 값을 넣지 않으므로 잇지 않는다.

## 명령

모두 저장소 루트에서 돌린다. 필요한 빌드는 먼저 저절로 돈다.

| 명령 | 하는 일 |
| --- | --- |
| `pnpm test` | 토큰, 빌드 검사, 린트 규칙, PR 검사 도구, 컴포넌트 테스트와 axe(Chromium), 만들어진 Storybook이 하위 주소에서 열리는지, 예시 화면이 넘치거나 겹치지 않는지와 axe(320, 390, 768px) |
| `pnpm test:firefox`, `pnpm test:webkit` | 컴포넌트 테스트를 다른 브라우저로 |
| `pnpm test:visual` | 기준 사진과 비교. PR 검사에서만 돌고, 내 컴퓨터에서는 아무것도 비교하거나 만들지 않고 실패한다 |
| `pnpm test:trial` | Next.js의 개발 서버와 배포용 서버에서 시험 앱 확인 |
| `pnpm test:docs` | 배포용으로 만든 문서 사이트와, 안내 글의 코드를 그대로 옮긴 새 Next.js 앱 확인 |
| `pnpm lint`, `pnpm format` | Biome 검사, 고치기 |
| `pnpm typecheck` | 타입 검사 |
| `pnpm build` | 패키지, 시험 앱, 문서 사이트, Storybook 빌드 |
| `pnpm docs:dev` | 문서 사이트를 열어 두고 고치면서 보기 |
| `pnpm storybook` | Storybook을 열어 두고 고치면서 보기 |
| `pnpm changeset` | 변경 설명 파일 만들기 |
| `pnpm size` | 컴포넌트마다의 JavaScript와 `styles.css`의 용량 표 |
| `pnpm check-changeset <base 브랜치>` | 변경 설명 파일이 빠졌는지 보기 |
| `pnpm compare-builds` | 캐시를 쓴 빌드와 새로 만든 빌드가 같은지 보기 |

빌드가 필요한 명령은 먼저 `dist`를 지운다. 같은 폴더에서 두 명령을 동시에 돌리면 한쪽이 파일을 찾지 못할 수 있으니 차례로 돌린다.

브라우저가 없다는 오류가 나면 `pnpm --filter @tidebase-ui/react exec playwright install chromium firefox webkit`을 한 번 돌린다.

## 빌드나 린트가 막을 때

- **`needs "use client"`:** 훅이나 이벤트를 쓰는 파일인데 표시가 없다. 공개된 파일에서 처음 만나는 파일 맨 위에 적는다.
- **`does not need "use client"`:** 브라우저 전용 코드가 없거나, 이미 표시된 파일만 불러오는 파일이다. 지운다.
- **다른 패키지를 감싼 파일:** `react`와 `react-dom` 말고 다른 패키지를 쓰면 표시가 필요한지 빌드가 알지 못한다. 그 패키지가 브라우저에서만 도는지 보고 직접 정한다.
- **`sideEffects`:** `package.json`의 `sideEffects`에는 CSS만 적는다.
- **`Use a color token instead of a raw color`:** 색을 직접 적었다. 1번으로 돌아가 토큰을 더한다.
- **`Use import.meta.dirname for a file path`:** `new URL(…, import.meta.url).pathname`은 저장소가 공백이나 한글이 든 폴더에 있으면 틀린 경로가 된다. `join(import.meta.dirname, …)`을 쓴다.
- **`isn't specified in ... package.json`:** 쓰는 패키지의 `package.json`에 없는 의존성이다. 그 패키지에 적는다. 여러 패키지가 쓰는 버전은 `pnpm-workspace.yaml`의 `catalog`에 있다.

## PR 검사가 막을 때

PR을 열면 GitHub Actions가 위의 명령을 돌린다(`.github/workflows/checks.yml`). `all-checks`는 나머지 검사가 모두 성공했는지만 본다. 이것이 실패하면 함께 실패한 다른 검사를 연다.

PR의 base를 바꾸면 모든 검사가 처음부터 다시 돈다. 제목이나 본문만 고쳐도 그렇다. GitHub가 둘을 같은 일로 알리고, 일부만 건너뛰면 실패한 검사가 통과로 덮일 수 있어서다.

- 돌던 실행은 취소되고 그 `all-checks`는 실패로 남는다. 뒤에 도는 실행의 결과를 본다. 본문은 되도록 한 번에 고친다.
- **base를 바꾼 뒤에는 새 실행이 끝날 때까지 머지하지 않는다.** 그 전에는 옛 base로 통과한 표시가 보일 수 있다. 검사를 다시 돌릴 때도 base를 바꾼 뒤의 실행을 고른다. 옛 실행을 다시 돌려도 `Approval of changed pictures`는 PR의 지금 base와 비교하므로, 확인하지 않은 사진이 통과하지 않는다. 나머지 검사는 옛 base에 합친 코드로 돈다.

- **한 브라우저에서만 실패한다:** 같은 이름의 명령을 내 컴퓨터에서 돌린다. 내 컴퓨터에서는 통과하면 운영체제 차이일 수 있다. PR 검사는 Linux에서 돈다.
- **`캐시를 쓴 빌드와 새로 만든 빌드가 다릅니다`:** 빌드가 읽는 파일이나 환경 변수가 `turbo.json`에 없다. 그 task의 `inputs`나 `env`에 적는다.
- **`변경 설명 파일이 없습니다`:** 경고일 뿐 막지 않는다. 10번을 한다.
- **`Screenshot does not match the stored reference`:** 모양이 바뀌었다. 실행 화면 아래의 Artifacts에서 `index.html`을 열고 실패한 시험을 누르면 기준, 실제, 차이 사진이 나온다. 압축하지 않은 파일이라 `gh run download`로는 받지 못한다. 뜻한 변화가 아니면 코드를 고친다. 뜻한 변화이면 [기준 사진 넣기](#기준-사진-넣기)를 따른다. 같은 코드가 어떤 때만 실패하면 사진을 바꾸지 말고 무엇이 움직이는지 찾는다.
- **`No existing reference screenshot found`:** 새 모습의 기준 사진이 없다. [기준 사진 넣기](#기준-사진-넣기)를 따른다.
- **`Nothing was compared with these pictures`:** 저장된 기준 사진과 비교한 테스트가 없다. 테스트를 건너뛰었거나, 이름을 바꿨거나, 지웠다. 테스트를 다시 돌게 하거나 사진을 지운다. 남겨 두면 모양이 바뀐 것을 숨길 수 있다. 사진을 지우면 관리자의 확인이 필요하다. 테스트 파일이 없어진 것은 `pnpm test`의 `no pictures are left of a test that is gone`도 알린다.
- **`These visual tests were skipped`:** `skip`이나 `todo`로 건너뛴 화면 테스트가 있다. 기준 사진이 아직 없어도 막는다. 다시 돌게 한다.
- **`이미 있던 기준 사진이 바뀌었습니다`:** 관리자가 볼 때까지 기다린다. [기준 사진 넣기](#기준-사진-넣기)의 마지막 두 문단을 본다.
- **`every public component is in a picture`:** 내보낸 컴포넌트의 기준 사진이 없다. 6번을 한다.
- **`Changesets failed`:** 변경 설명 파일이나 `.changeset/config.json`을 읽지 못했다. 함께 나온 글을 본다.
- **`cannot be told apart`:** 공개 파일이 무언가를 직접 만들거나 다른 패키지를 `export *`로 내보낸다. 만드는 코드는 `src/<이름>.tsx`로 옮기고, 공개 파일에는 `export { ... } from "./<이름>.tsx"`만 적는다. 컴포넌트 수만큼 여러 줄이어도 되고 `as`로 이름을 바꿔도 된다.
- **`is a test that never runs`:** 테스트 파일의 이름이 그 패키지의 `vitest.config.ts`나 `vitest.visual.config.ts`가 찾는 이름과 달라 실행되지 않는다. 5번이나 6번의 이름으로 바꾼다.
- **`never runs: "test:visual" is for packages/ only`:** `apps/`나 `tools/`에 화면 테스트를 두었다. 예시 화면은 찍지 않는다. 컴포넌트의 모습이면 `packages/react/test`로 옮긴다.
- **`has no "typecheck" script`, `has tests but no "test" script`, `has browser tests but no "test:firefox" script`, `has visual tests but no "test:visual" script`:** 그 패키지의 `package.json`에 스크립트가 없어 검사가 말없이 빠진다. `packages/react`의 것을 보고 더한다.
- **`every public component has a table of props`:** 내보낸 컴포넌트의 prop 표가 어느 글에도 없다. 8번을 한다.
- **`every table is about a public component, and every prop in it is explained`:** prop에 영어 설명이 없거나, 표에 적은 컴포넌트를 내보내지 않았다.
- **`No public file exports …Props`:** 컴포넌트의 prop 타입을 `<컴포넌트>Props`라는 이름으로 함께 내보낸다.
- **`every example is in an article`:** 예제 파일이 `examples/index.ts`나 글에 없다.
- **`examples of … look the same with only styles.css`:** 예제의 모양이 tidebase가 아니라 문서 사이트의 CSS나 물려받은 값에 기대고 있다. 그 값을 컴포넌트의 `.css.ts`에 직접 적는다.
- **`installing in an app …`, `following the article about the theme`:** 설치 글이나 테마 글에 나온 코드를 저장소 밖의 새 앱에 옮기면 되지 않는다. 문서 사이트에서는 멀쩡할 수 있다. 문서 사이트에는 Tailwind와 이 사이트만의 설정이 있기 때문이다. 코드는 글의 제목과 파일 이름으로 찾으니, 제목을 바꿨다면 `apps/docs/test/guide.test.ts`도 고친다.
- **검사를 새로 더했다:** `all-checks`의 `needs`에도 적는다. 빠뜨리면 `tools/ci`의 테스트가 실패한다.
