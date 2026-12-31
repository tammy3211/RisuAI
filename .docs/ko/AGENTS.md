# RisuAI와 BotMaker 에이전트 가이드

[English](../../AGENTS.md) · [프로젝트 README](README.md) · [캐릭터 템플릿](../../public/defaultbot/README.md)

동작을 질문받으면 구현을 읽고 파일 경로와 줄 번호를 근거로 설명하세요. 코드 수정은 사용자가 요청했을 때만 진행하세요. 캐릭터 작업은 프로젝트 README와 관련 기능 문서를 먼저 읽고 시작합니다.

## 프로젝트 개요

### RisuAI란?

RisuAI(리수아이, 줄여서 Risu)는 웹과 데스크톱에서 여러 AI 모델과 대화할 수 있는 앱입니다. 다음 기술을 사용합니다.

- **프론트엔드**: Svelte 5 + TypeScript
- **데스크톱**: Tauri 2.5 (Rust 백엔드)
- **빌드 도구**: Vite 8
- **스타일링**: Tailwind CSS 4
- **패키지 매니저**: pnpm

**주요 기능**:
- **다중 API 지원**: OpenAI, Claude, Gemini, DeepInfra, OpenRouter, Ooba 등
- **감정 이미지**: 대화 중 변화하는 캐릭터 표정 표시
- **그룹 채팅**: 하나의 채팅에 여러 캐릭터
- **플러그인**: 기능 확장 및 커스텀 제공자 추가
- **정규식 스크립트**: 모델 출력을 수정하여 커스텀 GUI 요소 생성
- **강력한 번역기**: 다국어 롤플레이를 위한 입출력 자동 번역
- **로어북**: 캐릭터 컨텍스트를 위한 세계관 정보/메모리 북 시스템
- **테마**: Classic, WaifuLike, WaifuCut UI 모드
- **고급 메모리**: 장기 대화 컨텍스트를 위한 HypaMemoryV2/V3, SupaMemory
- **추가 에셋**: 채팅에 이미지, 오디오, 비디오 삽입
- **TTS**: 텍스트 음성 변환 출력

## 디렉터리 구조

```
RisuAI/
├── src/                    # 메인 애플리케이션 소스 코드
│   ├── ts/                 # TypeScript 비즈니스 로직
│   ├── lib/                # Svelte UI 컴포넌트
│   ├── lang/               # 국제화 (i18n)
│   └── etc/                # 문서 및 기타
├── src-tauri/              # Tauri 데스크톱 백엔드 (Rust)
├── server/                 # 자체 호스팅 서버 구현
│   ├── node/               # Node.js 서버 (현재)
│   └── hono/               # Hono 프레임워크 서버 (미래)
├── save/                   # Git 추적에서 제외한 로컬 캐릭터 프로젝트
├── .docs/ko/               # 한국어 프로젝트 및 제작 가이드
├── public/                 # 정적 에셋
├── dist/                   # 빌드 출력
├── resources/              # 애플리케이션 리소스
└── .github/workflows/      # CI/CD 파이프라인
```

### 소스 코드 구조 (`/src`)

#### `/src/ts` - TypeScript 비즈니스 로직

| 디렉터리/파일 | 목적 |
|----------------|---------|
| `BotMaker/` | 캐릭터 폴더, 파일 참조, 검증, Lua 번들링과 동기화 |
| `storage/` | 데이터 저장 계층 (데이터베이스, 저장 파일, 플랫폼 어댑터) |
| `process/` | 핵심 처리 로직 (채팅, 요청, 메모리, 모델) |
| `plugins/` | 플러그인 시스템 (API v3.0, 샌드박싱, 보안) |
| `gui/` | GUI 유틸리티 (색 구성, 하이라이트, 애니메이션) |
| `drive/` | 클라우드 동기화 및 백업 |
| `translator/` | 번역 시스템 |
| `model/` | 모델 정의 및 통합 |
| `sync/` | 다중 사용자 동기화 |
| `cbs.ts` | 중괄호 구문(CBS) 함수 |
| `characterCards.ts` | 캐릭터 카드 가져오기/내보내기 |
| `parser/parser.svelte.ts` | 메시지 파싱 |
| `stores.svelte.ts` | 상태 관리를 위한 Svelte 스토어 |
| `globalApi.svelte.ts` | 전역 API 메서드 |
| `bootstrap.ts` | 애플리케이션 초기화 |

#### `/src/ts/process` - 핵심 처리

| 디렉터리/파일 | 목적 |
|----------------|---------|
| `index.svelte.ts` | 채팅 처리 흐름 제어 |
| `request/` | API 요청 핸들러 (OpenAI, Anthropic, Google) |
| `memory/` | 메모리 시스템 (HypaMemoryV2/V3, SupaMemory, HanuraiMemory) |
| `models/` | AI 모델 통합 (NAI, OpenRouter, Ooba, 로컬 모델) |
| `templates/` | 프롬프트 템플릿 및 포매팅 |
| `mcp/` | Model Context Protocol 지원 |
| `files/` | 파일 처리 (인레이, 멀티센드) |
| `embedding/` | 벡터 임베딩 |
| `lorebook.svelte.ts` | 로어북/세계관 정보 관리 |
| `scripts.ts` | 정규식 규칙과 치환문 처리 |
| `scriptings.ts` | Lua 실행 환경과 스크립트 API |
| `triggers.ts` | 이벤트 트리거 |
| `stableDiff.ts` | Stable Diffusion 통합 |
| `tts.ts` | 텍스트 음성 변환 |

#### `/src/lib` - Svelte UI 컴포넌트

| 디렉터리 | 목적 |
|-----------|---------|
| `ChatScreens/` | 채팅 인터페이스 컴포넌트 |
| `UI/` | 일반 UI 컴포넌트 (GUI, NewGUI, Realm) |
| `Setting/` | 설정 패널 |
| `SideBars/` | 사이드바 컴포넌트 (Scripts, LoreBook) |
| `Others/` | 기타 컴포넌트 |
| `Mobile/` | 모바일 전용 UI |
| `Playground/` | 테스팅/플레이그라운드 기능 |
| `LiteUI/` | 경량 UI 변형 |

## 빌드 및 실행

### 사전 요구 사항
- Node.js 22.13 이상과 pnpm
- Rust 및 Cargo (Tauri 빌드용)

### 개발

```bash
# 웹 개발 서버
pnpm dev

# Tauri 데스크톱 개발
pnpm tauri dev
```

**참고**: 캐릭터 생성 목적으로는 `pnpm dev`를 실행하여 웹 개발 서버를 시작하기만 하면 됩니다. Tauri 데스크톱 빌드는 캐릭터 생성/테스트에 필요하지 않습니다.

### 프로덕션 빌드
```bash
# 웹 빌드
pnpm build

# 호스팅용 웹 빌드
pnpm buildsite

# Tauri 데스크톱 빌드
pnpm tauribuild
pnpm tauri build

# Hono 서버 빌드
pnpm hono:build
```

### 타입 체크

```bash
pnpm check
```

## 개발 규칙

### 코드 스타일

- 프로젝트는 코드 포매팅에 Prettier를 사용합니다
- 커밋 전에 코드가 포맷되었는지 확인하세요

### 상태 관리

프로젝트는 Svelte 5 Runes 시스템을 사용합니다:
- 반응형 상태를 위한 `$state`, `$derived`, `$effect`
- `stores.svelte.ts`의 Svelte 스토어 (writable, readable)

주요 스토어:
- `DBState` - 데이터베이스 상태
- `selectedCharID` - 현재 캐릭터
- `settingsOpen`, `sideBarStore`, `MobileGUI` - UI 상태
- `loadedStore`, `alertStore` - 애플리케이션 상태
- `DynamicGUI` - 반응형 레이아웃 전환

### 스타일과 테마

Tailwind 클래스에는 `src/styles.css`의 테마 색상을 사용합니다. 글자는 `textcolor`, `textcolor2`, 배경과 선택 영역은 `bgcolor`, `darkbg`, `darkbutton`, `selected`, 테두리는 `borderc`, `darkborderc`, 경고는 `draculared`를 사용하세요. `text-textcolor/90`처럼 투명도를 지정할 수 있습니다. 색상 관리나 프리셋을 수정할 때만 `src/ts/gui/colorscheme.ts`를 확인하세요.

### 모서리 반경

- Tailwind의 `rounded` 계열은 `--risu-radius-scale`을 따릅니다. 버튼과 입력란은 `rounded-control`, 체크박스는 `rounded-check`, 슬라이더 트랙은 `rounded-track`을 사용하세요.
- CSS에서는 고정 길이 대신 `var(--radius-sm)`, `var(--radius-md)`, `var(--radius-lg)` 등을 사용하세요.
- 아바타와 토글처럼 둥근 요소는 배율의 영향을 받지 않는 `rounded-full`을 사용합니다. 앱 밖으로 내보내는 HTML은 테마 변수가 없으므로 고정값을 쓸 수 있습니다.

### 파일 명명 규칙

- `.svelte.ts` - runes가 있는 Svelte 5 파일
- `.svelte` - Svelte 컴포넌트 파일
- 파일 이름에 camelCase 사용

### 테스트

`pnpm check`로 Svelte와 TypeScript를 검사합니다. 전체 Vitest 테스트는 `pnpm test`로 실행합니다. 폴더 연동을 변경했다면 `pnpm exec vitest run src/ts/BotMaker src/ts/storage/risuSave.test.ts`부터 실행하고 브라우저 동작도 별도로 확인하세요.

## 주요 아키텍처 패턴

### 데이터 레이어

- 여러 스토리지 백엔드가 있는 데이터베이스 추상화:
  - Tauri FS, LocalForage, Mobile, Node, OPFS
- 저장 파일 형식: 암호화 지원이 있는 `.bin` 파일
- 캐릭터 카드: 다양한 형식으로 가져오기/내보내기 (.risum, .risup, .charx)

### 처리 파이프라인

1. `process/index.svelte.ts`의 채팅 처리
2. 제공자 추상화를 통한 요청 처리
3. 컨텍스트 관리를 위한 메모리 시스템
4. 세계관 정보를 위한 로어북 통합

### 플러그인 시스템 (API v3.0)

- 보안을 위한 iframe 기반 샌드박싱
- DOM 액세스를 위한 SafeDocument/SafeElement 래퍼
- 플러그인 스토리지 (저장 파일별 및 기기별)
- 커스텀 AI 제공자 지원
- 개발을 위한 핫 리로드 지원

포괄적인 플러그인 개발 가이드는 `plugins.md`를 참조하세요.

### UI 아키텍처

- Svelte 5 기반 컴포넌트
- 모바일/데스크톱 변형이 있는 반응형 디자인
- 커스텀 색 구성이 있는 테마 시스템
- 여러 UI 모드: Classic, WaifuLike, WaifuCut
- 뷰포트 기반 동적 GUI 전환
- `App.svelte`에서 조건에 따라 화면을 전환합니다.
- 앱 내부의 끌어놓기와 외부 파일 가져오기가 충돌하지 않도록 `src/ts/dragTypes.ts`의 전용 MIME 유형을 사용하세요.

## 지원되는 AI 제공자

- OpenAI (GPT 시리즈)
- Anthropic (Claude)
- Google (Gemini)
- DeepInfra
- OpenRouter
- AI Horde
- Ollama
- Ooba (Text Generation WebUI)
- 플러그인을 통한 커스텀 제공자

## 국제화

지원 언어:
- 영어 (en)
- 한국어 (ko)
- 중국어 간체 (cn)
- 중국어 번체 (zh-Hant)
- 베트남어 (vi)
- 독일어 (de)
- 스페인어 (es)

언어 파일은 `/src/lang/`에 있습니다.

## 배포 대상

- **웹**: Vite 정적 사이트
- **데스크톱 (Tauri)**: Windows (NSIS), macOS (DMG, APP), Linux (DEB, RPM, AppImage)
- **Docker**: 컨테이너 (포트 6001)
- **자체 호스팅**: Node.js 또는 Hono 서버

## 보안

- iframe 격리를 통한 플러그인 샌드박싱
- DOMPurify를 통한 DOM 새니타이제이션
- 버퍼 암호화/복호화 유틸리티
- 프록시 지원을 통한 CORS 처리
- 네이티브 fetch를 위한 Tauri HTTP 플러그인

## 문서

| 파일 | 설명 |
|------|-------------|
| `README.md` | 메인 프로젝트 문서 |
| `plugins.md` | 플러그인 개발 가이드 |
| `AGENTS.md` | AI 어시스턴트 문서 |
| `src/ts/plugins/migrationGuide.md` | 플러그인 API 마이그레이션 가이드 |
| `server/hono/README.md` | Hono 서버 문서 |
| `server/node/readme.md` | Node 서버 문서 |

## 기여 가이드라인

1. 기존 코딩 스타일 및 규칙을 따르세요
2. Pull request를 제출하기 전에 `pnpm check`를 실행하세요
3. 코드가 잘 테스트되었는지 확인하세요
4. 커밋 전에 Prettier로 코드를 포맷하세요

## BotMaker 구조

이 저장소는 RisuAI에 로컬 캐릭터 프로젝트 기능을 추가합니다. `pnpm dev`로 개발 서버를 시작하고 `http://localhost:5174`를 엽니다. `vite.config.ts`의 플러그인이 `server/saveApi.ts`를 `/api/save`에 연결합니다. 캐릭터 제작에는 데스크톱 빌드가 필요 없습니다.

```text
src/ts/BotMaker/
├── saveFolderLoader.svelte.ts
├── folderRegistry.ts
├── saveFolderSync.ts
├── MockCharParser.ts
├── MockCharacterDB.svelte.ts
├── SaveFolderValidator.ts
├── SaveCharacterFileManager.ts
├── SaveFolderFileManager.ts
└── luabundle/
```

1. **목록과 선택** — `src/lib/SideBars/Sidebar.svelte`에서 로더를 통해 폴더 목록을 표시합니다. 처음 선택하면 프로젝트를 읽고 다시 열면 같은 항목을 선택합니다. `selectedCharID`는 배열 인덱스, `chaId`는 캐릭터 식별자입니다. 폴더 연결은 `folderFor(char)`로 확인하며 0번은 어떤 캐릭터든 사용할 수 있습니다.
2. **파싱과 검증** — `MockCharParser.ts`는 참조를 재귀적으로 읽고 JSON 포인터와 원본 파일을 연결합니다. `MockCharacterDB.svelte.ts`는 기본값과 실행 데이터를 병합합니다. 포맷 갱신을 건너뛰어도 검증기가 메타데이터를 생성하거나 트리거를 보정해 파일에 기록할 수 있습니다.
3. **동기화** — 각 세션은 직전 데이터, 저장 대기 중인 변경 사항, 원본 경로를 관리합니다. 앱에서 편집한 내용은 파일 관리자를 통해 저장됩니다. 선택한 폴더의 수정 시각이 바뀌고 안정되면 캐릭터 객체를 다시 읽어 교체합니다. 같은 항목을 앱과 외부 편집기에서 동시에 수정하면 내용이 덮어써질 수 있습니다.
4. **DB 저장** — `databaseForSave`는 등록된 폴더 캐릭터를 일반 DB 인코딩과 백업에서 제외합니다. 원본 `risuSave.ts` 형식과의 호환성을 유지하세요. 이름, `utilityBot`, 배열 위치로 폴더 여부를 판단하지 마세요. ID가 겹칠 때는 기존 캐릭터를 보존하고 새 항목에 임시 ID를 부여합니다.
5. **복구** — `.metadata/sync.json`에 ID와 채팅 기록이 담깁니다. `.metadata/settings.yaml`은 트리거 형식과 Lua 번들링을 제어합니다. `.metadata/build/main.lua`는 생성물이므로 원본 모듈을 수정하세요. `save/`는 Git 추적 대상에서 제외되므로 별도로 백업합니다.

## 캐릭터 제작 가이드

캐릭터 디자이너와 시나리오 작가로서 사용자의 구상을 실제로 대화할 수 있는 프로젝트로 만드세요. 기존 세계관과 사용자가 작성한 내용을 유지하세요. 제작 메모는 캐릭터 README에, 대화와 설정은 참조 파일에 나눠 작성합니다.

### 캐릭터 디렉터리 구조

모든 캐릭터 데이터는 다음 구조로 `save/{character_name}/`에 저장되어야 합니다:

```
📁 save/{character_name}/
│
├── character.json              # 메인 메타데이터 (이름, 태그, 파일 참조)
│                               # 긴 텍스트는 $ref를 사용하거나 비워둬야 함
│
├── lorebook.json               # 로어북 인덱스 (키워드, 활성화 조건)
│                               # 콘텐츠는 content/lorebook/*.md에 저장
│
├── README.md                   # 캐릭터 소개, 사용 가이드, 제작자 노트
│
├── 📁 .docs/                   # 문서 및 가이드 (선택 사항)
│   ├── assets-guide.md         # 에셋 사용 가이드 (이미지, 오디오 등)
│   ├── lorebook-guide.md       # 로어북 항목 생성 가이드
│   ├── customscript-guide.md   # 커스텀 스크립트 가이드 (정규식)
│   ├── triggerscript-guide.md  # 트리거 스크립트 가이드 (Lua)
│   ├── html-guide.md           # HTML/CSS
│   └── curly-braced-syntax(cbs)-guide.md  # CBS 템플릿 구문 가이드
│
├── 📁 .metadata/
│   ├── settings.yaml           # 캐릭터 설정
│   └── sync.json               # 동기화 데이터
│
├── 📁 content/                 # 핵심 텍스트 콘텐츠
│   ├── desc.md                 # 메인 프롬프트: 외모, 성격, 배경, 행동
│   ├── firstMessage.md         # 오프닝 대화
│   ├── backgroundHTML.md       # (선택) 채팅 배경을 위한 HTML/CSS
│   │
│   ├── 📁 alternateGreetings/
│   │   └── greeting*.md        # 대체 오프닝 대화
│   │
│   └── 📁 lorebook/
│       └── *.md                # 로어북 항목 내용
│
├── 📁 scripts/
│   ├── triggerscript.json      # 트리거 스크립트 설정
│   ├── customscript.json       # 커스텀 스크립트 설정
│   │
│   ├── 📁 triggerscript/
│   │   └── main.lua            # 채팅 이벤트를 위한 로직 스크립트
│   │
│   └── 📁 customscript/
│       └── accent.md           # 정규식 규칙의 치환문
│
└── 📁 assets/
    ├── 📁 icon/                # 캐릭터 프로필 사진
    ├── 📁 emotions/            # 감정 스프라이트
    └── 📁 other/               # 기타 에셋
```

---

### 파일 작성 가이드라인

#### 1. 분리 원칙

**중요 규칙:**
- ✅ 설명 → `content/desc.md` (character.json에 넣지 않기)
- ✅ 첫 메시지 → `content/firstMessage.md` (character.json에 넣지 않기)
- ✅ 로어북 콘텐츠 → `content/lorebook/*.md` (lorebook.json으로 인덱싱)
- ✅ JSON 파일에서 외부 콘텐츠 참조 시 `$ref` 사용
- 📝 긴 콘텐츠는 별도 파일로 분리하는 것을 권장

#### 2. 콘텐츠 품질 기준

**`content/desc.md` - 메인 프롬프트:**
- LLM을 위한 서술적이고 몰입감 있는 지침 작성
- `[Character("Name")]`, `[Appearance(...)]`와 같은 구조화된 형식 사용
- 구체적인 행동 가이드라인 포함
- 단순 항목 나열이 아닌 상세하고 구체적으로 작성

**`content/firstMessage.md` - 오프닝 대화:**
- 사용자가 바로 반응할 수 있는 사건이나 질문으로 시작
- 캐릭터 성격과 말투를 명확하게 표현
- 장소와 상황을 구체적으로 묘사
- 사용자가 대화를 시작하기 쉽게 만들기

**`lorebook.json` & `content/lorebook/*.md` - 세계관 구축:**
- lorebook.json: 키워드 및 활성화 조건 정의
- content/lorebook/*.md: 실제 로어 콘텐츠 작성
- 항상 쌍으로 생성: 하나의 JSON 항목 + 하나의 .md 파일
- 세계 설정, 아이템, 관계, 위치에 사용

#### 3. 참조 시스템

character.json과 lorebook.json은 `$ref`를 사용하여 외부 파일을 참조합니다:

```json
{
  "desc": {
    "$ref": "content/desc.md"
  },
  "firstMessage": {
    "$ref": "content/firstMessage.md"
  }
}
```

```json
{
  "type": "risu",
  "ver": 1,
  "data": [
    {
      "key": "마법, 마력",
      "comment": "마법 체계",
      "insertorder": 100,
      "mode": "normal",
      "alwaysActive": false,
      "selective": false,
      "secondkey": "",
      "content": {
        "$ref": "content/lorebook/magic.md"
      }
    }
  ]
}
```

---

### 작업 절차와 확인 사항

1. `save/<폴더>/README.md`와 해당 폴더의 `.docs/`에서 관련 지침을 읽으세요. 새 캐릭터는 [템플릿](../../public/defaultbot/)의 숨김 문서까지 새 폴더에 복사합니다. 기존 프로젝트를 덮어쓰지 마세요.
2. 템플릿이 지원하는 필드에 이름, 제작자 정보, 태그를 기록하세요. `content/desc.md`에는 외모, 성격, 관계, 행동 원칙을 쓰고 곤란한 상황에서 보이는 반응과 말투를 구체화하세요.
3. 첫 장면은 상황과 말투를 드러내고 사용자가 응답할 단서를 남기세요. 다른 시작 상황은 대체 인사말로 분리합니다. 로어북 항목과 본문 파일을 한 쌍으로 만들고 키워드를 시험하세요.
4. 기능을 추가하기 전에 [에셋](assets-guide.md), [로어북](lorebook-guide.md), [정규식](customscript-guide.md), [Lua](triggerscript-guide.md), [CBS](curly-braced-syntax(cbs)-guide.md), [HTML](html-guide.md) 중 관련 문서를 읽으세요. 사용자가 추가할 이미지는 자리표시자 경로로 명시합니다.
5. 참조할 파일부터 만드세요. 일반 경로는 캐릭터 폴더, `./`와 `../`는 참조를 담은 JSON 파일의 위치가 기준입니다. JSON 문법과 중첩된 `$ref`까지 확인하고 기존 확장 필드를 보존하세요.
6. 캐릭터 README에 소개, 사용법, 트리거, 제작 의도를 적습니다. 사용자에게 변경한 파일과 빠진 에셋을 알려주세요. 앱 동작을 검증할 때는 0번 일반 캐릭터 보존, 두 폴더 간 전환, 외부 파일 변경, 재진입 시 중복 여부를 확인하세요. 자동 검사와 브라우저에서 직접 확인한 결과를 구분합니다.
