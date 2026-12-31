# 정규식 스크립트

[파일](#파일) · [모드](#모드) · [패턴](#패턴) · [플래그](#플래그) · [명령](#명령) · [CBS](#cbs) · [테스트](#테스트)

반복 가능한 텍스트 변환에는 정규식 스크립트를 사용하세요. 상태 변경이나 전체 메시지 배열이 필요한 로직에는 [Lua 트리거](triggerscript-guide.md)를 참고하세요.

## 파일

`character.json`에서 `customscript`가 규칙 목록을 가리키게 하세요.

```json
{
  "customscript": {"$ref": "scripts/customscript.json"}
}
```

기본 파일은 `regex` 래퍼와 `data` 배열을 사용합니다. 규칙에는 설명용 `comment`, 입력 패턴 `in`, 치환문 `out`, 처리 단계 `type`이 있습니다. 선택 항목인 `flag` 문자열은 `ableFlag`로 켭니다.

### 완전한 규칙 하나

다음 내용을 `scripts/customscript.json`에 저장하세요. 패턴은 대괄호 표시에서 현재 HP와 최대 HP를 캡처합니다.

```json
{
  "type": "regex",
  "data": [
    {
      "comment": "Format a health marker",
      "in": "\\[HP: (\\d+)/(\\d+)\\]",
      "out": {"$ref": "./customscript/health.md"},
      "type": "editdisplay",
      "flag": "g<no_end_nl>",
      "ableFlag": true
    }
  ]
}
```

다음 한 줄을 `scripts/customscript/health.md`에 저장하세요.

```html
<strong class="health">Health $1 of $2</strong>
```

`[HP: 8/10]`에 대해 라벨은 "Health 8 of 10"으로 표시되어야 합니다. 원래 표시는 채팅 데이터에 그대로 남습니다. 공통 스타일은 `content/backgroundHTML.md`에 두세요.

### 참조 경로

| `scripts/customscript.json`의 값 | 캐릭터 폴더의 파일 |
|---|---|
| `./customscript/health.md` | `scripts/customscript/health.md` |
| `scripts/customscript/health.md` | 같은 파일, 캐릭터 루트 기준 |
| `./customscript/filters/name.md` | `scripts/customscript/filters/name.md` |
| `../content/shared.md` | `content/shared.md` |

`"Health $1 of $2"`처럼 짧은 치환문에는 인라인 문자열을 쓰세요. 긴 치환문은 별도 파일에 두세요. 그 파일 끝의 개행도 치환문의 일부가 됩니다.

## 모드

네 가지 소문자 이름은 서로 다른 처리 단계를 뜻합니다. 패턴을 쓰기 전에 단계를 먼저 정하세요.

| 모드 | 입력 | 예시 | 확인할 것 |
|---|---|---|---|
| `editinput` | 사용자 입력 | 짧은 명령 확장 | 제출된 메시지 확인 |
| `editoutput` | 생성된 응답 | 반복되는 라벨 정규화 | 저장된 응답 확인 |
| `editprocess` | 모델에 보낼 메시지 | 컨텍스트에서 표시용 주석 제거 | 나가는 프롬프트 확인 |
| `editdisplay` | 표시용으로 준비된 텍스트 | 패널 그리기 또는 표시 숨기기 | 렌더링된 텍스트와 저장된 텍스트 비교 |

일반적인 표시와 처리 단계 치환은 작업 사본을 변환합니다. `@@inject` 같은 특수 동작은 채팅 데이터에도 쓸 수 있습니다. `editprocess`는 기록 항목마다 실행됩니다. 요청 전체를 편집하려면 Lua의 `editRequest` 리스너를 사용하세요.

### 단계마다 규칙 하나

`data`에 넣는 예시 항목입니다. 먼저 각각 따로 시험하세요. 출력 단계에서 표시를 다시 쓰면 표시 규칙이 받는 내용이 달라집니다.

```json
[
  {
    "comment": "Expand the look command",
    "type": "editinput",
    "in": "^/look$",
    "out": "Look around the room."
  },
  {
    "comment": "Remove the speaker label",
    "type": "editoutput",
    "in": "^Narrator:\\s*",
    "out": ""
  },
  {
    "comment": "Omit interface markers from history",
    "type": "editprocess",
    "in": "\\[ui:[^\\]]+\\]",
    "out": ""
  },
  {
    "comment": "Show the same marker as a label",
    "type": "editdisplay",
    "in": "\\[ui:([^\\]]+)\\]",
    "out": "<strong>$1</strong>"
  }
]
```

## 패턴

`in`은 JavaScript의 `RegExp` 생성자로 전달됩니다. 패턴 본문에는 슬래시 구분자를 넣지 마세요. 로어북 정규식 키는 다른 형식을 사용합니다.

| 원하는 일치 | JSON 문자열 |
|---|---|
| 하나 이상의 숫자 | `"\\d+"` |
| 구문 양쪽의 별표 기호 | `"\\*([^*]+)\\*"` |
| 대괄호 태그 | `"\\[tag\\]"` |
| Name으로 시작하는 첫 줄 | `m` 플래그와 함께 `"^Name: (.+)$"` |
| 여러 줄에 걸친 블록 | `s` 플래그와 함께 `"<note>(.*?)</note>"` |

JSON 파서가 이스케이프 한 단계를 제거합니다. 외부 Markdown 치환문은 텍스트로 읽히므로 JSON 문자열 이스케이프를 쓰지 않습니다.

### 치환 토큰

| 토큰 | 일반 치환문에서의 의미 |
|---|---|
| `$&` | 일치한 전체 문자열 |
| `$1`, `$2` | 여는 괄호 순서대로의 캡처 |
| `$<name>` | 패턴이 해당 그룹을 정의했을 때의 이름 있는 캡처 |
| `$$` | 달러 기호 자체 |
| `$n` | RisuAI가 치환 전에 이 시퀀스를 줄바꿈으로 변환 |

번호가 붙는 캡처를 늘리지 않고 묶기만 하려면 `(?:...)`를 쓰세요. 이동 명령은 자체 치환 로직을 사용하므로 그쪽에서는 번호 캡처를 사용하는 편이 좋습니다.

## 플래그

`ableFlag`가 없거나 false이면 스크립트는 `g`를 사용하고 사용자 정의 플래그를 무시합니다. true이면 플래그가 비어 있거나 없을 때도 `g`로 대체됩니다. 동작 태그를 추출한 뒤 엔진은 지원하지 않는 글자와 중복 글자를 제거합니다. 남는 글자가 없으면 `u`를 사용합니다. `u`와 `v`를 함께 쓰는 것은 유효하지 않습니다.

| 글자 | 동작 |
|---|---|
| `g` | 일치하는 모든 부분 치환 |
| `i` | 대소문자 무시 |
| `m` | 앵커가 줄 경계와 일치 |
| `s` | 점이 줄바꿈을 넘어 일치 |
| `u`, `v` | 유니코드 모드. 런타임이 지원하는 하나를 선택 |
| `d` | 일치 위치 정보 포함 |
| `y` | 현재 정규식 위치에서 일치 |

### 순서

엔진은 프리셋, 캐릭터, 모듈 규칙 순으로 수집합니다. 숫자 순서 태그는 규칙을 우선순위 내림차순으로 정렬합니다. 기본값은 0입니다. 뒤의 규칙은 앞선 치환 결과를 봅니다.

- `gi<order 20>`은 기본 규칙보다 먼저 실행되고 대소문자를 무시합니다.
- `g<order 10,cbs>`는 하나의 태그에 여러 동작을 결합합니다.
- `g<cbs><no_end_nl>`은 태그를 따로 씁니다.

모두 잡는 패턴이 다른 규칙의 표시를 소비할 수 있습니다. 구분되는 접두사를 쓰고 우선순위를 올리기 전에 중간 출력을 확인하세요.

## 명령

`out`의 특수 접두사나 `flag`의 동작 태그는 작업을 바꿀 수 있습니다. 접두사는 치환 파일의 맨 앞에 두세요. 앞에 공백이 있으면 인식되지 않을 수 있습니다.

| 접두사 | 동작 태그 | 효과 |
|---|---|---|
| `@@emo happy` | — | 일치 시 이름이 정확히 `happy`인 등록된 감정 선택 |
| `@@move_top $1` | `<move_top>` | 일치 하나를 제거하고 치환문을 남은 텍스트 위로 이동 |
| `@@move_bottom $1` | `<move_bottom>` | 치환문을 남은 텍스트 아래로 이동 |
| `@@inject` | `<inject>` | 메시지 인덱스와 함께 현재 텍스트를 메시지에 쓰고 작업 텍스트에서 일치 부분 제거 |
| `@@repeat_back end` | `<repeat_back>` | 현재 텍스트에 패턴이 없으면 바로 앞의 같은 역할 메시지에서 시도 |
| — | `<no_end_nl>` | `>`로 끝나는 치환문 뒤에 자동으로 붙는 개행 억제 |
| — | `<cbs>` | 컴파일 전에 패턴의 CBS 평가 |

### 머리말 옮기기

```json
{
  "comment": "Put the location first",
  "type": "editdisplay",
  "in": "\\[place: ([^\\]]+)\\]",
  "out": "@@move_top Location: $1",
  "flag": "g",
  "ableFlag": true
}
```

`The door opens. [place: Atrium]`에 대해 새 첫 줄은 `Location: Atrium`입니다. 두 이동 작업은 처리 중에 `g`를 제거하므로 모든 일치를 옮기기를 기대하지 마세요.

### 표시 이어받기

```json
{
  "comment": "Repeat a missing weather marker",
  "type": "editdisplay",
  "in": "\\[weather: [^\\]]+\\]",
  "out": "@@repeat_back start_nl"
}
```

검색은 같은 역할의 이전 메시지로 거슬러 올라가고, 없으면 선택한 인사말로 대체합니다. 지원하는 배치는 `start`, `end`, `start_nl`, `end_nl`입니다. 이 동작은 채팅 인덱스가 필요합니다. 현재 구현은 이전 텍스트에 일치가 없어도 첫 일치에 접근할 수 있습니다. 그 경우를 시험하거나, 표시가 선택 사항이라면 방어 코드가 있는 Lua 리스너를 사용하세요.

## CBS

스크립트 파이프라인은 정규식 목록을 적용하기 전에 작업 텍스트의 CBS를 파싱합니다. 텍스트를 바꾸는 일반 치환이 성공하면 CBS를 다시 실행합니다. 패턴 치환은 `<cbs>`로 따로 제어합니다.

### 치환 파일에서 변수 표시

**scripts/customscript/character_status.md**:
```markdown
<div class="status-card">
  <h3>{{getvar::char_name}}</h3>
  <p>HP: {{getvar::hp}}/{{getvar::max_hp}}</p>
  <p>Level: {{getvar::level}}</p>
</div>
```

**customscript.json의 참조**:
```json
{
  "type": "regex",
  "data": [
    {
      "comment": "Display status window",
      "in": "<status>",
      "out": {
        "$ref": "./customscript/character_status.md"
      },
      "type": "editdisplay",
      "flag": "g",
      "ableFlag": true
    }
  ]
}
```

`char_name`, `hp`, `max_hp`, `level`은 캐릭터 기본값이나 트리거에서 초기화하세요. 이 규칙은 렌더링 시점의 값을 읽습니다. `$1`처럼 캡처한 과거 값은 현재 상태가 바뀌면 동작이 다릅니다.

### 패턴에 변수 사용

```json
{
  "comment": "Highlight the current room",
  "type": "editdisplay",
  "in": "{{getvar::room}}",
  "out": "<strong>$&</strong>",
  "flag": "gi<cbs><no_end_nl>",
  "ableFlag": true
}
```

`Atrium`처럼 통제된 값을 사용하세요. 확장된 값은 정규식의 일부가 됩니다. `.`이나 `[` 같은 구두점은 일치를 바꾸거나 식을 무효로 만들 수 있습니다. 임의의 텍스트에는 Lua 리터럴 매칭을 사용하세요.

## 테스트

1. 일치하는 입력, 일치하지 않는 입력, 같은 메시지에 두 번 일치하는 경우를 시험하세요.
2. 표시에 포함된 개행과 리터럴 구두점을 시험하세요.
3. 결과가 저장 텍스트, 모델 컨텍스트, 표시 중 어디에 속하는지 확인하세요.
4. HTML이 이스케이프되거나 패널이 보이지 않으면 실제 치환문을 확인하고 [HTML 가이드](html-guide.md)를 참고하세요.
5. 변수가 없으면 기본값과 [CBS 구문](curly-braced-syntax(cbs)-guide.md)을 확인하세요. 파일을 찾지 못하면 참조를 담은 JSON이 있는 디렉터리부터 확인하세요.

저장소의 구현 참조는 규칙 처리를 담당하는 `src/ts/process/scripts.ts`와 프롬프트 구성을 담당하는 `src/ts/process/index.svelte.ts`입니다.
