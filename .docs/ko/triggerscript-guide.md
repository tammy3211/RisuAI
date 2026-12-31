# 트리거 스크립트와 Lua API

트리거로 상태를 바꾸거나, 메시지에 반응하거나, 상호작용을 처리하세요. 단순한 텍스트 치환은 [정규식 가이드](customscript-guide.md)부터 시작하세요. 마크업과 레이아웃은 [HTML과 CSS](html-guide.md)를 참고하세요.

[설정](#설정) · [이벤트](#이벤트) · [접근 권한](#접근-권한) · [변수](#변수) · [메시지](#메시지) · [캐릭터와 페르소나](#캐릭터와-페르소나) · [로어](#로어) · [편집 리스너](#편집-리스너) · [버튼과 폼](#버튼과-폼) · [비동기 호출](#비동기-호출) · [모듈](#모듈) · [레시피](#레시피) · [문제 해결](#문제-해결)

예제의 경로는 하나의 캐릭터 폴더를 기준으로 합니다. 완전한 이벤트 예제는 각각 따로 실행할 수 있습니다. 같은 전역 함수에 예제 두 개를 쓰려면 본문을 병합하세요. 뒤에 정의한 `onStart`가 앞의 정의를 대체합니다.

## 설정

### 형식 선택

`character.json`은 `triggerscript` 필드로 JSON 배열을 가리킵니다.

```json
{
  "triggerscript": {"$ref": "scripts/triggerscript.json"}
}
```

기존 프로젝트를 바꾸기 전에 `.metadata/settings.yaml`을 확인하세요. 폴더 검증기는 `triggerversion`에 따라 **첫 항목**을 정규화하고 그 변경을 디스크에 저장할 수 있습니다.

| 형식 | 의도된 작업 흐름 | 검증기가 하는 일 |
|---|---|---|
| `v1` | 기존 이벤트, 조건, 효과 목록 유지 | 첫 효과가 `v2Header`나 `triggerlua`이면 첫 항목 제거 |
| `v2` | 편집기에서 시각적 동작 배치 | `v2Header` 효과를 가진 수동 트리거가 없으면 앞에 추가 |
| `lua` | 소스 파일에서 이벤트 함수 편집 | 빈 `triggerlua` 효과를 가진 시작 항목이 없으면 앞에 추가 |

이 설정을 바꾼다고 기존 동작이 다른 언어로 변환되지는 않습니다. 전환하기 전에 배열과 소스 파일을 백업하세요. 코드가 빈 헤더는 여러분의 메인 파일을 스스로 찾아내지 못합니다.

v1 항목은 입력 시 채팅 변수를 설정할 수 있습니다.

```json
[
  {
    "comment": "Mark a new input",
    "type": "input",
    "conditions": [],
    "effect": [{"type": "setvar", "var": "received", "operator": "=", "value": "1"}]
  }
]
```

v2 배열은 이 헤더로 시작합니다. 시각 편집기로 동작을 추가하고, JSON을 수정할 때는 순서와 들여쓰기를 유지하세요.

```json
[
  {
    "comment": "",
    "type": "manual",
    "conditions": [],
    "effect": [{"type": "v2Header", "code": "", "indent": 0}]
  }
]
```

### Lua 프로젝트 시작

참조를 추가하기 전에 소스 파일을 먼저 만드세요. 프로젝트에는 다음 파일이 있어야 합니다.

```text
character.json
.metadata/settings.yaml
scripts/triggerscript.json
scripts/triggerscript/main.lua
```

`.metadata/settings.yaml`에서는 파일 하나로 시작하세요.

```yaml
triggerversion: "lua"
useluabundle: false
```

`scripts/triggerscript.json`에는 아래 Lua 항목을 사용하세요. `scripts/`로 시작하는 경로는 캐릭터 폴더를 기준으로 합니다. 이 JSON 파일을 기준으로 한 같은 경로는 `./triggerscript/main.lua`입니다.

```json
[
  {
    "comment": "Library events",
    "type": "start",
    "conditions": [],
    "effect": [
      {
        "type": "triggerlua",
        "code": {"$ref": "scripts/triggerscript/main.lua"}
      }
    ],
    "lowLevelAccess": false
  }
]
```

`scripts/triggerscript/main.lua`에서 값을 한 번 초기화하고 플레이어 행동에 반응하세요.

```lua
function onStart(id)
    if not tonumber(getChatVar(id, "keys")) then
        setChatVar(id, "keys", "0")
    end
end

function onInput(id)
    local text = getUserLastMessage(id)
    if text == "/take-key" then
        setChatVar(id, "keys", "1")
    end
end

function onOutput(id)
    log({keys = getChatVar(id, "keys")})
end
```

테스트 채팅에서 `/take-key`를 보내고 응답 후 로그를 확인하세요. 다음 턴에도 값은 1로 유지되어야 합니다. 이 예제는 명령을 관찰만 합니다. 메시지에서 명령을 제거하지는 않습니다.

## 이벤트

| 콜백 | 호출 시점 | 주 용도 |
|---|---|---|
| `onInput(id)` | 사용자 입력 이벤트 | 최신 사용자 텍스트 확인, 명령 인식 |
| `onStart(id)` | 채팅 처리 시작 | 상태 초기화 또는 컨텍스트 준비 |
| `onOutput(id)` | 모델 출력 이벤트 | 결과 기록 또는 상태 갱신 |
| `onButtonClick(id, data)` | `risu-btn`이 있는 채팅 요소 클릭 | 속성 값으로 분기 |
| `onFormSubmit(id, data, meta)` | `risu-form`이 있는 채팅 폼 제출 | `meta`에서 제출된 필드 디코딩 |

변환된 콘텐츠를 반환하려면 편집 리스너를 사용하세요. `onOutput`에서 문자열을 반환해도 응답이 대체되지 않습니다. 스크립트 엔진이 호출하는 콜백에서 반환값 `false`는 정지 플래그를 설정합니다. 그 플래그로 무엇을 멈출 수 있는지는 호출하는 파이프라인이 정합니다.

## 접근 권한

첫 인자 `id`는 이번 호출에 발급된 접근 키입니다. API 호출에 그대로 전달하세요. 실행마다 바뀌므로 저장용 채팅 ID로 쓰거나 나중의 버튼 클릭을 위해 보관하지 마세요. 버튼 핸들러에서는 그 핸들러가 받은 키를 사용하세요.

| 컨텍스트 | 동작 |
|---|---|
| 일반 이벤트 | `setChat`, `stopChat`, `alertNormal` 같은 보호된 동작 사용 가능 |
| `editDisplay` | 별도의 표시용 키를 사용. 보호된 채팅 변경은 사용할 수 없음. 변수 설정 함수는 이 키를 받으므로 표시 리스너에는 부수 효과를 두지 말 것 |
| 추가 접근 권한 | 모델 호출, 이미지 생성, 네트워크 요청, 유사도 검색, 활성 로어 로드에 필요. 권한이 없으면 값을 반환하지 않을 수 있음 |

런타임은 `onStart`에 `onInput`보다 높은 권한 등급을 주지 않습니다. 상호작용 콜백에서 엔진은 캐릭터에 적용되는 `lowLevelAccess` 설정과 모듈 권한을 읽습니다. JSON 항목의 플래그만으로는 충분하지 않습니다. 추가 접근 권한은 실제로 필요한 검토된 코드에만 부여하세요.

## 변수

| API | 결과 또는 효과 |
|---|---|
| `getChatVar(id, key)` | 텍스트 값. 캐릭터와 템플릿 기본값을 거쳐 문자열 `"null"`로 대체 |
| `setChatVar(id, key, value)` | 현재 채팅에 문자열 기록 |
| `setChatVarChanged(id, key, value)` | 내부 설정 함수가 변경을 보고하면 `true` 반환. 그 외에는 반환값이 없을 수 있음 |
| `getGlobalVar(id, key)` | 전역 변수 읽기 |
| `getState(id, key)` | `__` 뒤에 키를 붙인 채팅 변수에서 JSON 값 디코딩 |
| `setState(id, key, value)` | Lua 값을 그 접두사가 붙은 키에 JSON으로 인코딩 |
| `setStateChanged(id, key, value)` | 값을 인코딩하고 `setChatVarChanged`에 위임 |
| `cbs(text)` | CBS 텍스트 평가. 이 함수는 접근 키를 받지 않음 |

Lua는 `"null"`과 `""`를 참으로 취급합니다. 숫자 값은 먼저 변환한 뒤 기본값을 주세요. 이렇게 하면 0이라는 정상 값도 보존됩니다.

```lua
function onStart(id)
    local hp = tonumber(getChatVar(id, "hp")) or 100
    setChatVar(id, "hp", tostring(math.max(0, hp)))
end
```

### 구조화된 상태와 JSON

`json.encode`는 테이블을 텍스트로 바꿉니다. `json.decode`는 JSON 텍스트를 Lua 값으로 바꿉니다. 두 번 인코딩하지 않으려면 테이블 자체를 `setState`에 전달하세요. 중첩 값을 바꾼 뒤에는 다시 기록하세요.

```lua
function onButtonClick(id, data)
    if data ~= "collect" then return end
    local bag = getState(id, "bag")
    if type(bag) ~= "table" then bag = {} end
    bag.potions = (tonumber(bag.potions) or 0) + 1
    setState(id, "bag", bag)
    log(bag)
end
```

모델이나 사용자가 준 텍스트를 디코딩할 때는 `pcall`을 사용하세요. 디코딩된 타입을 확인한 뒤 인덱싱하세요.

```lua
local function readObject(text)
    local ok, value = pcall(json.decode, text)
    if ok and type(value) == "table" then return value end
    return {}
end
```

## 메시지

메시지 개수는 0일 수 있습니다. 채팅 API의 직접 인덱스는 0부터 시작합니다. 목록 래퍼가 반환하는 Lua 테이블은 일반적인 1부터 시작하는 시퀀스 인덱스를 사용합니다. 첫 인사말은 채팅 메시지 배열과 별개일 수 있습니다.

| 읽기 API | 결과 |
|---|---|
| `getChatLength(id)` | 저장된 메시지 수 |
| `getChat(id, index)` | `role`, `data`, `time`, 선택적 `chatId`가 있는 디코딩된 메시지. 잘못된 인덱스는 JSON null로 디코딩됨 |
| `getChatData(id, index)`, `getChatRole(id, index)` | 텍스트 또는 역할. 메시지가 없으면 빈 문자열 |
| `getRecentChats(id, count)` | 마지막 N개 메시지. 슬라이스 안에서는 오래된 것이 먼저 |
| `getFullChat(id)` | 디코딩된 메시지 목록 |
| `getUserLastMessage(id)` | 가장 최근 사용자 텍스트. 없으면 빈 문자열 |
| `getCharacterLastMessage(id)` | 가장 최근 캐릭터 텍스트. 없으면 선택한 인사말로 대체 |

`getChatMain`, `getRecentChatsMain`, `getFullChatMain` 브리지 함수는 직렬화된 JSON을 반환합니다. 테이블이 필요하면 위의 Lua 래퍼를 사용하세요.

```lua
function onOutput(id)
    local count = getChatLength(id)
    if count == 0 then return end
    for i, message in ipairs(getRecentChats(id, 3)) do
        print(i, message.role, message.data)
    end
    print("Last stored index", count - 1)
end
```

| 쓰기 API | 효과 |
|---|---|
| `setChat(id, index, text)` | 기존 메시지의 텍스트 교체 |
| `setChatRole(id, index, role)` | 역할 변경. 보통 `"user"` 또는 `"char"` |
| `addChat(id, role, text)` | 메시지 덧붙이기 |
| `insertChat(id, index, role, text)` | 지정한 위치 앞에 삽입 |
| `removeChat(id, index)` | 메시지를 제거하고 뒤의 위치를 당김 |
| `cutChat(id, start, finish)` | start 포함부터 finish 미포함까지의 구간만 유지 |
| `setFullChat(id, messages)` | `setFullChatMain`을 통해 메시지 목록 교체. 먼저 일회용 테스트 채팅에서 사용 |
| `reloadChat(id, index)` | 메시지 하나의 다시 그리기 요청 |
| `reloadDisplay(id)` | 더 넓은 범위의 인터페이스 새로 고침 요청 |

예제: 가장 최근 캐릭터 메시지만 수정합니다. 저장된 텍스트가 바뀝니다. 표시용 변환이라면 대신 `editDisplay`를 사용하세요.

```lua
function onOutput(id)
    local index = getChatLength(id) - 1
    if index < 0 or getChatRole(id, index) ~= "char" then return end
    local text = getChatData(id, index)
    local cleaned = text:gsub("%[draft%]", "")
    if cleaned ~= text then setChat(id, index, cleaned) end
end
```

## 캐릭터와 페르소나

| API | 용도 |
|---|---|
| `getName(id)`, `setName(id, name)` | 선택한 캐릭터 이름 읽기 또는 갱신 |
| `getDescription(id)` | 선택한 캐릭터 설명 읽기 |
| `getCharacterFirstMessage(id, index)` | 인덱스를 생략하거나 −1이면 기본 인사말. 인덱스 0은 첫 대체 인사말 |
| `setCharacterFirstMessage(id, text)` | 기본 인사말 변경 |
| `getPersonaName(id)`, `getPersonaDescription(id)` | 사용자 페르소나 읽기 |
| `getAuthorsNote(id)` | 작성자 노트 읽기 |
| `getBackgroundEmbedding(id)`, `setBackgroundEmbedding(id, text)` | 배경 임베딩 데이터 읽기 또는 갱신 |

캐릭터 수정은 BotMaker가 소스 파일에 다시 쓸 수 있습니다. 일시적인 장면 정보는 채팅 변수에 두세요. 현재 `setDescription(id, desc)` 구현은 `desc` 대신 `data`의 타입을 확인하므로 `Invalid data type`이 발생할 수 있습니다. 지속적인 변경은 참조된 설명 파일을 편집하세요.

## 로어

`getLoreBooks(id, search)`는 채팅 로컬 로어, 캐릭터 로어, 모듈 로어에서 `comment`가 정확히 일치하는 항목을 찾습니다. 목록을 반환하고 일치한 내용의 CBS를 평가합니다. 활성화 키워드는 검색하지 않습니다.

```lua
function onStart(id)
    for _, entry in ipairs(getLoreBooks(id, "Restricted stacks")) do
        print(entry.content)
    end
end
```

`upsertLocalLoreBook`은 현재 채팅에서 같은 comment를 가진 항목을 교체하고 새 항목을 덧붙입니다. 비어 있더라도 옵션 테이블을 제공하세요. 옵션은 camelCase를 쓰지만 저장되는 로어는 `insertorder`, `secondkey`, `useRegex`를 씁니다.

```lua
function onButtonClick(id, data)
    if data ~= "unlock" then return end
    upsertLocalLoreBook(id, "Restricted stacks", "The west door is unlocked.", {
        key = "library, stacks",
        secondKey = "west door, key",
        insertOrder = 120,
        regex = false,
        alwaysActive = false
    })
end
```

`key`와 `secondKey`는 쉼표로 구분한 문자열입니다. 보조 키가 비어 있지 않으면 선택 매칭이 켜집니다. 이 예제는 로컬 로어만 갱신합니다. 공유할 세계관 정보는 [lorebook.json과 그 소스 파일](lorebook-guide.md)을 편집하세요.

`loadLoreBooks(id)`는 활성 로어 선택을 실행하고 컨텍스트 예산에 맞춰 디코딩된 `data`와 `role` 레코드를 반환합니다. 추가 접근 권한이 필요하고 내부에서 이미 `loadLoreBooksMain`을 기다립니다. 비동기 콜백에서 호출하세요.

## 편집 리스너

리스너는 파일 범위에서 등록하세요. 매 턴 리스너를 다시 등록하면 변환이 반복될 수 있습니다. 콜백은 `(id, data, meta)`를 받습니다. 각 리스너는 반환값을 다음 리스너에 넘기므로 모든 분기가 기대한 형태의 값을 반환해야 합니다.

| 이벤트 | 입력과 반환 | 예시 |
|---|---|---|
| `editInput` | 문자열 | 명령 정규화 |
| `editOutput` | 문자열 | 모델 출력의 인공물 제거 |
| `editDisplay` | 문자열 | HTML 배지 렌더링 |
| `editRequest` | 메시지 배열 | 나가는 프롬프트 조정 |

이름은 대소문자를 구분합니다. 정규식 규칙은 `editdisplay` 같은 소문자 모드를 사용합니다. Lua 표시 리스너는 문자열을 반환해야 합니다. 다른 타입을 반환하면 엔진이 오류를 기록하고 이전 텍스트를 유지합니다. 표시 콜백은 `meta.index`로 메시지 인덱스를 받을 수 있습니다. 다른 호출자는 이 값을 생략할 수 있습니다.

```lua
listenEdit("editInput", function(id, text, meta)
    local normalized = text:gsub("^/look%s*$", "Look around the room.")
    return normalized
end)

listenEdit("editOutput", function(id, text, meta)
    local cleaned = text:gsub("^Assistant:%s*", "")
    return cleaned
end)

listenEdit("editDisplay", function(id, text, meta)
    local hp = tonumber(getChatVar(id, "hp")) or 0
    local rendered = text:gsub("%[hp%]", "<strong>HP " .. hp .. "</strong>")
    return rendered
end)

listenEdit("editRequest", function(id, messages, meta)
    for _, msg in ipairs(messages) do
        if msg.role == "system" and type(msg.content) == "string" then
            msg.content = msg.content .. "\nDescribe only what is visible."
            break
        end
    end
    return messages
end)
```

요청 예제는 검사하지 않는 메타데이터를 포함해 원래 메시지 테이블을 보존합니다. 수정하지 않은 요청은 `messages`를 그대로 반환하세요. 대신 문자열을 반환하면 이후 요청 처리가 깨질 수 있습니다.

## 버튼과 폼

### 전달 경로 선택

| 마크업 | 대상 |
|---|---|
| `{{button::Open::openDoor}}` | CBS가 `risu-trigger="openDoor"`가 있는 버튼을 생성 |
| `<button risu-trigger="openDoor">Open</button>` | `openDoor`라는 이름의 수동 트리거 |
| `<button risu-btn="openDoor">Open</button>` | Lua `onButtonClick(id, "openDoor")` |
| `<form risu-form="route">` | Lua `onFormSubmit(id, "route", meta)` |

요소마다 클릭 속성은 하나만 쓰세요. 둘 다 있으면 비어 있지 않은 `risu-trigger`가 우선합니다. 수동 트리거와 Lua 버튼은 전달 경로가 다릅니다. 채팅 컴포넌트는 가장 가까운 클릭 가능한 상위 요소를 찾으므로 버튼 안의 span이 클릭을 받을 수도 있습니다.

### 메시지에 선택지 추가

이 HTML을 인사말이나 `editdisplay` 치환문에 넣으세요. 버튼에는 안정적인 키를 주어 번역된 라벨을 독립적으로 바꿀 수 있게 하세요.

```html
<div class="routes">
  <button type="button" risu-btn="west">Visit the stacks</button>
  <button type="button" risu-btn="east">Visit the atrium</button>
</div>
```

```lua
function onButtonClick(id, data)
    local routes = {west = "Stacks", east = "Atrium"}
    if not routes[data] then return end
    setChatVar(id, "location", routes[data])
    alertNormal(id, "Location: " .. routes[data])
end
```

같은 컨트롤을 동적으로 렌더링하려면 표시 리스너에서 표시를 교체하세요. 단순 문자열 검색을 쓰면 구두점을 Lua 패턴으로 해석하지 않습니다.

```lua
listenEdit("editDisplay", function(id, text)
    if not text:find("[door]", 1, true) then return text end
    local result = text:gsub("%[door%]", '<button risu-btn="west">West</button>')
    return result
end)
```

### 폼 제출

```html
<form risu-form="route">
  <select name="direction">
    <option value="west">West</option>
    <option value="east">East</option>
  </select>
  <button type="submit">Travel</button>
</form>
```

```lua
function onFormSubmit(id, event, meta)
    if event ~= "route" then return end
    local fields = json.decode(meta).data
    local direction = fields.direction
    if direction == "west" or direction == "east" then
        setChatVar(id, "direction", direction)
    end
end
```

두 번째 인자는 폼 키입니다. 세 번째 인자는 `data`를 담은 JSON 문자열입니다. 컨트롤에 `name`이 있어야 제출 데이터에 나타납니다. 이름이 반복되면 배열이 됩니다. 상태를 쓰기 전에 제출된 값을 확인하세요.

## 비동기 호출

콜백은 중단(yield)될 수 있어야 합니다. 전역 이벤트를 `async(function(...) ... end)`로 감싼 다음, 원시 promise와 이미 promise를 기다리는 래퍼를 구분하세요.

### 로그와 대화 상자

`print(...)`는 문자열과 숫자에 유용합니다. `log(value)`는 값을 JSON으로 인코딩해 콘솔에 남깁니다. 전체 채팅이나 비공개 설정을 기록하지 마세요. `alertNormal(id, text)`와 `alertError(id, text)`는 메시지를 표시합니다.

```lua
onButtonClick = async(function(id, data)
    if data ~= "rename" then return end
    local name = alertInput(id, "Choose a nickname", "Guest"):await()
    if type(name) ~= "string" or name == "" then return end
    if alertConfirm(id, "Use " .. name .. "?"):await() then
        setChatVar(id, "nickname", name)
    end
end)
```

- `alertSelect(id, choices)`는 라벨 시퀀스를 받습니다. Lua 테이블을 인덱싱하기 전에 반환된 선택과 취소 동작을 확인하세요.
- `sleep(id, milliseconds):await()`는 비동기 함수에서 대기합니다. 표시 리스너에서는 지연을 피하세요.
- `getTokens(id, text):await()`는 토큰 수를, `hash(id, text):await()`는 콘텐츠 해시를 반환합니다.
- `getChatVar`, `setChatVar`, `getState`, `setState`와 일반 메시지 접근 함수는 동기입니다.

### 모델 호출

추가 모델 요청에는 의도적인 동작을 사용하세요. 표시 리스너 안의 요청은 UI가 다시 그려질 때마다 반복 실행될 수 있습니다. 이 호출에는 추가 접근 권한과 사용 가능한 제공자가 필요합니다.

```lua
onButtonClick = async(function(id, data)
    if data ~= "hint" then return end
    local answer = simpleLLM(id, "Give one hint about a locked library."):await()
    if answer and answer.success then
        alertNormal(id, answer.result)
    else
        alertError(id, "Could not generate a hint.")
    end
end)
```

`LLM(id, messages, useMultimodal, options)`는 role/content 레코드를 받습니다. 래퍼가 입력을 JSON으로 변환하고, `LLMMain`을 기다린 뒤 응답을 디코딩합니다. `success`와 `result`를 바로 읽으세요. 응답은 메시지 배열이 아닙니다.

```lua
onButtonClick = async(function(id, data)
    if data ~= "summary" then return end
    local messages = {
        {role = "system", content = "Summarize in one sentence."},
        {role = "user", content = getCharacterLastMessage(id)}
    }
    local reply = LLM(id, messages, false)
    if reply and reply.success and type(reply.result) == "string" then
        setChatVar(id, "summary", reply.result)
    else
        alertError(id, "No summary was saved.")
    end
end)
```

### 어떤 함수에 명시적 await가 필요한가

| 직접 호출 | 처리 |
|---|---|
| `simpleLLM(id, prompt)` | 반환된 promise를 한 번 기다림 |
| `LLM(...)`, `axLLM(...)` | 이미 각자의 브리지 결과를 기다리고 디코딩함 |
| `loadLoreBooks(id)` | 이미 활성 항목을 기다리고 디코딩함 |
| `getCharacterImage(id)`, `getPersonaImage(id)` | 이미 이미지 브리지를 기다림. 빈 결과 처리 필요 |
| `alertInput`, `alertSelect`, `alertConfirm`, `sleep` | 다음 작업이 완료에 의존하면 기다림 |
| `getTokens`, `hash` | 계산된 값을 얻으려면 기다림 |
| `similarity(id, source, strings)` | 추가 접근 권한이 필요한 비동기 유사도 검색 |
| `request(id, url)` | 추가 접근 권한이 필요한 비동기 요청. 브리지는 속도 제한 오류를 포함한 직렬화된 상태와 데이터를 반환할 수 있음 |
| `generateImage(id, prompt, negative, options)` | 추가 접근 권한이 필요한 비동기 이미지 생성. 오류 문자열을 확인 |

기반 함수인 `LLMMain`, `axLLMMain`, `loadLoreBooksMain`, `getCharacterImageMain`, `getPersonaImageMain`은 비동기입니다. 원시 인터페이스가 필요하지 않다면 래퍼를 사용하세요. `Main`이라는 이름만으로 비동기를 판단할 수는 없습니다. `getChatMain`은 동기입니다.

## 모듈

스크립트를 여러 파일로 나누려면 `.metadata/settings.yaml`에서 다음 옵션을 설정하세요.

```yaml
triggerversion: "lua"
useluabundle: true
excludeModules:
  - json
```

기본 제외 항목은 엔진이 제공하는 `json`입니다. 사용자 정의 목록은 그 기본값을 대체합니다. 런타임이 제공하는 모듈은 목록에 남겨 두세요. 파일을 제외한다고 런타임에 설치되지는 않습니다.

```text
scripts/triggerscript/
├── main.lua
├── rules/
│   └── health.lua
└── ui.lua
```

**rules/health.lua**

```lua
local M = {}

function M.heal(current, amount, limit)
    return math.min(limit, current + amount)
end

return M
```

**ui.lua**

```lua
local M = {}

function M.healthText(hp)
    return "HP: " .. tostring(hp)
end

return M
```

**main.lua**

```lua
local health = require("rules.health")
local ui = require("ui")

function onButtonClick(id, data)
    if data ~= "heal" then return end
    local old = tonumber(getChatVar(id, "hp")) or 0
    local hp = health.heal(old, 10, 100)
    setChatVar(id, "hp", tostring(hp))
    alertNormal(id, ui.healthText(hp))
end
```

### 해석과 생성 파일

1. `require("rules.health")`나 `require 'ui'`처럼 리터럴 모듈 이름을 사용하세요. 수집기는 리터럴 import를 스캔하므로 계산된 문자열은 놓칠 수 있습니다.
2. 점이 있는 이름은 먼저 메인 스크립트 디렉터리에서 찾습니다. 점이 없는 이름은 import하는 파일 기준으로 먼저 찾고, 그다음 루트에서 찾습니다. 모듈 이름 중복을 피하세요.
3. 검증기가 의존성을 모아 `.metadata/build/main.lua`를 만듭니다. 교체 내용을 쓰기 전에 기존 콘텐츠 해시와 비교합니다.
4. 새 번들을 쓸 때 BotMaker는 원본 소스 경로를 `settings.yaml`의 `__path`에 기록하고 첫 Lua 효과가 생성된 번들을 가리키게 할 수 있습니다.
5. 원본 파일을 편집하세요. 참조가 이미 번들을 가리킨다면 생성된 파일을 조사하기 전에 `__path`와 원본 소스를 확인하세요. 프로젝트를 옮길 때는 소스 모듈과 메타데이터를 함께 보관하세요.

## 레시피

### 하한이 있는 HP

사용자 명령이 입력마다 한 번 상태를 바꿉니다. 원한다면 캐릭터 기본값에 `hp=100`을 설정하세요. 현재 값은 `{{getvar::hp}}`로 표시합니다.

```lua
function onInput(id)
    local text = getUserLastMessage(id)
    local amount = tonumber(text:match("^/damage (%d+)$"))
    if not amount then return end
    local hp = tonumber(getChatVar(id, "hp")) or 100
    setChatVar(id, "hp", tostring(math.max(0, hp - amount)))
end
```

`/damage 15`를 보낸 뒤 `/damage 200`을 시험하세요. 100에서 시작하면 기대값은 85와 0입니다. 이후 턴에서 0이 100으로 되돌아가면 안 됩니다.

### 감정 추적

```lua
function onOutput(id)
    local text = getCharacterLastMessage(id)
    local mood = text:match("%[mood:([%w_]+)%]")
    local allowed = {happy = true, neutral = true, sad = true}
    if mood and allowed[mood] then
        setChatVar(id, "mood", mood)
    end
end
```

에셋보다 먼저 CBS를 평가하는 표시 컨텍스트에서 `{{emotion::{{getvar::mood}}}}`를 사용하세요. 기본 감정을 설정하고 `emotionImages`에 같은 이름을 등록하세요. 변수를 저장하는 것만으로는 초상화가 바뀌지 않습니다.

### 리터럴 구두점 일치

```lua
function onOutput(id)
    local text = getCharacterLastMessage(id)
    if text:find("100%", 1, true) then
        setChatVar(id, "complete", "yes")
    end
end
```

Lua 패턴 모드에서 리터럴 퍼센트 기호는 `%%`입니다. 짝이 없는 `%`는 잘못된 패턴 오류를 일으킵니다. 리터럴 검색에는 예제처럼 `find`의 네 번째 인자를 사용하세요. `customscript.json`의 JavaScript 정규식은 규칙이 다릅니다.

## 문제 해결

| 증상 | 확인할 것 |
|---|---|
| 아무것도 실행되지 않음 | 활성 프로젝트, `triggerversion`, 첫 효과 타입, 해석된 `code` 경로 확인. 콘솔에서 Lua 오류 찾기 |
| 버튼이 다른 동작을 호출 | 렌더링된 속성 확인. Lua 콜백에는 `risu-btn`, 이름 있는 수동 트리거에는 `risu-trigger` 사용 |
| 다시 그릴 때마다 값이 바뀜 | 상태 변경을 `editDisplay`에서 입력, 출력, 버튼 핸들러로 옮기기 |
| 채팅 수정이 조용히 실패 | 현재 접근 키 전달. 표시 콜백은 일반 보호 채팅 쓰기를 할 수 없음 |
| `stopChat(id)` 후에도 전송이 계속됨 | 실행 모드와 시점 확인. 정지 플래그를 설정할 뿐 완료된 요청을 되돌리지 못함 |
| 없는 `await`를 호출한다는 오류 | Lua 래퍼가 이미 디코딩된 결과를 반환했는지 확인 |
| 모듈이 오래된 것처럼 보임 | 리터럴 import, 제외 모듈, `__path`의 소스 경로, 번들 출력 확인 |
| 외부 수정이 사라짐 | 같은 파일을 편집하기 전에 로컬 편집 저장이 끝나기를 기다리기. 다시 읽으면 캐릭터 객체가 교체될 수 있음. 숨김 메타데이터를 포함해 폴더 백업 |

### 구현 참조

저장소에서 접근 검사와 Lua 브리지는 `src/ts/process/scriptings.ts`, 이벤트 처리는 `src/ts/process/triggers.ts`, 상호작용은 `src/lib/ChatScreens/Chat.svelte`, 정규화와 번들링은 `src/ts/BotMaker/SaveFolderValidator.ts`를 참고하세요. `public/lua/risuai-types.lua`는 편집기 주석을 제공합니다. 주석이 구현보다 늦으면 런타임 구현이 우선합니다.
