# 로어북

[파일](#파일) · [매칭](#매칭) · [폴더](#폴더) · [재귀](#재귀) · [토큰 예산](#토큰-예산) · [데코레이터](#데코레이터) · [테스트](#테스트)

로어북은 항목이 조건을 만족할 때 세계관 정보를 모델 컨텍스트에 추가합니다. 매 턴 필요한 정보는 짧은 핵심 항목이나 캐릭터 설명에 넣으세요. 선택적인 세부 정보에는 구체적인 트리거를 주세요.

## 파일

```text
character.json
lorebook.json
content/lorebook/
├── library.md
├── ward.md
└── archivist.md
```

`character.json`에서 `globalLore`로 인덱스를 연결하세요.

```json
{
  "globalLore": {"$ref": "lorebook.json"}
}
```

### 실제로 동작하는 항목 쌍

다음 내용을 `lorebook.json`에 저장하고 아래 두 Markdown 파일을 만드세요. `risu` 래퍼는 BotMaker 템플릿과 같습니다. `extentions`를 비롯해 직렬화된 키의 철자를 그대로 유지하세요.

```json
{
  "type": "risu",
  "ver": 1,
  "data": [
    {
      "comment": "West library",
      "key": "library,stacks",
      "secondkey": "",
      "insertorder": 100,
      "mode": "normal",
      "alwaysActive": false,
      "selective": false,
      "content": {"$ref": "content/lorebook/library.md"},
      "folder": "",
      "useRegex": false,
      "extentions": {"risu_case_sensitive": false}
    },
    {
      "comment": "Silver ward",
      "key": "silver ward",
      "secondkey": "touch,key",
      "insertorder": 120,
      "mode": "normal",
      "alwaysActive": false,
      "selective": true,
      "content": {"$ref": "content/lorebook/ward.md"},
      "folder": "",
      "useRegex": false
    }
  ]
}
```

**content/lorebook/library.md**

```markdown
The west library closes at dusk. A silver ward seals the archive door.
```

**content/lorebook/ward.md**

```markdown
@@role system
@@priority 130
The silver ward opens only when {{user}} touches the lock with a brass key.
```

첫 시험에서는 "touch"나 "key" 없이 "library"만 언급하세요. library 항목만 활성화되어야 합니다. 다음으로 "I touch the library door."를 시험하세요. 재귀 스캔이 켜져 있으면 첫 항목이 "silver ward"를 제공하고 사용자 입력이 "touch"를 제공합니다. 격리 옵션은 [재귀](#재귀)를 참고하세요.

### 필드 설명

| 필드 | 의미 |
|---|---|
| `comment` | 편집기에 표시되고 Lua `getLoreBooks`가 정확히 일치시키는 제목 |
| `key` | 쉼표로 구분한 대안 목록. 폴더 행에서는 폴더 식별자 |
| `secondkey` | `selective`가 켜져 있을 때 쓰는 보조 대안 목록 |
| `selective` | 비어 있지 않은 보조 목록에서도 기본 목록과 함께 일치해야 함 |
| `alwaysActive` | 일반 키워드 검사를 건너뜀. 다른 조건과 토큰 예산은 여전히 적용될 수 있음 |
| `insertorder` | 위치 정렬 값이자 초기 예산 우선순위 |
| `mode` | 일반 항목에는 `normal`, 정리용에는 `folder` |
| `content` | 텍스트 또는 파일 참조. 새 프로젝트에서는 본문을 Markdown에 저장 |
| `folder` | 상위 폴더의 정확한 키. 최상위에서는 빈 문자열 |
| `useRegex` | 검색 키를 슬래시로 감싼 정규식으로 해석 |
| `extentions` | 확장 메타데이터. 항목을 가져오거나 순서를 바꿀 때 필드 보존 |
| `id` | 일부 연결된 항목과 지속 활성화 규칙이 사용하는 기존 식별자 |

TypeScript 모델은 `multiple`, `constant`, `child`도 받습니다. 가져온 데이터는 보존하세요. `child`는 같은 ID를 쓰는 앞선 항목에 의존할 수 있습니다. 폴더 관계는 대신 `folder` 필드를 사용합니다.

## 매칭

### 일반 텍스트

스캐너는 `loreSettings.scanDepth` 또는 전역 설정에 따라 최근 메시지를 검색합니다. 쉼표로 구분한 목록마다 대안이 들어갑니다. 선택 항목은 기본 일치 하나와 보조 일치 하나가 필요합니다. 두 일치는 검색 범위 안의 서로 다른 메시지에 있어도 됩니다.

| 기본 | 보조 | 일치하는 텍스트 | 결과 |
|---|---|---|---|
| `gate,door` | `brass,key` | "I try the gate with a key." | 두 목록 모두 일치 |
| `gate,door` | `brass,key` | "I try the door." | 보조 일치 없음 |
| `gate,door` | 비어 있음 | "A gate opens." | 기본 목록만 검사 |

현재 일반 텍스트 스캐너는 텍스트와 키를 소문자로 바꿉니다. 부분 일치에서는 부분 문자열을 확인하기 전에 일반 공백을 제거합니다. `art`처럼 짧은 키가 `cart`에 일치할 수 있습니다. 전체 단어 일치는 공백으로 나누므로 구두점이나 단어 사이 공백이 없는 언어는 추가 시험이 필요합니다. 빈 대안과 끝의 쉼표는 피하세요.

`alwaysActive`가 false이고 `key`가 비어 있으면 스캐너는 데코레이터를 평가하기 전에 해당 항목을 건너뜁니다.

### 정규식 키

로어북 스캐너는 [정규식 스크립트](customscript-guide.md)의 `in` 필드와 달리 `/pattern/flags` 형식을 기대합니다. 항목의 예시 조각입니다.

```json
{
  "key": "/\\b(?:gate|door)\\b/i",
  "secondkey": "/\\bkey\\b/i",
  "selective": true,
  "useRegex": true
}
```

- 대소문자를 무시하려면 `i`를 쓰세요. 일반 매칭은 양쪽을 소문자로 바꾸므로 대소문자가 중요하면 `i` 없이 정규식을 사용하세요.
- JSON에서는 역슬래시를 두 번 씁니다. 디코딩 후 정규식 엔진은 역슬래시 하나를 받습니다.
- 두 키 목록 모두 같은 정규식 설정을 사용합니다. 각 패턴이 파싱되어야 합니다. 잘못된 키는 검색을 실패시킬 수 있습니다.
- 스캐너는 컴파일 전에 쉼표로 나눕니다. `{1,3}` 같은 수량자까지 포함해 패턴 안의 쉼표는 피하세요. 하나의 패턴 안에서 `|`로 대안을 만드는 편이 좋습니다.

## 폴더

폴더는 편집기에서 항목을 묶습니다. `key`가 폴더를 하위 항목과 연결합니다. Markdown 하위 디렉터리만으로는 로어북 폴더가 만들어지지 않습니다.

### 상위 항목

```json
{
  "key": "\uf000folder:world_info",
  "comment": "🌍 Worldbuilding Folder",
  "insertorder": 100,
  "mode": "folder",
  "alwaysActive": false,
  "selective": false,
  "secondkey": "",
  "content": "",
  "folder": "",
  "useRegex": false,
  "extentions": {
    "risu_case_sensitive": false
  }
}
```

### 하위 항목

이 객체를 같은 `data` 배열에 넣고 `content/lorebook/archivist.md`를 만드세요.

```json
{
  "comment": "Archivist",
  "key": "archivist,curator",
  "secondkey": "",
  "insertorder": 90,
  "mode": "normal",
  "alwaysActive": false,
  "selective": false,
  "folder": "\uf000folder:world_info",
  "content": {"$ref": "content/lorebook/archivist.md"}
}
```

고유하고 안정적인 폴더 키를 사용하세요. 표시되는 `comment`는 자유롭게 바꿀 수 있습니다. 키를 바꾸면 각 하위 항목의 `folder`도 갱신하세요. 중첩 폴더도 상위 폴더를 가질 수 있습니다. 순환 참조를 피하고 상위 항목을 삭제하기 전에 하위 트리를 확인하세요.

## 재귀

활성화된 항목은 그 내용을 이후 스캔에 기여할 수 있습니다. 캐릭터 수준의 `recursiveScanning`은 현재 스캐너에서 기본값이 true입니다. 이 때문에 간접 일치가 예상치 못한 활성화처럼 보일 수 있습니다.

```text
message "touch the library door"
  -> library.md contains "silver ward"
     -> ward.md sees both "silver ward" and "touch"
```

- library 항목에 `@@unrecursive`를 넣으면 그 내용이 이후 검색에 들어가지 않습니다.
- ward 항목에 `@@no_recursive_search`를 넣으면 그 항목은 채팅 텍스트만 검색합니다.
- 캐릭터 기본값이 꺼져 있어도 항목에 `@@recursive`를 넣으면 그 텍스트를 이후 검색에 제공합니다.

항목 사이의 연결에는 짧고 구체적인 키를 쓰세요. 여러 항목에 반복되는 고유 명사는 서로 무관한 사실을 컨텍스트로 끌어올 수 있습니다. 직접 활성화와 간접 활성화를 따로 시험하세요.

## 토큰 예산

1. 항목이 활성화 검사를 통과합니다. 엔진은 토큰 계산을 위해 [CBS](curly-braced-syntax(cbs)-guide.md)를 평가하며, 변수 쓰기는 활성화하지 않습니다.
2. 후보를 우선순위 내림차순으로 정렬합니다. 처음에는 우선순위가 `insertorder`와 같습니다. `@@priority N`으로 위치와 무관하게 빠듯한 예산에서 살아남을 항목을 바꿀 수 있습니다.
3. 각 항목은 남은 예산에 들어갈 때 유지됩니다. 너무 큰 항목은 건너뛰어도 뒤의 짧은 항목은 여전히 들어갈 수 있습니다.
4. 선택된 항목은 배치 전에 순서 내림차순으로 정렬됩니다. 위치와 깊이 데코레이터, 프롬프트 템플릿이 항목이 나타나는 위치에 영향을 줍니다.

100 토큰 예산의 예입니다.

| 항목 | 우선순위 | 비용 | 결과 |
|---|---:|---:|---|
| 문 규칙 | 130 | 60 | 포함, 40 남음 |
| 기록 보관소 역사 | 100 | 55 | 건너뜀 |
| 기록 보관인 이름 | 90 | 20 | 포함, 20 남음 |

비용은 설명을 위한 값입니다. 활성 토크나이저로 확장된 텍스트를 측정하세요. 항상 활성화된 규칙도 토큰을 소비합니다. 핵심 사실은 짧게 유지하고 역사적 세부 정보는 별도 항목에 넣으세요.

## 데코레이터

지시문을 Markdown 본문 시작 부분에서 각각 한 줄에 배치하세요. 그 아래에 본문을 이어서 씁니다. 항목에 필요한 지시문만 사용하세요.

```markdown
@@role system
@@scan_depth 4
@@activate_only_after 5
@@priority 150
The archivist addresses {{user}} by their title, never by their surname.
```

### 시점과 조건

| 지시문 | 동작 |
|---|---|
| `@@scan_depth N` | 이 항목의 검색 범위 재정의 |
| `@@activate_only_after N` | 첫 인사말을 포함해 채팅 길이가 N 이상일 때만 활성화 |
| `@@activate_only_every N` | N의 배수일 때만 활성화. 양의 정수를 사용 |
| `@@is_greeting N` | 기본 메시지는 인사말 0, 첫 대체 인사말은 1처럼 일치 |
| `@@probability N` | 백분율 확률 적용 |
| `@@activate`, `@@dont_activate` | 활성화 또는 비활성화 강제 |
| `@@keep_activate_after_match` | 성공한 활성화를 채팅에 기억 |
| `@@dont_activate_after_match` | 첫 성공 이후 활성화 억제 |

지속 조건은 항목 ID나 콘텐츠 기반 대체 값으로 상태 키를 만듭니다. 기억 동작이 있는 항목을 바꾼 뒤에는 새 채팅으로 시험하세요. 서로 충돌하는 강제 지시문은 함께 쓰지 마세요.

### 검색과 예산

| 지시문 | 동작 |
|---|---|
| `@@additional_keys` | 필수 검색 그룹 추가 |
| `@@exclude_keys` | 제외 그룹의 일치를 거부 |
| `@@exclude_keys_all` | 제외 그룹에 스캐너의 전체 키 모드 사용 |
| `@@match_full_word`, `@@match_partial_word` | 기본 일반 텍스트 매칭 모드 재정의 |
| `@@priority N` | 예산 우선순위 재정의 |
| `@@ignore_on_max_context` | 우선순위를 −1000으로 만들어 늦은 후보로 설정 |

활성화가 강제되었거나 `alwaysActive`가 true이면 일반 검색 그룹은 건너뜁니다. 항상 활성화된 항목에 키워드 제외를 붙이고 제외가 이기기를 기대하지 마세요.

### 배치

| 지시문 | 동작 |
|---|---|
| `@@role system` | 역할 설정. `user` 또는 `assistant`도 받음 |
| `@@depth N`, `@@reverse_depth N` | 깊이 또는 역 깊이 배치 선택 |
| `@@position before_desc` | 그 밖에 `after_desc`, `personality`, `scenario` 및 `pt_`로 시작하는 이름을 인식 |
| `@@inject_at`, `@@inject_lore` | 프롬프트나 로어 항목에서 주입 대상 지정 |
| `@@inject_prepend`, `@@inject_replace` | 주입에 대해 앞에 붙이기 또는 교체 작업 선택 |

주입이나 사용자 정의 템플릿을 쓸 때는 최종 프롬프트를 확인하세요. 활성화된 항목과 유효한 대상은 별개의 요구 사항입니다.

## 테스트

1. 항목이 `data`에 있고 `$ref`가 해석되는지 확인하세요. 다른 위치에 같은 기본 이름의 파일이 있으면 오래된 경로가 숨겨질 수 있습니다.
2. 일치하는 메시지 하나, 일치하지 않는 메시지, 보조 키 실패를 시험하세요.
3. 최근 기록, 선택한 인사말, 기억된 활성화, 재귀 소스를 확인하세요.
4. 확장된 항목 크기, 예산 우선순위, 대상 프롬프트 구획을 확인하세요.
5. 동적으로 바뀌는 내용이라면 [Lua](triggerscript-guide.md#로어)가 쓰는 채팅 로컬 로어와 프로젝트 인덱스를 구분하세요.

저장소 참조: `src/ts/process/lorebook.svelte.ts`가 매칭과 예산을 처리하고, `src/ts/process/lorebookFolders.ts`가 폴더 연결을 처리하며, `src/ts/storage/database.svelte.ts`가 저장 필드를 정의합니다.
