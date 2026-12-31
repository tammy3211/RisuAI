# 캐릭터 프로젝트의 HTML과 CSS

[파일 배치](#파일-배치) · [렌더링](#렌더링) · [선택자](#선택자) · [상태 패널](#상태-패널) · [상호작용](#상호작용) · [문제 해결](#문제-해결)

반복되는 컴포넌트에는 공통 CSS를, 개별 메시지에는 작은 HTML 조각을 사용하세요. 상태 패널은 응답에서 캡처한 값을 읽거나 현재 채팅에 저장된 값을 읽을 수 있습니다. 마크업을 쓰기 전에 값의 출처를 정하세요.

## 파일 배치

```text
character.json
content/backgroundHTML.md
scripts/customscript.json
scripts/customscript/status_display.md
scripts/triggerscript.json
scripts/triggerscript/main.lua
```

읽기 전용 패널에는 앞의 네 파일이면 충분합니다. 마지막 두 파일은 상호작용에 유용합니다. 다음은 `character.json`에 병합할 필드입니다.

```json
{
  "backgroundHTML": {"$ref": "content/backgroundHTML.md"},
  "customscript": {"$ref": "scripts/customscript.json"}
}
```

- 공통 `<style>` 블록은 `content/backgroundHTML.md`에 두세요.
- 표시를 인식하는 규칙은 `scripts/customscript.json`에 두세요.
- 치환 조각은 `scripts/customscript/status_display.md`에 두세요. Markdown 코드 펜스 없이 HTML 자체만 작성합니다.
- 인사말이 자체 마크업을 포함할 수 있습니다. 모델이 짧은 토큰을 반복해서 내보낼 때는 `editdisplay` 규칙이 유용합니다.

## 렌더링

표시되는 응답은 CBS, 표시 스크립트, Markdown 변환, 미디어 확장, HTML 정제를 차례로 거칠 수 있습니다. 처리는 컨텍스트에 따라 달라집니다. 저장된 메시지, 치환 텍스트, 최종 DOM을 따로 확인하세요.

### 마크업과 정제

RisuAI는 DOMPurify로 렌더링된 HTML을 정제합니다. `div`, `strong`, `span`, `button`, `form`, `label` 같은 의미 있는 마크업을 사용하세요. 동작은 RisuAI 동작과 Lua에 두세요. 인라인 이벤트 핸들러와 스크립트 태그는 채팅 콘텐츠에 적합하지 않습니다.

| 속성 | 용도 |
|---|---|
| `risu-trigger` | 이름으로 수동 트리거 실행 |
| `risu-id` | 이름 있는 트리거와 함께 전달되는 선택적 식별자 |
| `risu-btn` | Lua 버튼 핸들러에 키 전달 |
| `risu-form` | 폼 키와 제출된 필드를 Lua에 전달 |
| `risu-ctrl` | `{{bgm::theme}}` 같은 미디어가 쓰는 내부 제어 표시 |
| `risu-mark` | 메시지 정제 설정에서 보존되는 표시 속성 |

허용된 속성이라도 핸들러가 필요합니다. 온보딩 렌더러는 `risu-change-var-name`과 `risu-onboarding-action` 같은 바인딩을 추가합니다. 일반 메시지에는 그 온보딩 바인딩이 붙지 않습니다. HTTP와 HTTPS 링크는 따로 열립니다. 다른 링크 대상은 지워질 수 있습니다.

### Markdown 경계

빈 줄은 Markdown에서 HTML 블록을 끝낼 수 있습니다. 태그가 그대로 텍스트로 보이거나 추가 문단이 컴포넌트를 나누면 안쪽 태그를 붙여 두고, 바깥 수준의 네 칸 들여쓰기를 없애고, 코드 펜스가 없는지 확인하세요. 빈 줄이 원래 유효하지 않은 HTML은 아닙니다.

```html
<div class="library-note">
  <strong>Archive</strong>
  <span>Closed at dusk</span>
</div>
```

리터럴 텍스트로 시작하세요. 조각이 렌더링되면 변수 조회를 추가합니다. 그다음 표시 규칙을, 마지막으로 전체 CSS를 추가하세요. 이렇게 하면 없는 변수와 일치하지 않는 정규식을 구분할 수 있습니다.

## 선택자

채팅 렌더러는 HTML 클래스 이름 앞에 `x-risu-`를 붙입니다. 스타일 디코더도 클래스 선택자를 순회하며 일반 규칙의 범위를 `.chattext`로 한정합니다. HTML과 CSS에는 같은 일반 클래스 이름을 쓰세요. 이미 접두사가 붙은 클래스 선택자에는 다시 접두사를 붙이지 않습니다.

| 작성하는 CSS | 의미 | 렌더링된 선택자 예시 |
|---|---|---|
| `.panel` | 클래스 하나 | `.chattext .x-risu-panel` |
| `.panel.active` | 같은 요소의 두 클래스 | `.chattext .x-risu-panel.x-risu-active` |
| `.panel .active` | 두 번째 클래스를 가진 하위 요소 | `.chattext .x-risu-panel .x-risu-active` |
| `.panel > .title` | 바로 아래 자식 | `.chattext .x-risu-panel > .x-risu-title` |

복합 선택자는 두 번째 클래스에 접두사를 직접 붙이지 않아도 됩니다. 이 문서의 이전 예제에 있던 잘못된 설명을 바로잡습니다.

```html
<style>
.library-panel { --accent: #9cd9b8; }
.library-panel.active { border-left: .25em solid var(--accent); }
.library-panel .title { color: var(--accent); }
</style>
<div class="library-panel active">
  <strong class="title">West wing</strong>
</div>
```

- 컴포넌트 변수는 바깥 클래스에 선언하세요. 범위가 한정된 `:root` 선택자는 채팅 메시지 안에서 문서 루트를 선택할 수 없습니다.
- 메시지 사이의 충돌을 피하려면 `library-` 같은 구분되는 클래스 접두사를 사용하세요.
- 일반 스타일 디코딩 경로를 쓰려면 평범한 `<style>` 태그를 사용하세요. CSS 파싱이 실패하면 스타일 블록이 사라질 수 있습니다. 레이아웃을 조사하기 전에 중괄호와 선택자를 확인하세요.
- 미디어 쿼리는 재귀적으로 처리됩니다. 쿼리가 적용되지 않아도 기본 레이아웃을 읽을 수 있게 유지하세요.

## 상태 패널

이 예제는 응답마다 캡처한 값을 사용합니다. 플레이어가 피해를 입은 뒤에도 이전 메시지는 자기 값을 유지합니다.

### 1. 메시지 형식 정의

모델에게 아래 같은 줄을 출력하도록 요청하거나 테스트 메시지에 직접 입력하세요.

```text
[status HP=80/100 MP=30/50]
```

아래 규칙은 음이 아닌 정수와 표시된 공백을 정확히 받습니다. 캡처를 숫자로 제한하면 무관한 모델 텍스트가 마크업으로 삽입되는 것을 막을 수 있습니다.

### 2. 표시 규칙 등록

이 래퍼를 `scripts/customscript.json`으로 저장하거나, 규칙 하나를 기존 `data` 목록에 추가하세요.

```json
{
  "type": "regex",
  "data": [
    {
      "comment": "Render a historical status panel",
      "in": "\\[status HP=(\\d+)/(\\d+) MP=(\\d+)/(\\d+)\\]",
      "out": {"$ref": "./customscript/status_display.md"},
      "type": "editdisplay",
      "flag": "g<no_end_nl>",
      "ableFlag": true
    }
  ]
}
```

네 그룹은 현재 HP, 최대 HP, 현재 MP, 최대 MP입니다. JSON에서는 역슬래시를 두 번 써야 합니다. [정규식 치환](customscript-guide.md#패턴)을 참고하세요.

### 3. 조각 작성

다음을 `scripts/customscript/status_display.md`에 저장하세요.

```html
<section class="library-stats" aria-label="Character status">
  <strong class="library-stats-heading">Character status</strong>
  <div class="library-stat health"><span>HP</span><strong>$1 / $2</strong></div>
  <div class="library-stat magic"><span>MP</span><strong>$3 / $4</strong></div>
</section>
```

### 4. 반응형 CSS 추가

`content/backgroundHTML.md`에 다음 규칙을 한 번만 넣으세요.

```html
<style>
.library-stats {
  box-sizing: border-box;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(12em, 100%), 1fr));
  gap: .6em;
  max-width: 36em;
  padding: 1em;
  background: #202939;
  color: #fafafa;
  overflow-wrap: anywhere;
}
.library-stats-heading { grid-column: 1 / -1; }
.library-stat {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: .5em;
  padding: .5em;
  font-variant-numeric: tabular-nums;
}
.library-stat.health { border-left: .25em solid #91e2af; }
.library-stat.magic { border-left: .25em solid #92bcff; }
@media (max-width: 32em) {
  .library-stats { grid-template-columns: 1fr; }
}
</style>
```

예제가 **HP 80 / 100**과 **MP 30 / 50**을 표시하는지 확인하세요. 뷰포트 크기를 바꾸고 한 응답에 패널 두 개를 넣어 시험하세요. 색 강조가 없어도 텍스트 라벨은 여전히 유용합니다.

### 캡처 값 대신 실시간 값

패널이 항상 현재 상태를 보여 줘야 한다면 조각에 [CBS](curly-braced-syntax(cbs)-guide.md)를 사용하세요. 렌더링 전에 변수를 초기화하세요.

```html
<div class="library-stat health">
  <span>HP</span>
  <strong>{{getvar::hp}} / {{getvar::max_hp}}</strong>
</div>
```

나중에 다시 그리면 이 패널은 더 새로운 값을 반영할 수 있습니다. 과거 기록으로 사용하지 마세요. 표시 템플릿 안에서 변수를 쓰지 마세요.

### 이미지 추가

[에셋 가이드](assets-guide.md)에 설명된 대로 `brass_key`를 등록하고 `src`에 URL 토큰을 사용하세요.

```html
<img src="{{path::brass_key}}" alt="Brass archive key" style="max-width:100%;height:auto">
```

앱의 이미지 숨김 설정은 소스, 배경, 비디오 포스터를 대체할 수 있습니다. 자리표시자가 나타나면 파일 경로를 바꾸기 전에 설정을 확인하세요.

## 상호작용

### 버튼

```html
<button type="button" risu-trigger="openMap">Open map</button>
<button type="button" risu-btn="heal">Use potion</button>
```

첫 버튼은 이름 있는 수동 트리거를 실행합니다. CBS `{{button::Open map::openMap}}`도 같은 경로를 사용합니다. 두 번째 버튼은 Lua로 전달합니다. 버튼마다 동작 속성은 하나만 쓰고, 의도치 않은 제출을 막으려면 폼 안에서 `type="button"`을 지정하세요.

```lua
function onButtonClick(id, data)
    if data ~= "heal" then return end
    local hp = tonumber(getChatVar(id, "hp")) or 0
    local maxHp = tonumber(getChatVar(id, "max_hp")) or 100
    setChatVar(id, "hp", tostring(math.min(maxHp, hp + 10)))
end
```

### 폼

```html
<form risu-form="route">
  <label>Destination
    <select name="destination">
      <option value="atrium">Atrium</option>
      <option value="stacks">Stacks</option>
    </select>
  </label>
  <button type="submit">Travel</button>
</form>
```

```lua
function onFormSubmit(id, event, meta)
    if event ~= "route" then return end
    local destination = json.decode(meta).data.destination
    if destination == "atrium" or destination == "stacks" then
        setChatVar(id, "location", destination)
    end
end
```

폼 컨트롤에는 이름이 필요합니다. 이름이 반복되면 배열이 될 수 있고 선택하지 않은 컨트롤은 빠질 수 있습니다. 라디오 그룹이나 고정 ID에 의존하기 전에 렌더링된 사본이 둘 이상일 때를 시험하세요. [Lua 상호작용](triggerscript-guide.md#버튼과-폼)을 참고하세요.

## 문제 해결

| 증상 | 진단 |
|---|---|
| 원본 표시가 그대로 보임 | 정규식과 대소문자, 공백, 이스케이프한 대괄호를 비교 |
| 패널 값이 비어 있음 | 템플릿이 캡처 값과 채팅 변수 중 무엇을 읽는지 확인 |
| 규칙이 일치하지 않음 | 최종 클래스 목록, 복합 선택자, 범위가 한정된 CSS를 확인 |
| 여분의 공백 | Markdown 경계, 끝의 개행, `<no_end_nl>`을 확인 |
| 버튼이 아무 동작도 하지 않음 | 렌더링된 동작 속성과 Lua 콜백 이름을 확인 |
| 폼이 필드를 제출하지 않음 | 컨트롤 이름을 확인하고 콜백의 세 번째 인자를 디코딩 |
| 모바일에서 패널이 넘침 | 고정 너비를 없애고 줄바꿈을 허용하며 가장 긴 번역 라벨로 시험 |

저장소 참조: 정제와 CSS는 `src/ts/parser/parser.svelte.ts`, 치환은 `src/ts/process/scripts.ts`, 클릭과 제출 처리는 `src/lib/ChatScreens/Chat.svelte`입니다.
