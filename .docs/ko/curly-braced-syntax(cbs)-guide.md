# RisuAI CBS (Curly Braced Syntax, 중괄호 구문)

이 문서는 @Serblue의 원작을 기반으로 작성되었습니다.

[데이터](#1-데이터-구문) · [시간](#2-시간-구문) · [미디어](#3-에셋-및-미디어-구문) · [수학](#4-수학-구문) · [문자열](#5-문자열-구문) · [표시](#7-ui-및-표시-구문) · [변수](#12-변수-구문) · [배열](#13-배열-구문) · [블록](#15-블록-구문) · [레시피](#레시피)

## 템플릿 읽기

CBS는 캐릭터 설명, 인사말, 로어 항목, 여러 스크립트 치환문의 값을 대체합니다. 각 호출은 이중 중괄호를 사용합니다. 인자는 `::`로 구분합니다. 아래 참조에서 A, B, C는 자리표시자입니다.

```text
{{char}} hands {{user}} the key.
Room: {{getvar::location}}
Remaining charges: {{calc::{{getvar::charges}}-1}}
```

산술에 쓰기 전에 `charges`를 초기화하세요. 계산은 값을 표시할 뿐 다시 기록하지 않습니다. 텍스트 렌더링, 프롬프트 구성, 트리거 실행은 각각 다른 기능을 갖습니다.

| 목표 | 시작할 함수 |
|---|---|
| 저장된 값 읽기 | `{{getvar::hp}}` |
| 두 문자열 비교 | `{{equal::West::west}}`는 `0`을 반환 |
| 이미지 표시 | 미디어를 인식하는 뷰에서 `{{image::atrium}}` |
| 턴 사이에 데이터 유지 | [트리거](triggerscript-guide.md#변수)에서 채팅 변수 설정 |
| 이전 응답 당시의 값 보존 | 저장된 응답에 값을 캡처하고 [정규식 그룹](customscript-guide.md#패턴) 사용 |
| 표현식을 텍스트로 출력 | `{{#escape}}{{user}}{{/escape}}` |

문서에 나온 소문자 함수 이름을 사용하세요. 함수 이름의 대소문자 처리는 인자의 대소문자 구분과 무관합니다. 특히 `equal`은 문자열을 정확히 비교합니다.

## 1. 데이터 구문

### 기본 정보
- `{{char}}` / `{{bot}}` - 현재 캐릭터의 이름 또는 닉네임 반환
- `{{user}}` - 현재 사용자의 이름 반환
- `{{description}}` / `{{chardesc}}` - 캐릭터의 설명 필드 반환
- `{{personality}}` / `{{charpersona}}` - 캐릭터의 성격 필드 반환
- `{{scenario}}` - 캐릭터 상호작용 시나리오/설정 반환
- `{{exampledialogue}}` / `{{example_dialogue}}` / `{{examplemessage}}` - 캐릭터의 예시 대화/메시지 반환
- `{{persona}}` / `{{userpersona}}` - 사용자 페르소나 설명 반환
- `{{lorebook}}` / `{{worldinfo}}` - 활성화와 토큰 필터링 전에 직렬화된 캐릭터, 채팅, 모듈 로어 항목을 나열

### 채팅 관련
- `{{trigger_id}}` / `{{triggerid}}` - 수동 트리거를 발생시킨 요소의 ID 값 반환
- `{{previouscharchat}}` / `{{lastcharmessage}}` - 캐릭터가 보낸 마지막 메시지 반환
- `{{previoususerchat}}` / `{{lastusermessage}}` - 사용자가 보낸 마지막 메시지 반환
- `{{history}}` / `{{messages}}` - 채팅 기록을 JSON 배열로 반환
- `{{chatindex}}` / `{{chat_index}}` - 현재 메시지 인덱스를 문자열로 반환
- `{{lastmessage}}` - 현재 채팅의 마지막 메시지 내용 반환
- `{{lastmessageid}}` / `{{lastmessageindex}}` - 마지막 메시지의 인덱스 반환
- `{{previouschatlog}}` / `{{previous_chat_log}}` - 지정한 인덱스의 메시지 내용 반환
- `{{firstmsgindex}}` / `{{first_msg_index}}` - 기본 인사말은 `-1`, 첫 대체 인사말은 `0`, 이후 대체 인사말은 하나씩 증가한 값 반환
- `{{userhistory}}` / `{{user_history}}` - 현재 채팅의 모든 사용자 메시지를 JSON 배열로 반환
- `{{charhistory}}` / `{{char_history}}` - 현재 채팅의 모든 캐릭터 메시지를 JSON 배열로 반환

### 시스템 정보
- `{{model}}` - 현재 선택된 AI 모델의 ID 반환 (예: "gpt-4", "claude-3")
- `{{axmodel}}` - 현재 선택된 보조 모델 ID 반환
- `{{role}}` - 현재 메시지의 역할 반환 ("user", "char", "system")
- `{{maxcontext}}` - 최대 컨텍스트 길이 설정을 문자열로 반환
- `{{screenwidth}}` / `{{screen_width}}` - 현재 화면/뷰포트 너비를 픽셀 문자열로 반환
- `{{screenheight}}` / `{{screen_height}}` - 현재 화면/뷰포트 높이를 픽셀 문자열로 반환

### 시스템 프롬프트
- `{{authornote}}` - 작성자 노트를 읽고, 없으면 템플릿 기본값을 사용합니다.
- `{{mainprompt}}` / `{{main_prompt}}` / `{{systemprompt}}` - AI 모델에 제공되는 메인 시스템 프롬프트 반환
- `{{jb}}` / `{{jailbreak}}` - 탈옥 프롬프트 텍스트 반환
- `{{globalnote}}` / `{{ujb}}` - 전역 노트(시스템 노트) 텍스트 반환

## 2. 시간 구문

### 기본 시간
- `{{time}}` - 현재 로컬 시간을 HH:MM:SS 형식으로 반환
- `{{date}}` - 현재 날짜를 YYYY-M-D 형식으로 반환
- `{{isotime}}` - 현재 UTC 시간을 HH:MM:SS 형식으로 반환
- `{{isodate}}` - 현재 UTC 날짜를 YYYY-M-D 형식으로 반환
- `{{unixtime}}` - 현재 Unix 타임스탬프를 초 단위 문자열로 반환

### 메시지 시간
- `{{messagetime}}` / `{{message_time}}` - 현재 메시지가 전송된 시간을 로컬 시간 형식으로 반환
- `{{messagedate}}` / `{{message_date}}` - 현재 메시지가 전송된 날짜를 로컬 날짜 형식으로 반환
- `{{messageidleduration}}` / `{{message_idle_duration}}` - 현재 메시지와 이전 사용자 메시지 사이의 시간 간격(HH:MM:SS)
- `{{idleduration}}` / `{{idle_duration}}` - 사용자의 마지막 메시지 이후 경과 시간(HH:MM:SS)
- `{{messageunixtimearray}}` / `{{message_unixtime_array}}` - 모든 메시지 타임스탬프를 JSON 배열로 반환

## 3. 에셋 및 미디어 구문

### 에셋 표시
- `{{asset::A}}` - 인식된 비디오를 음소거 반복으로 표시하고, 아니면 이미지로 표시
- `{{emotion::A}}` - 감정 이미지 A를 이미지 요소로 표시
- `{{audio::A}}` - 오디오 에셋 A를 오디오 요소로 표시
- `{{bg::A}}` - 배경 이미지 A를 배경 이미지 요소로 표시
- `{{bgm::A}}` - 배경 음악 컨트롤 요소 삽입
- `{{video::A}}` - 비디오 에셋 A를 비디오 요소로 표시
- `{{video-img::A}}` - 비디오 에셋 A를 이미지처럼 표시
- `{{image::A}}` - 이미지 에셋 A를 이미지 요소로 표시
- `{{img::A}}` - A를 스타일 없는 이미지 요소로 표시
- `{{path::A}}` / `{{raw::A}}` - 추가 에셋 A의 경로 데이터 반환

### 인레이 에셋
- `{{inlay::A}}` - 스타일 없는 인레이 에셋 A 표시 (모델 요청에 삽입되지 않음)
- `{{inlayed::A}}` - 스타일이 적용된 인레이 에셋 A 표시 (모델 요청에 삽입되지 않음)
- `{{inlayeddata::A}}` - 스타일이 적용된 인레이 에셋 A 표시 (모델 요청에 삽입됨)

### 에셋 목록
- `{{assetlist}}` - 현재 캐릭터의 추가 에셋 이름을 JSON 배열로 반환
- `{{emotionlist}}` - 현재 캐릭터의 감정 이미지 이름을 JSON 배열로 반환
- `{{chardisplayasset}}` - 캐릭터 표시 에셋 이름을 JSON 배열로 반환
- `{{source::A}}` - 사용자 또는 캐릭터의 프로필 소스 URL 반환 (A는 "user" 또는 "char")

## 4. 수학 구문

### 기본 계산
- `{{calc::A}}` / `{{? A}}` - 수학 표현식 A를 평가하고 결과를 문자열로 반환

### 비교 함수
- `{{equal::A::B}}` - A가 B와 같으면 "1", 아니면 "0" (문자열 비교)
- `{{notequal::A::B}}` / `{{not_equal::A::B}}` - A가 B와 다르면 "1", 아니면 "0" (문자열 비교)
- `{{greater::A::B}}` - A > B면 "1", 아니면 "0" (숫자 비교)
- `{{less::A::B}}` - A < B면 "1", 아니면 "0" (숫자 비교)
- `{{greaterequal::A::B}}` / `{{greater_equal::A::B}}` - A >= B면 "1", 아니면 "0" (숫자 비교)
- `{{lessequal::A::B}}` / `{{less_equal::A::B}}` - A <= B면 "1", 아니면 "0" (숫자 비교)

### 논리 함수
- `{{and::A::B}}` - A와 B가 모두 "1"일 때만 "1" 반환
- `{{or::A::B}}` - A 또는 B 중 하나가 "1"이면 "1" 반환
- `{{not::A}}` - A가 "1"이면 "0", 아니면 "1" 반환

### 수학 함수
- `{{pow::A::B}}` - A의 B 거듭제곱 반환
- `{{floor::A}}` - A 이하의 가장 큰 정수 반환
- `{{ceil::A}}` - A 이상의 가장 작은 정수 반환
- `{{abs::A}}` - A의 절대값 반환
- `{{round::A}}` - A를 가장 가까운 정수로 반올림
- `{{remaind::A::B}}` - A를 B로 나눈 나머지 반환 (오타가 그대로 유지됨)

### 집계 함수
- `{{min::A::B::C...}}` - 최소 숫자 값 반환
- `{{max::A::B::C...}}` - 최대 숫자 값 반환
- `{{sum::A::B::C...}}` - 모든 숫자 값의 합 반환
- `{{average::A::B::C...}}` - 모든 숫자 값의 산술 평균 반환

### 숫자 서식
- `{{fixnum::A::B}}` / `{{fixnumber::A::B}}` - 숫자 A를 B 소수점 자리로 반올림
- `{{tonumber::A}}` - 문자열 A에서 숫자 문자(0-9)와 소수점 추출

## 5. 문자열 구문

### 문자열 검사
- `{{startswith::A::B}}` - 문자열 A가 B로 시작하면 "1", 아니면 "0"
- `{{endswith::A::B}}` - 문자열 A가 B로 끝나면 "1", 아니면 "0"
- `{{contains::A::B}}` - 문자열 A가 B를 포함하면 "1", 아니면 "0"

### 문자열 변환
- `{{lower::A}}` - A의 모든 문자를 소문자로 변환
- `{{upper::A}}` - A의 모든 문자를 대문자로 변환
- `{{capitalize::A}}` - A의 첫 문자만 대문자로 변환
- `{{trim::A}}` - A의 앞뒤 공백 제거
- `{{reverse::A}}` - 문자열 A의 문자 순서 반전
- `{{replace::A::B::C}}` - A에서 B를 모두 C로 교체
- `{{length::A}}` - 문자열 A의 길이를 숫자로 반환

### 유니코드 처리
- `{{unicodeencode::A}}` / `{{unicode_encode::A}}` - A의 첫 문자 유니코드 코드 포인트 반환
- `{{unicodedecode::A}}` / `{{unicode_decode::A}}` - 유니코드 코드 포인트 A를 해당 문자로 변환
- `{{u::A}}` / `{{ue::A}}` - 16진수 유니코드 코드 A를 문자로 변환

## 6. 서식 구문

### 줄바꿈
- `{{br}}` / `{{newline}}` - 리터럴 개행 문자(\n) 반환
- `{{cbr}}` / `{{cnl}}` / `{{cnewline}}` - 이스케이프된 개행 문자(\\n) 반환

### 빈 콘텐츠
- `{{blank}}` / `{{none}}` - 빈 문자열 반환

### 괄호 표시
- `{{decbo}}` / `{{bo}}` - CBS로 파싱되지 않는 { 표시
- `{{decbc}}` / `{{bc}}` - CBS로 파싱되지 않는 } 표시
- `{{displayescapedbracketopen}}` / `{{debo}}` / `{{(}}` - 파싱을 방해하지 않고 ( 표시
- `{{displayescapedbracketclose}}` / `{{debc}}` / `{{)}}` - 파싱을 방해하지 않고 ) 표시
- `{{displayescapedanglebracketopen}}` / `{{deabo}}` / `{{<}}` - HTML 파싱을 방해하지 않고 < 표시
- `{{displayescapedanglebracketclose}}` / `{{deabc}}` / `{{>}}` - HTML 파싱을 방해하지 않고 > 표시
- `{{displayescapedcolon}}` / `{{dec}}` / `{{:}}` - CBS 구분자로 파싱되지 않는 : 표시
- `{{displayescapedsemicolon}}` / `{{;}}` - 파싱을 방해하지 않고 ; 표시

## 7. UI 및 표시 구문

### 상호작용 요소
- `{{button::A::B}}` - 라벨이 A인 버튼을 만들고 `risu-trigger`가 수동 트리거 B를 가리키게 함
- `{{risu::A}}` - RisuAI 로고를 A 픽셀 크기로 표시 (기본 45px)

### 파일 표시
- `{{file::A::B}}` - 표시 모드: 파일 이름 A를 서식 있는 div에 표시. 그 외: base64 콘텐츠 B를 UTF-8 텍스트로 디코딩

### 주석과 문서화
- `{{comment::A}}` - 표시 모드에서 주석 A를 서식 있는 div에 표시
- `{{hiddenkey::A}}` - 로어북 활성화 키로 작동하지만 모델 요청에는 포함되지 않음
- `{{//A}}` - 파싱 중에 제거되는 주석 A

### 특수 표시
- `{{tex}}` - TeX/LaTeX 수식 렌더링
- `{{ruby}}` - 루비 주석(독음 표시)
- `{{codeblock}}` - 코드 블록 표시
- `{{bkspc}}` - 백스페이스 문자
- `{{erase}}` - 텍스트 지우기
- `{{__}}` - 밑줄 표시

## 8. 랜덤과 확률 구문

### 난수 생성
- `{{random}}` - 0과 1 사이의 난수 반환
- `{{randint::A::B}}` - A와 B 사이(포함)의 무작위 정수 반환. 잘못된 인수면 "NaN" 반환
- `{{pick::A::B...}}` - 현재 캐릭터, 채팅, 메시지 수를 기준으로 결정적으로 선택
- `{{roll::A}}` - RPG 표기법(XdY)으로 주사위 굴림 시뮬레이션. 인수가 없으면 1d6. 단일 숫자는 면 수로 처리
- `{{rollp::A}}` - roll과 비슷하지만 같은 메시지 안에서 일관된 결과를 위해 해시 기반 무작위화 사용
- `{{dice::A}}` - 표준 RPG 표기법으로 주사위 굴림 시뮬레이션. 모든 주사위의 합 반환
- `{{hash::A}}` - 입력 A로부터 결정적인 7자리 해시 생성. 같은 입력은 항상 같은 출력 생성

## 9. 모듈과 에셋 구문

### 모듈 정보
- `{{module_enabled::A}}` / `{{moduleenabled::A}}` - 네임스페이스 A의 모듈이 활성화되어 있으면 "1", 아니면 "0"
- `{{module_assetlist::A}}` / `{{moduleassetlist::A}}` - 모듈 A에서 사용할 수 있는 에셋 이름의 JSON 배열 반환. 모듈이 없으면 빈 문자열

## 10. 메타데이터 구문

### 시스템 메타데이터
- `{{metadata::mobile}}` - 모바일 기기면 "1", 아니면 "0"
- `{{metadata::local}}` - 로컬/Tauri 앱이면 "1", 아니면 "0"
- `{{metadata::node}}` - 노드 서버면 "1", 아니면 "0"
- `{{metadata::risutype}}` - 유형 반환: 'local', 'node', 'web'

### 버전 정보
- `{{metadata::version}}` - 전체 버전 문자열 반환
- `{{metadata::majorversion}}` / `{{metadata::majorver}}` / `{{metadata::major}}` - 메이저 버전 번호 반환

### 언어와 지역화
- `{{metadata::language}}` / `{{metadata::locale}}` / `{{metadata::lang}}` - 현재 언어 설정 반환
- `{{metadata::browserlanguage}}` / `{{metadata::browserlocale}}` / `{{metadata::browserlang}}` - 브라우저의 언어 설정 반환

### 모델 정보
- `{{metadata::modelshortname}}` - 모델의 짧은 이름 반환
- `{{metadata::modelname}}` - 모델의 전체 이름 반환
- `{{metadata::modelinternalid}}` - 모델의 내부 ID 반환
- `{{metadata::modelformat}}` - 모델의 포맷 유형 반환
- `{{metadata::modelprovider}}` - 모델의 제공자 반환
- `{{metadata::modeltokenizer}}` - 모델의 토크나이저 반환
- `{{metadata::maxcontext}}` - 최대 컨텍스트 설정 반환

### 특수 메타데이터
- `{{metadata::imateapot}}` - 이스터 에그: 🫖 반환
- `{{iserror::A}}` - A가 "error:"로 시작하면(대소문자 무시) "1", 아니면 "0"

## 11. 조건부 구문

### 시스템 상태
- `{{prefill_supported}}` / `{{prefillsupported}}` / `{{prefill}}` - 현재 모델 ID가 "claude"로 시작하면 "1", 아니면 "0" (Claude 모델 여부 확인)
- `{{jbtoggled}}` - 탈옥 토글이 켜져 있으면 "1", 아니면 "0"
- `{{isfirstmsg}}` / `{{isfirstmessage}}` - 현재 컨텍스트가 첫 메시지면 "1", 아니면 "0"

### 컬렉션 조건
- `{{all::A::B::C...}}` - 제공된 모든 값이 "1"이면 "1", 아니면 "0". 논리 AND 연산 (인자가 하나면 배열로 처리)
- `{{any::A::B::C...}}` - 제공된 값 중 하나라도 "1"이면 "1", 아니면 "0". 논리 OR 연산 (인자가 하나면 배열로 처리)

## 12. 변수 구문

### 채팅 변수

쓰기에는 `runVar`가 필요하고 `rmVar`로 억제됩니다. `addvar`를 쓰기 전에 숫자 값을 초기화하세요.

- `{{getvar::A}}` - 채팅 상태, 캐릭터 기본값, 템플릿 기본값 순으로 A를 반환하고, 없으면 문자열 `null`로 대체
- `{{setvar::A::B}}` - 채팅 변수 A를 B로 설정 (runVar가 true일 때만 실행)
- `{{addvar::A::B}}` - 채팅 변수 A에 숫자 B를 더함 (runVar가 true일 때만 실행)
- `{{setdefaultvar::A::B}}` - 변수 A가 없거나 비어 있을 때만 B로 설정

### 임시 변수
- `{{tempvar::A}}` / `{{gettempvar::A}}` - 임시 변수 A의 값 반환
- `{{settempvar::A::B}}` - 임시 변수 A를 B로 설정

### 전역 변수
- `{{getglobalvar::A}}` - 전역 변수 A의 값 반환

### 제어 흐름
- `{{return::A}}` - 반환값을 A로 설정하고 스크립트를 강제 종료

## 13. 배열 구문

### 배열 생성/조작
- `{{makearray::A::B::C...}}` / `{{array::}}` / `{{a::}}` - 요소 A, B, C...로 JSON 배열 생성
- `{{arraylength::A}}` - JSON 배열 A의 길이를 문자열로 반환
- `{{arrayelement::A::B}}` - 배열 A의 인덱스 B 요소 반환
- `{{arraypush::A::B}}` - 배열 A 끝에 요소 B를 추가한 배열 반환
- `{{arraypop::A}}` - 배열 A에서 마지막 요소를 제거한 배열 반환
- `{{arrayshift::A}}` - 배열 A에서 첫 요소를 제거한 배열 반환
- `{{arraysplice::A::B::C::D}}` - 배열 A 수정: 인덱스 B에서 C개 요소를 제거하고 D를 삽입
- `{{arrayassert::A::B::C}}` - 인덱스가 범위를 벗어날 때만 배열 A의 인덱스 B에 요소 C 설정

### 배열 변환
- `{{split::A::B}}` - 문자열 A를 구분자 B로 나누어 JSON 배열로 반환
- `{{join::A::B}}` - JSON 배열 A의 요소를 구분자 B로 결합
- `{{spread::A}}` - JSON 배열 A의 요소를 "::" 구분자로 결합
- `{{filter::A::B}}` - 배열 A를 옵션 B로 필터링: "nonempty", "unique", "all"

### 컬렉션 연산
- `{{range::A}}` - 배열 A의 인자를 기반으로 범위 생성

## 14. 확장 딕셔너리 구문

### 딕셔너리 조작
- `{{makedict::A=B::C=D...}}` / `{{dict::}}` / `{{object::}}` / `{{o::}}` / `{{d::}}` - 키=값 쌍으로 JSON 객체 생성
- `{{dictelement::A::B}}` / `{{objectelement::A::B}}` - 딕셔너리 A에서 키 B의 값 반환
- `{{objectassert::A::B::C}}` / `{{dictassert::A::B::C}}` - 딕셔너리 A에 속성 B가 없거나 현재 값이 거짓으로 평가되면(예: `false`, 숫자 `0`, 빈 문자열, `null`) B를 C로 설정하고 갱신된 JSON 객체 반환
- `{{element::A::B}}` / `{{ele::A::B}}` - 경로 B로 중첩된 객체/배열 탐색

## 15. 블록 구문

### 조건부 블록
- `{{#if_pure A}}...{{/if_pure}}` - 들여쓰기와 공백 처리를 보존하는 조건문
- `{{#when A}}...{{/when}}` - 연산자를 지원하는 고급 조건문
- `{{:else}}` - #when 블록의 else 문

### 콘텐츠 보호
- `{{#pure}}...{{/pure}}` - CBS 처리 없이 콘텐츠 표시 (재파싱 문제로 더 이상 권장하지 않음)
- `{{#puredisplay}}...{{/puredisplay}}` - CBS 처리 없이 콘텐츠 표시 (원본 HTML에 유용)

### 반복 블록
- `{{#each A as B}}...{{/each}}` - 배열 A의 각 요소마다 콘텐츠 반복. 현재 요소는 `{{slot::B}}`로 읽음
- `{{slot::A}}` - 여러 CBS 함수에서 특정 슬롯이나 속성에 접근하는 데 사용

### 함수 블록
- `{{position::A}}` - `@@position pt_name` 데코레이터와 함께 쓸 위치 정의

## 16. 유틸리티 구문

### 숫자 변환
- `{{fromhex::A}}` - 16진수 A를 10진수로 변환
- `{{tohex::A}}` - 10진수 A를 16진수로 변환

### 암호화/복호화
- `{{xor::A}}` / `{{xorencrypt::A}}` / `{{xorencode::A}}` - 0xFF 키를 쓰는 XOR 암호로 문자열 A를 암호화하고 base64로 인코딩
- `{{xordecrypt::A}}` / `{{xordecode::A}}` - base64로 인코딩된 XOR 문자열 A를 원래 텍스트로 복호화
- `{{crypt::A}}` / `{{crypto::A}}` / `{{caesar::A}}` - 기본 시프트 32768인 시저 암호

## 레시피

### 변수로 분기

새 조건에는 `#when`을 사용하세요. 단순 참 분기는 `1` 또는 `true`를 받습니다. 값이 1보다 클 수 있으면 숫자 문자열을 명시적으로 비교하세요. 대체 경로에는 `{{:else}}`를 사용하세요.

```cbs
{{#when::{{getvar::level}}::>=::5}}
The archivist opens the restricted shelves.
{{:else}}
The archivist points to the public catalog.
{{/when}}
```

| 여는 표현식 | 검사 |
|---|---|
| `{{#when::A::is::B}}` | 같은지 |
| `{{#when::A::isnot::B}}` | 다른지 |
| `{{#when::A::>::B}}` | 숫자 비교. `<`, `>=`, `<=`도 지원 |
| `{{#when::A::and::B}}`, `{{#when::A::or::B}}` | 조건 결합 |
| `{{#when::not::A}}` | 부정 |
| `{{#when::var::has_key}}` | 변수가 참인지 확인 |
| `{{#when::location::vis::Stacks}}` | 채팅 변수를 리터럴과 비교 |
| `{{#when::toggle::show_stats}}` | 토글 확인 |
| `{{#when::keep::A}}` | 선택된 분기 안의 공백 유지 |

블록은 `{{/when}}`으로 닫으세요. 디버깅할 때는 안쪽 호출을 먼저 알려진 리터럴로 바꿔 보세요.

### 이름 목록 반복

```cbs
{{#each {{makearray::Atrium::Stacks::Garden}} as room}}
- {{slot::room}}
{{/each}}
```

반복 안에서 `{{slot::room}}`을 사용하세요. `{{arrayelement::{{makearray::Atrium::Stacks}}::0}}`은 첫 항목을 선택합니다. 범위를 벗어난 조회는 `null` 텍스트를 반환할 수 있습니다.

### 딕셔너리 읽기

```cbs
{{dictelement::{{makedict::name=Iris::rank=Archivist}}::rank}}
```

기대 결과는 `Archivist`입니다. `makedict`는 각 인자를 첫 등호에서 나누고 문자열 값으로 저장합니다. 중첩된 JSON 값은 추가 디코딩 단계가 필요할 수 있습니다. 복잡하게 변하는 데이터에는 여러 번 중첩된 문자열 변환보다 Lua의 `getState`와 `setState`가 좋습니다.

### 무작위 출력과 고정 출력 중 선택

다시 평가할 때 결과가 바뀌어도 된다면 `{{random::rain::fog::sun}}`을 사용하세요. `{{pick::rain::fog::sun}}`은 캐릭터, 채팅, 메시지 수로 선택을 시드합니다. 대화가 진행되면서 바뀔 수 있습니다. 퀘스트 전체에서 유지되어야 하는 선택은 한 번만 골라 저장하세요.

### 표시 에셋 선택

```cbs
{{#when::location::vis::Stacks}}
{{image::stacks}}
{{:else}}
{{image::atrium}}
{{/when}}
```

두 라벨을 `{{assetlist}}`로 확인하고 파일을 준비하세요. 미디어 토큰에는 렌더링 컨텍스트가 필요합니다. 단순 프롬프트 문자열은 다른 처리 경로를 따를 수 있습니다. [에셋 가이드](assets-guide.md)를 참고하세요.

## 문제 해결

| 증상 | 확인할 것 |
|---|---|
| 패널에 `null`이 나타남 | 철자와 기본값 확인. 없는 채팅 변수는 문자열 `null`을 반환할 수 있음 |
| 카운터가 증가하지 않음 | `setvar`, `addvar`, `setdefaultvar`는 `runVar`가 필요하고 `rmVar`로 억제됨. 확실한 갱신에는 트리거 사용 |
| 카운터가 반복해서 증가함 | 렌더링 중 부수 효과를 피하고 변경을 입력이나 버튼 이벤트 하나로 옮기기 |
| 메시지 함수가 예상과 다른 값을 반환 | 호출자가 메시지 인덱스, 채팅, 역할을 제공했는지 확인 |
| 버튼이 Lua 핸들러에 닿지 않음 | CBS 버튼은 수동 트리거를 사용. [Lua 버튼 전달](triggerscript-guide.md#버튼과-폼)에는 `risu-btn` 사용 |
| 치환문이 그대로 보임 | 중괄호 짝과 처리 단계 확인. 정규식 패턴 안의 CBS를 확장하려면 `<cbs>`와 `ableFlag`를 켜기 |
| 로어북이 최종 프롬프트보다 커 보임 | `lorebook`은 원본 항목을 나열. 실제 활성화와 예산 선택은 별개 단계 |

저장소 참조: 등록된 함수는 `src/ts/cbs.ts`, 기본값과 저장은 `src/ts/parser/chatVar.svelte.ts`, 렌더링은 `src/ts/parser/parser.svelte.ts`, 실행 가능한 사례는 `src/ts/parser/tests/cbs/`를 참고하세요.
