// 게임 논리 해상도 (렌더링/물리 모두 이 좌표계 기준)
export const GAME_WIDTH = 800
export const GAME_HEIGHT = 600

// 패들 (x는 패들의 중심 좌표)
export const PADDLE_HEIGHT = 14
export const PADDLE_BOTTOM_MARGIN = 40
export const PADDLE_KEY_SPEED = 600 // px/s (키보드 이동 속도)

// 공
export const BALL_RADIUS = 8

// 패들 반사 최대 각도 (수직 기준, 라디안). 수평에 가까워지는 것을 방지한다.
export const MAX_BOUNCE_ANGLE = (60 * Math.PI) / 180

// dt 상한(초). 탭 전환 등으로 프레임 간격이 클 때 공이 점프하지 않도록 한다.
export const MAX_FRAME_DT = 0.05

// 목숨 / 카운트다운
export const INITIAL_LIVES = 3
export const MAX_LIVES = 5 // 하트 아이템으로 늘어나는 목숨의 상한
export const COUNTDOWN_SECONDS = 3
