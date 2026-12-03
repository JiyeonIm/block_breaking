# Task 2: 저장 모듈 (localStorage)

## 선행 작업
- Task 1

## 대상 FR
| FR | 요구사항 |
|---|---|
| FR-75 | 진행 상황은 브라우저 localStorage에 저장한다. |
| FR-76 | 저장 항목은 진행 Stage, 최고 클리어 Stage, 배경음 ON/OFF 설정, 효과음 ON/OFF 설정이다. |
| FR-86 | ON/OFF 설정은 localStorage에 저장하여 재접속 시에도 유지한다. |

> 저장 함수를 **호출하는 시점**(클리어 시 자동 저장, 이어하기, 새 게임 등)은 Task 7·8에서 구현한다.

## FR별 개발 계획

### FR-75 localStorage 저장
- `src/storage/`에 localStorage 래퍼를 만든다. React와 무관한 순수 TS 모듈로 작성한다.
- 저장은 하나의 키 아래 JSON 또는 항목별 키 중 하나로 통일한다. (키 이름은 `brick-breaker:` 접두사 사용)
- localStorage 접근 실패(예외, 비공개 모드 등)에도 앱이 중단되지 않도록 try/catch로 감싼다.
- 저장된 값이 손상(JSON 파싱 실패, 타입 불일치)된 경우 기본값으로 복구한다.

### FR-76 저장 항목
- 제공 함수 (예시):
  - `loadProgress()` / `saveProgress(stage)` / `clearProgress()`: 진행 Stage. `clearProgress()`는 최고 Stage·사운드 설정을 유지한다.
  - `loadBestStage()` / `updateBestStage(stage)`: 기존 값보다 클 때만 갱신한다.
  - `loadSoundSettings()` / `saveSoundSettings({ bgm, sfx })`
- 진행 Stage가 없는 상태("기록 없음")를 `null` 등으로 구분해 타이틀의 이어하기 활성화 판단에 쓸 수 있게 한다.

### FR-86 사운드 설정 유지
- 배경음/효과음 ON/OFF를 각각 저장·복원한다.
- 기본값은 배경음 ON / 효과음 ON으로 한다. (PRD에 기본값 명시가 없으므로 구현 전 확인 필요)

## 완성 조건
- 저장 후 새로고침해도 값이 유지된다.
- `clearProgress()` 후 진행 Stage는 "기록 없음"이 되고, 최고 Stage와 사운드 설정은 유지된다.
- 최고 Stage는 더 낮은 값으로 덮어쓰이지 않는다.
- localStorage에 잘못된 JSON을 넣어도 예외 없이 기본값으로 동작한다.
- (가능하면) 위 동작의 단위 테스트 또는 수동 확인 절차를 문서화한다.
