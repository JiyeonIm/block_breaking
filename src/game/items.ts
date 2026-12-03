// 아이템 생성/낙하/획득/효과 (DOM/React 비의존 순수 로직)
import { GAME_HEIGHT, GAME_WIDTH, MAX_LIVES } from './constants.ts'
import type { Block } from './blocks.ts'
import type { Ball, World } from './world.ts'

export type ItemType = 'expand' | 'multiball' | 'slow' | 'heart'

export type Item = {
  type: ItemType
  x: number // 중심 x
  y: number // 중심 y
  w: number
  h: number
}

/** 지속형 효과의 남은 시간(초). 0이면 비활성. */
export type Effects = {
  expand: number
  slow: number
}

// ---- 설정 (초기값. 플레이 테스트로 조정한다) ----
export const ITEM_CHANCE = 0.4 // 아이템 블록 제거 시 생성 확률
export const ITEM_WEIGHTS: Record<ItemType, number> = {
  expand: 30,
  multiball: 25,
  slow: 25,
  heart: 20,
}
export const ITEM_FALL_SPEED = 150 // px/s
export const ITEM_WIDTH = 30
export const ITEM_HEIGHT = 18
export const ITEM_DURATION = 10 // 지속형 효과 지속 시간(초)
export const PADDLE_EXPAND_SCALE = 1.5
export const BALL_SLOW_SCALE = 0.7
export const MULTIBALL_ADD = 2 // 멀티볼 획득 시 추가되는 공 수
const MULTIBALL_SPREAD = 0.45 // 추가 공의 각도 차이(라디안)

export function createEffects(): Effects {
  return { expand: 0, slow: 0 }
}

/** 공 속도 크기를 지정한 값으로 맞춘다. (방향 유지) */
function setBallSpeed(ball: Ball, speed: number): void {
  const current = Math.hypot(ball.vx, ball.vy)
  if (current === 0) return
  const k = speed / current
  ball.vx *= k
  ball.vy *= k
}

function pickType(): ItemType {
  const entries = Object.entries(ITEM_WEIGHTS) as [ItemType, number][]
  let r = Math.random() * entries.reduce((sum, [, w]) => sum + w, 0)
  for (const [type, w] of entries) {
    r -= w
    if (r < 0) return type
  }
  return entries[0][0]
}

/** 제거된 아이템 블록에서 확률적으로 아이템을 생성한다. */
export function maybeSpawnItem(world: World, block: Block): void {
  if (!block.hasItem || Math.random() >= ITEM_CHANCE) return
  world.items.push({
    type: pickType(),
    x: block.x + block.w / 2,
    y: block.y + block.h / 2,
    w: ITEM_WIDTH,
    h: ITEM_HEIGHT,
  })
}

function applyItem(world: World, type: ItemType): void {
  switch (type) {
    case 'expand':
      // 재획득 시 효과는 중첩되지 않고 시간만 갱신된다.
      world.effects.expand = ITEM_DURATION
      world.paddle.width = world.difficulty.paddleWidth * PADDLE_EXPAND_SCALE
      clampPaddleX(world)
      break
    case 'slow':
      if (world.effects.slow <= 0) {
        const slowed = world.difficulty.ballSpeed * BALL_SLOW_SCALE
        for (const b of world.balls) setBallSpeed(b, slowed)
      }
      world.effects.slow = ITEM_DURATION
      break
    case 'multiball': {
      const src = world.balls[0]
      if (!src) break
      const base = Math.atan2(src.vy, src.vx)
      const speed = Math.hypot(src.vx, src.vy)
      for (let i = 0; i < MULTIBALL_ADD; i++) {
        // 원래 공의 양쪽으로 갈라지는 각도로 추가한다.
        const side = i % 2 === 0 ? 1 : -1
        const a = base + side * MULTIBALL_SPREAD * (Math.floor(i / 2) + 1)
        world.balls.push({
          x: src.x,
          y: src.y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          radius: src.radius,
        })
      }
      break
    }
    case 'heart':
      // 상한(5개)이면 획득은 되지만 목숨은 변하지 않는다.
      world.lives = Math.min(MAX_LIVES, world.lives + 1)
      break
  }
}

function clampPaddleX(world: World): void {
  const half = world.paddle.width / 2
  world.paddle.x = Math.min(GAME_WIDTH - half, Math.max(half, world.paddle.x))
}

/** 효과 타이머 감소(종료 시 원래 값으로 복귀)와 아이템 낙하·획득·소멸을 처리한다. */
export function updateItems(world: World, dt: number): void {
  const { effects, paddle } = world

  if (effects.expand > 0) {
    effects.expand -= dt
    if (effects.expand <= 0) {
      effects.expand = 0
      paddle.width = world.difficulty.paddleWidth
      clampPaddleX(world)
    }
  }
  if (effects.slow > 0) {
    effects.slow -= dt
    if (effects.slow <= 0) {
      effects.slow = 0
      for (const b of world.balls) setBallSpeed(b, world.difficulty.ballSpeed)
    }
  }

  const remaining: Item[] = []
  for (const item of world.items) {
    item.y += ITEM_FALL_SPEED * dt
    const caught =
      Math.abs(item.x - paddle.x) <= (item.w + paddle.width) / 2 &&
      item.y + item.h / 2 >= paddle.y &&
      item.y - item.h / 2 <= paddle.y + paddle.height
    if (caught) {
      applyItem(world, item.type)
      world.events.push('itemGet')
    } else if (item.y - item.h / 2 <= GAME_HEIGHT) {
      remaining.push(item) // 화면 아래로 벗어나면 사라진다.
    }
  }
  world.items = remaining
}

/** 목숨을 잃었을 때: 활성 효과와 낙하 중인 아이템을 모두 초기화한다. */
export function resetItems(world: World): void {
  world.items = []
  world.effects = createEffects()
  world.paddle.width = world.difficulty.paddleWidth
  clampPaddleX(world)
}
