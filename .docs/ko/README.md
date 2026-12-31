# RisuAI와 BotMaker

[English](../../README.md) · [에이전트 가이드](AGENTS.md) · [원본 RisuAI 저장소](https://github.com/kwaroran/Risuai)

<picture>
  <img alt="RisuAI" src="https://raw.githubusercontent.com/kwaroran/Risuai/refs/heads/main/public/logo_typo_small.avif" width="400"/>
</picture>

[![Svelte](https://img.shields.io/badge/svelte-5-red?logo=svelte)](https://svelte.dev/) [![Typescript](https://img.shields.io/badge/typescript-5.9-blue?logo=typescript)](https://www.typescriptlang.org/) [![Tauri](https://img.shields.io/badge/tauri-2.5-%2324C8D8?logo=tauri)](https://tauri.app/) [![Vite](https://img.shields.io/badge/vite-8-%23646CFF?logo=vite)](https://vite.dev/) [![Tailwind CSS](https://img.shields.io/badge/tailwindcss-4-%2306B6D4?logo=tailwindcss)](https://tailwindcss.com/)

RisuAI(리수아이)는 여러 AI 모델을 연결해 브라우저와 데스크톱에서 캐릭터와 대화하는 앱입니다. 일반 채팅은 [공식 웹사이트](https://risuai.net)나 [공식 배포판](https://github.com/kwaroran/Risuai/releases)에서 시작할 수 있습니다.

이 저장소에는 제작자와 AI 에이전트가 같은 캐릭터 폴더를 편집하는 **BotMaker**가 추가되어 있습니다. Markdown으로 대사를 쓰고 JSON으로 로어북 조건을 검토한 뒤 RisuAI 채팅 화면에서 Lua 이벤트를 시험할 수 있습니다. 폴더를 읽고 쓰는 Save Folder API는 이 저장소의 Vite 개발 서버에서 실행됩니다.

## RisuAI 주요 기능

- **모델과 플러그인** — OpenAI, Claude, Gemini, DeepInfra, OpenRouter, Ooba 등을 연결합니다. 플러그인으로 모델 제공자와 UI 기능을 추가할 수 있습니다.
- **캐릭터와 그룹 채팅** — 한 명 또는 여러 캐릭터와 대화합니다. 감정에 따라 이미지를 바꾸고 채팅이나 배경에 이미지, 오디오, 동영상을 넣을 수 있습니다.
- **프롬프트와 기억** — 프롬프트 순서, 변수, 조건을 조절하고 키워드에 따라 로어북 항목을 불러옵니다. 긴 대화는 HypaMemory V2/V3, SupaMemory로 관리합니다.
- **화면 구성** — 정규식으로 출력 형식을 바꾸고 Classic, WaifuLike, WaifuCut 중 원하는 화면을 선택합니다. 모바일에서도 화면 크기에 맞춰 사용할 수 있습니다.
- **번역과 음성** — 입력과 응답을 자동 번역하고 음성 합성으로 답변을 들을 수 있습니다.

## 스크린샷

|         화면 1         |         화면 2         |
| :--------------------------: | :--------------------------: |
| ![화면 1][screenshot1] | ![화면 2][screenshot2] |
| ![화면 3][screenshot3] | ![화면 4][screenshot4] |

[screenshot1]: https://github.com/kwaroran/Risuai/assets/116663078/cccb9b33-5dbd-47d7-9c85-61464790aafe
[screenshot2]: https://github.com/kwaroran/Risuai/assets/116663078/30d29f85-1380-4c73-9b82-1a40f2c5d2ea
[screenshot3]: https://github.com/kwaroran/Risuai/assets/116663078/faad0de5-56f3-4176-b38e-61c2d3a8698e
[screenshot4]: https://github.com/kwaroran/Risuai/assets/116663078/ef946882-2311-43e7-81e7-5ca2d484fa90

## BotMaker 로컬 실행

Node.js 22.13 이상과 [package.json](../../package.json)에 지정된 pnpm을 준비하세요. 이미 이 브랜치를 사용한다면 저장소 루트에서 `pnpm install`부터 실행합니다.

```bash
git clone --branch refactor/botmaker-folder-sessions https://github.com/tammy3211/Risuai.git
cd Risuai
pnpm install
pnpm dev
```

[localhost:5174](http://localhost:5174)를 엽니다. 캐릭터 제작에는 Tauri 빌드가 필요 없습니다. 개발 서버가 `save/`에 파일을 쓸 수 있으므로 신뢰할 수 있는 네트워크에서 사용하세요.

### 캐릭터 만들기와 테스트

1. 캐릭터 추가 창에서 **Create new Character in Save-Folder**를 선택합니다. 직접 만들려면 [기본 템플릿](../../public/defaultbot/)을 숨김 폴더까지 포함해 `save/Evelyn/`으로 복사하세요. 캐릭터마다 별도 폴더를 사용합니다.
2. 캐릭터 README를 읽고 `character.json`에 `name`을 입력합니다. 기존 참조를 유지한 채 `content/` 아래에 설명과 첫 장면을 작성하세요.
3. 새 폴더를 만든 뒤 페이지를 새로고침하면 **Save Folder** 목록에 나타납니다. 캐릭터를 열어 첫 대화를 시험해 보세요. 처음 열 때 누락된 실행 정보가 생성됩니다.
4. 에이전트에게는 프로젝트 경로와 원하는 동작을 함께 전달하세요. 예를 들어 “`save/Evelyn/`에 잠긴 서고 설정을 추가해 줘. `lorebook.json`에 활성화 조건을 넣고 본문은 `content/lorebook/library.md`에 작성한 뒤 참조를 확인해 줘.”라고 요청할 수 있습니다. 채팅에서 키워드가 작동하는지 확인하세요.

### 브라우저 없이 캐릭터 폴더 검사하기

저장소 루트에서 `pnpm bot:validate save/Evelyn`을 실행하세요. 기본 템플릿으로 시험하려면 `pnpm bot:validate public/defaultbot`을 실행합니다. 개발 서버를 켤 필요가 없고 검사 중 파일을 변경하지 않습니다.

`character.json`에서 시작해 연결된 `$ref`를 따라가며, `.metadata/settings.yaml`이 있으면 함께 검사합니다. 일반 경로는 캐릭터 폴더가 기준입니다. `./`와 `../`로 시작하는 경로는 참조를 적은 파일의 디렉터리가 기준이며 캐릭터 폴더 안에 있어야 합니다.

예를 들어 `scripts/customscript.json#/data/0/out: missing required field`는 첫 번째 정규식 규칙에 `out` 값이 빠졌다는 뜻입니다. 종료 코드는 성공 시 `0`, 검증 또는 읽기 실패 시 `1`, 잘못된 명령 사용 시 `2`입니다. [스키마](../../src/ts/BotMaker/character.schema.json)는 주요 캐릭터 필드, 로어북, 정규식 규칙, 트리거 구조를 다룹니다. Lua 실행과 실제 채팅 동작은 별도로 확인하세요.

편집기에서 아래 파일에 해당 스키마를 연결할 수 있습니다. 스키마 간 상대 경로가 유지되도록 `common.schema.json`을 포함해 같은 디렉터리에 두세요. 메타데이터 파일은 있을 때만 검사하며 채팅 내용의 `$ref`는 파일 경로로 해석하지 않습니다.

| 캐릭터 폴더 내 경로 | 스키마 |
| --- | --- |
| `character.json` | [character.schema.json](../../src/ts/BotMaker/character.schema.json) |
| `lorebook.json` | [lorebook.schema.json](../../src/ts/BotMaker/lorebook.schema.json) |
| `scripts/customscript.json` | [customscript.schema.json](../../src/ts/BotMaker/customscript.schema.json) |
| `scripts/triggerscript.json` | [triggerscript.schema.json](../../src/ts/BotMaker/triggerscript.schema.json) |
| `.metadata/settings.yaml` | [settings.schema.json](../../src/ts/BotMaker/settings.schema.json) |
| `.metadata/sync.json` | [sync.schema.json](../../src/ts/BotMaker/sync.schema.json) |

### 프로젝트 구조

```text
save/Evelyn/
├── README.md
├── character.json
├── lorebook.json
├── .docs/
├── .metadata/
│   ├── settings.yaml
│   └── sync.json
├── content/
│   ├── desc.md
│   ├── firstMessage.md
│   ├── backgroundHTML.md
│   ├── alternateGreetings/
│   └── lorebook/
├── scripts/
│   ├── customscript.json
│   ├── customscript/
│   ├── triggerscript.json
│   └── triggerscript/main.lua
└── assets/
    ├── icon/
    ├── emotions/
    └── other/
```

### 캐릭터 README 작성 예시

**[캐릭터 이름]**

> 캐릭터의 배경과 첫 장면을 한 문장으로 소개하세요.

- **사용법** — 추천 설정, 시작 방법, 명령이나 버튼의 효과
- **에이전트 지침** — 유지할 설정과 수정 범위
- **제작자 노트** — 제작 의도와 주의할 점

## character.json 필드

[영어 원문](../../public/defaultbot/README.md)과 [템플릿](../../public/defaultbot/character.json)을 바탕으로 정리했습니다. 경로는 캐릭터 폴더를 기준으로 합니다.

| 필드 | 용도 |
|---|---|
| `name`, `nickname` | 캐릭터 이름과 대화에서 사용할 별칭 |
| `desc` | 기본 설정과 행동 지침. `content/desc.md` 참조 |
| `firstMessage`, `alternateGreetings` | 첫 메시지와 대체 인사말 배열. 본문은 `content/firstMessage.md`와 `content/alternateGreetings/*.md`에 작성 |
| `personality`, `scenario`, `exampleMessage` | 성격, 상황, 대화 예시. `desc`와 중복되는 내용은 한 곳에만 작성 |
| `creatorNotes`, `tags`, `source`, `creation_date` | 제작자 메모, 태그, 출처, 생성 시각 |
| `systemPrompt`, `replaceGlobalNote`, `postHistoryInstructions` | 시스템 지침, 전역 노트 대체문, 대화 기록 뒤에 넣을 지침 |
| `globalLore`, `loreSettings` | `lorebook.json` 참조와 로어북 설정 |
| `customscript`, `triggerscript` | `scripts/customscript.json`과 `scripts/triggerscript.json` 참조 |
| `backgroundHTML` | 배경과 공통 CSS. `content/backgroundHTML.md` 참조 |
| `viewScreen` | `none`, `emotion`, `imggen` 중 선택 |
| `image`, `emotionImages`, `additionalAssets`, `ccAssets` | 아이콘, 감정 이미지, 추가 에셋, 카드 에셋 메타데이터 |
| `utilityBot` | 도구용 봇의 프롬프트 처리 옵션. 폴더 연결과 무관 |
| `defaultVariables` | 한 줄에 하나씩 `이름=값` 작성 |
| `lowLevelAccess` | 일부 스크립트 API의 추가 접근 권한 |
| `onboarding` | 시작 안내 설정. 기본 템플릿은 `enabled: false` |

기존 캐릭터를 편집할 때는 사용하지 않는 확장 필드도 보존하세요. 모델과 프롬프트 설정에 따라 적용되는 필드가 다릅니다.

## 실행 데이터와 설정

- `.metadata/sync.json`에 `chaId`, 채팅 기록, 선택한 채팅방과 폴더가 저장됩니다. 캐릭터 카드를 내보내도 채팅은 포함되지 않습니다.
- `.metadata/settings.yaml`의 `triggerversion`은 `v1`, `v2`, `lua` 중 하나입니다. Lua 모듈을 묶을 때 `useluabundle: true`로 설정합니다. 기본값은 `false`입니다.

## $ref 파일 참조 시스템

### 기본 형식
```json
{
  "desc": {"$ref": "content/desc.md"},
  "firstMessage": {"$ref": "content/firstMessage.md"}
}
```

| 참조 값 | 기준 | 실제 위치 |
|---|---|---|
| `content/desc.md` | 캐릭터 폴더 | `content/desc.md` |
| `./customscript/accent.md` | `scripts/customscript.json`이 있는 폴더 | `scripts/customscript/accent.md` |
| `../content/shared.md` | 위 JSON의 상위 폴더 | `content/shared.md` |

경로는 `/`로 구분하세요. `./`나 `../`가 없는 경로는 캐릭터 폴더에서 찾습니다. 파일을 찾지 못하면 같은 이름으로 검색하므로 중복 파일명이 있을 때는 참조 경로를 직접 확인하세요.

## 저장과 복구

- 처음 연 폴더는 `chaId`로 등록합니다. 다시 열면 같은 캐릭터를 선택합니다. 0번 슬롯은 일반 캐릭터도 사용할 수 있습니다. 기존 ID와 겹치면 새로 연 캐릭터에 실행 중에만 사용할 ID를 부여합니다.
- 앱에서 수정하면 해당 파일에 저장합니다. 선택한 폴더의 수정 시각이 바뀌고 안정되면 캐릭터를 다시 읽습니다. 같은 필드를 앱과 외부 편집기에서 동시에 수정하면 한쪽 변경이 사라질 수 있습니다.
- `.metadata/build/main.lua`는 자동 생성되는 번들입니다. 변경은 원본 Lua 모듈에 작성하세요.
- Git은 `save/`를 추적하지 않으며 등록된 폴더 캐릭터와 채팅은 일반 DB 저장 대상에서 제외됩니다. 일반 DB 백업과 별도로 숨김 파일을 포함한 캐릭터 폴더 전체를 보관하세요.

## 기능별 가이드

[로어북](lorebook-guide.md) · [정규식](customscript-guide.md) · [Lua 트리거](triggerscript-guide.md) · [CBS](curly-braced-syntax(cbs)-guide.md) · [에셋](assets-guide.md) · [HTML과 CSS](html-guide.md)

에이전트와 작업할 때는 [작업 지침](AGENTS.md)을 참고하세요. 아래 명령으로 타입과 저장 동작을 검사합니다.

```bash
pnpm check
pnpm exec vitest run src/ts/BotMaker src/ts/storage/risuSave.test.ts
```

## 원본 RisuAI 설치와 커뮤니티

원본 프로젝트의 Docker 이미지는 [localhost:6001](http://localhost:6001)에서 일반 웹 앱을 제공합니다. BotMaker의 Save Folder API를 사용하려면 위의 로컬 개발 서버를 실행하세요.

```bash
curl -L https://raw.githubusercontent.com/kwaroran/Risuai/refs/heads/main/docker-compose.yml | docker compose -f - up -d
```

[공식 위키](https://github.com/kwaroran/Risuai/wiki) · [Discord](https://discord.gg/JzP8tB9ZK8) · [플러그인 개발](../../plugins.md)
