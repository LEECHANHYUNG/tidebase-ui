# tidebase-ui

패키지 이름은 `@tidebase-ui/*`만 쓴다. `@tidebase/*`는 관계없는 다른 곳의 패키지이므로 설치하지 않는다.

이슈, PR, 커밋은 한국어로 쓰고 커밋은 Conventional Commit 형식을 따른다. 코드 안의 설명은 영어로 쓴다.

저장소가 공개다. 이 디자인 시스템을 쓰는 앱은 "소비 관리 웹앱"까지만 적는다.

새 컴포넌트를 만들거나 토큰을 더할 때는 먼저 `docs/adding-a-component.md`를 읽고 그 순서를 따른다.

이미 있던 기준 사진이 바뀌면 PR 본문의 맨 앞에 적는다. `기준 사진 확인: …` 댓글은 관리자만 남긴다. 세션은 남기지 않는다.

세션은 저장소 설정과 ruleset을 바꾸지 않는다. 사용자가 시킨 때만 한다.

## Agent skills

### Issue tracker

GitHub Issues(LEECHANHYUNG/tidebase-ui, 공개)에 둔다. `gh` CLI를 쓴다. See `docs/agents/issue-tracker.md`.

### Triage labels

기본 라벨 5개(needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix)를 이름 그대로 쓴다. See `docs/agents/triage-labels.md`.

### Domain docs

single-context: 루트의 `GLOSSARY.md` 하나와 `docs/adr/`. 되돌리기 쉬운 결정은 `docs/decisions.md`에 모은다. See `docs/agents/domain.md`.
