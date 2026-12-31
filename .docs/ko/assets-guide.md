# 캐릭터 에셋

[등록](#등록) · [감정](#감정) · [미디어](#미디어) · [동적 선택](#동적-선택) · [카드 내보내기](#카드-내보내기) · [문제 해결](#문제-해결)

에셋에는 파일 경로가 있고, 표정과 추가 미디어에는 렌더러가 사용하는 이름이 있습니다. 파일을 프로젝트에 복사하는 것과 이름을 등록하는 것은 별개의 단계입니다.

## 등록

미디어는 캐릭터 폴더 아래에 보관하세요. 현재 폴더 어댑터는 다음 세 접두사를 인식합니다.

```text
assets/
├── icon/
│   └── portrait.png
├── emotions/
│   ├── neutral.png
│   ├── happy.png
│   └── sad.png
└── other/
    ├── scenes/
    │   ├── atrium.webp
    │   └── stacks.webp
    ├── key.png
    ├── entrance.mp4
    ├── bell.mp3
    ├── theme.mp3
    └── title.woff2
```

### character.json 필드 예제

사용하는 필드를 기존 캐릭터에 병합하세요. 아래 이름과 파일은 예시입니다. 참조하는 파일을 모두 준비하거나 해당 행을 빼세요.

```json
{
  "image": "assets/icon/portrait.png",
  "viewScreen": "emotion",
  "emotionImages": [
    ["neutral", "assets/emotions/neutral.png"],
    ["happy", "assets/emotions/happy.png"],
    ["sad", "assets/emotions/sad.png"]
  ],
  "additionalAssets": [
    ["atrium", "assets/other/scenes/atrium.webp", "webp"],
    ["stacks", "assets/other/scenes/stacks.webp", "webp"],
    ["brass_key", "assets/other/key.png", "png"],
    ["entrance", "assets/other/entrance.mp4", "mp4"],
    ["bell", "assets/other/bell.mp3", "mp3"],
    ["theme", "assets/other/theme.mp3", "mp3"],
    ["title_font", "assets/other/title.woff2", "woff2"]
  ]
}
```

| 필드 | 형식 | 용도 |
|---|---|---|
| `image` | 경로 문자열 | 캐릭터 아바타 |
| `emotionImages` | `[이름, 경로]` 쌍의 목록 | 표정과 인라인 감정 이미지 |
| `additionalAssets` | `[이름, 경로, 확장자]` 세 값 묶음의 목록 | 기타 이미지, 영상, 오디오, 글꼴 |
| `ccAssets` | 카드 에셋 레코드 | 가져오거나 내보낸 카드 메타데이터 |

경로는 캐릭터 루트를 기준으로 `/`를 사용해 작성하세요. 미디어 경로는 문자열입니다. Markdown 파일을 불러올 때 쓰는 `{"$ref": "..."}` 표기법을 쓰면 파서가 대상을 콘텐츠로 읽으려고 하므로 사용하지 마세요. 확장자는 점 없이 쓰고 실제 파일 형식과 일치시키세요.

### 이름과 경로

- 이름은 짧고 안정적으로 유지하세요. `brass_key`처럼 의미 있는 이름은 튜플의 경로만 고치면 파일 이름을 바꿔도 그대로 쓸 수 있습니다.
- 폴더와 파일의 실제 대소문자를 맞추세요. CBS 조회가 대소문자를 구분하지 않는다고 해서 파일 시스템 경로가 보정되지는 않습니다.
- 서로 관련 없는 미디어에 같은 이름을 재사용하지 마세요. 모듈과 캐릭터의 이름이 같은 조회 테이블에 들어갈 수 있습니다.
- 아직 준비하지 않은 이미지를 계획할 때는 캐릭터 README에 예상 파일과 용도를 적으세요. 어떤 파일이 자리표시자인지 표시하세요.

## 감정

감정 화면을 쓰려면 `viewScreen`을 `emotion`으로 설정하세요. 그 밖의 개별 캐릭터 모드는 `none`과 `imggen`입니다. 렌더링된 메시지에 표정을 직접 넣으려면 감정 이름을 사용하세요.

```text
{{emotion::happy}}
```

`[mood:happy]` 같은 텍스트 단서는 그 자체로는 아무 효과가 없습니다. 출력 규칙으로 해석하려면 `scripts/customscript.json`의 `data`에 다음 항목을 추가하세요.

```json
{
  "comment": "응답에 happy 표시가 있으면 웃음",
  "type": "editoutput",
  "in": "\\[mood:happy\\]",
  "out": "@@emo happy",
  "ableFlag": true,
  "flag": "g"
}
```

`@@emo` 동작은 감정 라벨을 정확히 확인합니다. 표정을 바꾸고 단서는 제거하지 않습니다. 별도의 `editdisplay` 규칙으로 단서를 숨길 수 있습니다. 예를 들어 같은 패턴에 빈 치환문을 쓰세요. [정규식 명령](customscript-guide.md#명령)을 참고하세요.

인라인 감정 조회는 라벨을 소문자로 바꿉니다. 감정 키가 중복되면 앞선 조회 항목을 덮어씁니다. 안정적인 결과를 얻으려면 표정마다 고유한 이름을 쓰세요.

## 미디어

### 이미지와 경로

| CBS | 출력 |
|---|---|
| `{{image::brass_key}}` | 렌더러의 인레이 래퍼 안에 들어간 이미지 |
| `{{img::brass_key}}` | 그 래퍼가 없는 이미지 요소 |
| `{{asset::brass_key}}` | 인식된 비디오 확장자면 비디오, 아니면 이미지 |
| `{{raw::brass_key}}`, `{{path::brass_key}}` | 속성이나 CSS 값에 넣을 해석된 URL |
| `{{source::char}}`, `{{source::user}}` | 현재 캐릭터 또는 사용자 프로필 URL |

메시지 본문에는 완전한 이미지 토큰을, `src` 안에는 URL 토큰을 사용하세요.

```html
<figure class="library-item">
  <img src="{{path::brass_key}}" alt="A key with a worn brass handle">
  <figcaption>The key to the west door</figcaption>
</figure>
```

### 배경과 글꼴

`{{bg::atrium}}`은 배경 렌더링 모드에서 화면을 채우는 배경을 만듭니다. 일반 메시지 마크업에서는 이름 붙인 컨테이너에 CSS 배경을 사용하세요.

```html
<style>
@font-face {
  font-family: "LibraryTitle";
  src: url("{{path::title_font}}");
}
.library-scene {
  background-image: url("{{raw::atrium}}");
  background-position: center;
  background-size: cover;
  padding: 1em;
}
.library-scene .caption {
  font-family: "LibraryTitle", sans-serif;
  background: rgba(0,0,0,.75);
  color: white;
}
</style>
<div class="library-scene"><span class="caption">Atrium</span></div>
```

재사용할 스타일은 `content/backgroundHTML.md`에 두세요. 선택자 범위에 대해서는 [HTML과 CSS](html-guide.md)를 참고하세요.

### 비디오와 오디오

| CBS | 동작 |
|---|---|
| `{{video::entrance}}` | 컨트롤과 자동 재생을 요청하는 반복 비디오 |
| `{{video-img::entrance}}` | 눈에 보이는 컨트롤이 없는 음소거 반복 비디오 |
| `{{asset::entrance}}` | 등록된 확장자가 인식되면 음소거 비디오 |
| `{{audio::bell}}` | 컨트롤, 자동 재생, 반복이 있는 오디오 요소 |
| `{{bgm::theme}}` | RisuAI용 배경 음악 컨트롤 |

현재 렌더러는 자동 비디오 선택에 `mp4`, `webm`, `avi`, `m4p`, `m4v`를 인식합니다. 생성되는 비디오 소스에는 `video/mp4`, 오디오에는 `audio/mpeg`를 지정합니다. 실제 코덱과 브라우저에서 시험하세요. MP4와 MP3가 무난한 출발점입니다. 브라우저는 특히 소리가 있는 자동 재생을 차단할 수 있습니다. MP3에는 전용 오디오 구문을 사용하세요.

## 동적 선택

### 채팅 변수 사용

`location`에 기본값을 주고 [Lua 버튼](triggerscript-guide.md#버튼과-폼)에서 갱신하세요. 에셋을 렌더링하기 전에 CBS를 확장하는 컨텍스트에서 등록한 장면 중 하나를 고르면 됩니다.

```text
{{#when::location::vis::Stacks}}
{{image::stacks}}
{{:else}}
{{image::atrium}}
{{/when}}
```

에셋이 로드되는지 먼저 리터럴 토큰으로 확인하세요. 그다음에 조건을 추가합니다. 설정되지 않은 변수는 문자열 `null`로 해석되어 위 예제의 대체 경로를 선택할 수 있습니다.

### 매칭과 변형

파서는 추가 에셋 라벨을 소문자로 인덱싱합니다. 정확히 일치하는 항목이 없으면 `legacyMediaFindings`와 `assetMaxDifference` 설정에 따라 근사 매칭이 일어날 수 있습니다. 그래서 비슷한 라벨이 예기치 않은 이미지를 보여 줄 수 있습니다. 정확한 이름을 사용하세요.

의도적인 변형을 만들려면 여러 파일에 같은 라벨과 확장자를 지정하세요.

```json
{
  "additionalAssets": [
    ["window", "assets/other/window_day.webp", "webp"],
    ["window", "assets/other/window_night.webp", "webp"]
  ]
}
```

렌더러는 해당 이름의 첫 확장자 아래에 경로를 묶고 메시지마다 시드 기반 선택을 사용합니다. 다시 그린다고 결과가 바뀌지는 않습니다. 장면이 특정 시간대를 따라야 한다면 라벨을 따로 등록하고 명시적으로 선택하세요.

### 등록된 이름 확인

- `{{emotionlist}}`는 표정 라벨을 나열합니다.
- `{{assetlist}}`는 추가 에셋 라벨을 나열합니다.
- `{{moduleassetlist::namespace}}`는 모듈 네임스페이스를 조회합니다.

이 조회는 파일 내용이 아니라 이름을 보여 줍니다. 소스가 없으면 빈 텍스트가 나올 수 있습니다. 이름이 나열되었다는 것은 등록이 되었다는 뜻일 뿐, 파일이 존재하거나 올바르게 디코딩된다는 뜻은 아닙니다.

## 카드 내보내기

V3 내보내기는 기존 `ccAssets` 메타데이터에서 시작해 추가 미디어에 `x-risu-asset` 레코드, 표정에 `emotion` 레코드를 더하고, 기본 아이콘은 따로 처리합니다. 가져온 메타데이터는 보존하세요. 대표적인 레코드는 다음과 같습니다.

```json
{
  "type": "icon",
  "uri": "ccdefault:",
  "name": "main",
  "ext": "png"
}
```

이식 가능한 카드를 만들려면 원본 프로젝트를 열어 내보낸 뒤 별도의 테스트 캐릭터로 가져오세요. 아바타, 표정 하나 이상, 추가 이미지, 미디어 클립을 확인하세요. 내보낸 카드에는 전체 소스 트리나 테스트 대화가 보존되지 않습니다. 숨김 파일을 포함한 프로젝트 사본을 따로 보관하세요.

## 문제 해결

| 증상 | 먼저 확인할 것 |
|---|---|
| 출력이 비어 있음 | 레지스트리의 이름과 대조한 뒤, 선택한 폴더 아래 실제 파일을 확인 |
| 이미지가 자리표시자로 바뀜 | 앱의 이미지 숨김 옵션(CSS 배경 이미지 포함) 확인 |
| 엉뚱한 이미지가 나옴 | 근사 매칭, 모듈 충돌, 중복 이름 확인 |
| 갱신한 이미지가 그대로 보임 | 렌더러와 브라우저가 URL을 캐시함. 파일 이름을 다르게 하고 등록 경로를 갱신해 볼 것 |
| 행을 지워도 파일이 남음 | 등록을 해제해도 파일은 디스크에 남을 수 있음. 삭제 전에 다른 참조 확인 |
| 업로드가 파일을 덮어씀 | 같은 대상 경로로 두 번 올리면 서로 덮어쓸 수 있음. 파일 이름을 다르게 사용 |

저장소 참조: `src/ts/parser/parser.svelte.ts`가 렌더링을 처리하고, `src/ts/globalApi.svelte.ts`가 폴더 에셋을 라우팅하며, `src/ts/BotMaker/SaveFolderFileManager.ts`가 파일을 쓰고, `src/ts/characterCards.ts`가 카드 변환을 처리합니다.
