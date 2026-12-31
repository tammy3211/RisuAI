# BotMaker Hot Reload 개발 순서

기준 커밋은 `refactor/botmaker-folder-sessions`의 `6e138899`이다. 이 문서는 로컬 작업용이며 Git에 포함되지 않는다.

## 1차 목표

기존 mtime 폴링을 유지한다. AI가 파일을 편집하면 페이지 새로고침 없이 캐릭터 정의만 갱신하고, 진행 중인 채팅과 사용자 편집을 보존한다. Vite 설정과 risuSave.ts는 유지한다.

### 1. 재현 테스트 작성

- [x] saveFolderSync.test.ts에 외부 설명 변경, 로컬 이름 수정, 동시 수정, 파싱 중 캐릭터 전환 사례를 추가한다.
- [x] hotReload.test.ts에서 기존 캐릭터와 chats 객체의 참조, chaId, chatPage, chatFolders, 채팅 변수, lastInteraction 보존을 확인한다.

### 2. 읽기 전용 파싱 분리

- [x] MockCharParser.ts의 skipFormatUpdate를 initial, reload, validate 모드로 교체한다.
- [x] initial에서만 sync.json을 생성·보정하고 실행 데이터를 병합한다.
- [x] SaveFolderValidator.ts에서 검증과 파일 쓰기를 분리한다. Lua 번들 생성도 계산과 저장을 나눈다.
- [x] reload와 validate에서 파일 쓰기 요청이 0건인지 확인한다. 잘못된 JSON이나 누락된 참조는 경로와 함께 보고한다.

### 3. 변경 필드 적용

- [x] hotReload.ts에서 CHARACTER_KEYS와 실제 파일 구조를 대조해 갱신 대상 필드를 정한다. 필드 삭제와 빈 값의 의미를 구분한다.
- [x] 새 정의와 SourceMap을 임시로 준비한다. 검증 실패 시 기존 데이터와 SourceMap을 유지한다.
- [x] saveFolderSync.ts의 캐릭터 전체 교체를 필드별 반영으로 바꾼다. 반영 직전에 세션과 chaId, 최신 편집 상태를 재확인한다.

### 4. 동시 편집 보호

- [x] 웹 변경을 저장하기 전에 외부 변경을 먼저 확인한다. previous, 현재 웹 값, 파일 값을 비교한다.
- [x] 서로 다른 필드는 자동 병합한다. 같은 필드의 값이 다르면 양쪽 값을 보관하고 해당 필드의 자동 저장을 멈춘다.
- [x] 배열 재정렬은 안정적인 항목 ID가 없는 경우 충돌로 처리한다.
- [x] 적용·저장이 성공한 필드만 기준값을 갱신한다. 실패 시 재시도하고 자체 저장 이벤트가 반복 저장을 유발하지 않는지 확인한다.

### 5. 사용자 확인 및 회귀 검사

- [x] 수동 Reload와 자동 감지에 같은 적용 함수를 사용한다. 오류 경로, 충돌 내용, 재시도와 선택 UI를 제공한다.
- [x] pnpm check와 BotMaker, 저장, 백업 관련 Vitest를 실행한다.
- [ ] 브라우저에서 두 폴더를 번갈아 열고 파일 변경, 잘못된 JSON 복구, 채팅 중 수정, 재시작을 확인한다. 일반 캐릭터 0번 보존과 폴더 캐릭터 중복 여부도 확인한다.

### 자동 검증 기록

- BotMaker, 저장, 백업 관련 Vitest 8개 파일 99개 통과. NVM이 pnpm 실행을 차단해 설치된 Vitest와 svelte-check를 Node로 직접 실행했다.
- svelte-check 오류 0개. 기존 tsconfig 출력 대상 경고 2개(public/sw.js, src/ts/rpack/rpack_js.js).
- Lua 번들 검사는 번들러를 모의 구현해 읽기 전용 경로를 검증했다. 실제 Lua 실행은 브라우저 검증 때 확인한다.
- 배열 순서만 변경하면 원본 항목과 참조를 함께 이동한다. 고유 문자열 id가 없는 웹 재정렬은 사용자 선택을 기다린다. 항목 편집과 이동이 섞인 경우는 별도 확인이 필요하다.
- 브라우저 검증은 구현 후 일괄 진행한다. 폴더 캐릭터 설정의 다시 읽기, 오류 재시도, 웹/파일 선택도 함께 확인한다.

## 후속 개발

1차 구현 커밋은 `09b2913b`이다. 다음 작업과 완료 기준은 [후속 개발 계획](./HOT_RELOAD_NEXT.md)에서 관리한다.

1. SourceMap 역방향 인덱스를 구축해 Markdown 변경 시 해당 필드만 읽는다.
2. HTML, 정규식, 이미지 캐시를 개별 갱신하고 Lua는 실행 중인 트리거가 끝난 뒤 검증된 번들로 교체한다.
3. JSON Schema와 읽기 전용 CLI 검증을 연결한다.
4. 폴링 비용을 측정한 뒤 필요하면 독립 파일 감시와 변경 이력, SSE 연결 복구를 도입한다.
