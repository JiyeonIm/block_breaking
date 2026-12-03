// 게임 월드 상태와 물리 업데이트 (DOM/React 비의존 순수 로직)
import {
  BALL_RADIUS,
  COUNTDOWN_SECONDS,
  GAME_HEIGHT,
  GAME_WIDTH,
  INITIAL_LIVES,
  MAX_BOUNCE_ANGLE,
  PADDLE_BOTTOM_MARGIN,
  PADDLE_HEIGHT,
  PADDLE_KEY_SPEED,
} from './constants.ts'
import { getDifficulty } from './difficulty.ts'
import type { DifficultyParams } from './difficulty.ts'
import {
  collideBallWithBlocks,
  countRemovableBlocks,
  updateMovingBlocks,
} from './blocks.ts'
import { loadStage } from './stages/index.ts'
import type { Block } from './blocks.ts'
import { createEffects, maybeSpawnItem, resetItems, updateItems } from './items.ts'
import type { Effects, Item } from './items.ts'
import { spawnBlockParticles, updateParticles } from './particles.ts'
import type { Particle } from './particles.ts'

export type Paddle = {
  x: number // 중심 x
  y: number // 상단 y
  width: number
  height: number
}

export type Ball = {
  x: number
  y: number
  vx: number
  vy: number
  radius: number
}

/**
 * countdown: 발사 전 대기(공이 패들에 붙음) / playing: 진행 중
 * stageClear: 제거 가능한 블록 모두 제거 / stageFailed: 목숨 소진
 */
export type Phase = 'countdown' | 'playing' | 'stageClear' | 'stageFailed'

export type World = {
  paddle: Paddle
  balls: Ball[] // 멀티볼(Task 10)을 위해 배열로 관리
  blocks: Block[]
  lives: number
  phase: Phase
  countdown: number // 남은 카운트다운(초)
  removedBlocks: number // 이번 시도에서 제거한 블록 수 (결과 페이지 표시용)
  /** 이번 프레임에 발생한 소리 이벤트. 엔진이 읽고 비운다. */
  events: ('blockBreak' | 'ballHit' | 'itemGet')[]
  particles: Particle[] // 블록 제거 파티클
  difficulty: DifficultyParams // 이 Stage의 난이도 (기본 공 속도, 기본 패들 폭 등)
  items: Item[] // 낙하 중인 아이템
  effects: Effects // 활성 지속형 효과의 남은 시간
}

/** 마지막으로 입력된 장치가 패들 제어권을 가진다. */
export type InputState = {
  device: 'keyboard' | 'mouse'
  left: boolean
  right: boolean
  mouseX: number | null // 논리 좌표 기준
}

export function createWorld(stage = 1): World {
  const difficulty = getDifficulty(stage)
  const paddle: Paddle = {
    x: GAME_WIDTH / 2,
    y: GAME_HEIGHT - PADDLE_BOTTOM_MARGIN,
    width: difficulty.paddleWidth,
    height: PADDLE_HEIGHT,
  }
  const world: World = {
    paddle,
    balls: [],
    blocks: loadStage(stage),
    lives: INITIAL_LIVES,
    phase: 'countdown',
    countdown: COUNTDOWN_SECONDS,
    removedBlocks: 0,
    events: [],
    particles: [],
    difficulty,
    items: [],
    effects: createEffects(),
  }
  placeBallOnPaddle(world)
  return world
}

/** 정지 상태의 공 하나를 패들 위에 놓는다. 기존 공은 모두 제거한다. */
export function placeBallOnPaddle(world: World): void {
  const { paddle } = world
  world.balls = [
    {
      x: paddle.x,
      y: paddle.y - BALL_RADIUS,
      vx: 0,
      vy: 0,
      radius: BALL_RADIUS,
    },
  ]
}

/**
 * 패들 위의 공을 위쪽으로 발사한다.
 * @param angle 수직 기준 각도(라디안). 생략하면 ±15° 범위에서 무작위.
 */
export function launchBall(world: World, angle?: number): void {
  const { paddle } = world
  const ball = world.balls[0]
  if (!ball) return
  const a = angle ?? (Math.random() * 2 - 1) * ((15 * Math.PI) / 180)
  ball.x = paddle.x
  ball.y = paddle.y - ball.radius
  const speed = world.difficulty.ballSpeed
  ball.vx = speed * Math.sin(a)
  ball.vy = -speed * Math.cos(a)
}

function clampPaddle(paddle: Paddle): void {
  const half = paddle.width / 2
  paddle.x = Math.min(GAME_WIDTH - half, Math.max(half, paddle.x))
}

function updatePaddle(paddle: Paddle, dt: number, input: InputState): void {
  if (input.device === 'mouse') {
    if (input.mouseX !== null) paddle.x = input.mouseX
  } else {
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0)
    paddle.x += dir * PADDLE_KEY_SPEED * dt
  }
  clampPaddle(paddle)
}

/** 패들에 맞은 위치(중심 대비 -1~1)로 반사 각도를 정해 속도 크기를 유지한 채 위로 튕긴다. */
function bounceOnPaddle(ball: Ball, paddle: Paddle): void {
  const offset = Math.max(
    -1,
    Math.min(1, (ball.x - paddle.x) / (paddle.width / 2)),
  )
  const angle = offset * MAX_BOUNCE_ANGLE
  const speed = Math.hypot(ball.vx, ball.vy)
  ball.vx = speed * Math.sin(angle)
  ball.vy = -speed * Math.cos(angle)
  ball.y = paddle.y - ball.radius
}

function stepBall(world: World, ball: Ball, dt: number): void {
  const { paddle } = world
  const prevY = ball.y

  ball.x += ball.vx * dt
  ball.y += ball.vy * dt

  // 좌/우/상단 벽 반사 (하단은 반사하지 않음)
  if (ball.x < ball.radius) {
    ball.x = ball.radius
    ball.vx = Math.abs(ball.vx)
  } else if (ball.x > GAME_WIDTH - ball.radius) {
    ball.x = GAME_WIDTH - ball.radius
    ball.vx = -Math.abs(ball.vx)
  }
  if (ball.y < ball.radius) {
    ball.y = ball.radius
    ball.vy = Math.abs(ball.vy)
  }

  // 블록 충돌 (스텝당 가장 가까운 블록 하나만 처리)
  const hit = collideBallWithBlocks(ball, world.blocks)
  if (hit && hit.type !== 'obstacle' && hit.hp <= 0) world.removedBlocks += 1
  // 소리: 제거된 블록은 blockBreak, 남아 있는 블록(강한 블록/장애물)은 ballHit
  if (hit) world.events.push(hit.hp <= 0 ? 'blockBreak' : 'ballHit')
  if (hit && hit.type !== 'obstacle' && hit.hp <= 0) {
    maybeSpawnItem(world, hit)
    spawnBlockParticles(world.particles, hit)
  }

  // 패들 반사: 이전 프레임에는 패들 위에 있었고 이번에 패들 윗면을 지났는지(스윕) 확인
  if (ball.vy > 0) {
    const prevBottom = prevY + ball.radius
    const bottom = ball.y + ball.radius
    const inRange =
      ball.x >= paddle.x - paddle.width / 2 - ball.radius &&
      ball.x <= paddle.x + paddle.width / 2 + ball.radius
    if (prevBottom <= paddle.y && bottom >= paddle.y && inRange) {
      bounceOnPaddle(ball, paddle)
    }
  }
}

function updateBalls(world: World, dt: number): void {
  for (const ball of world.balls) {
    // 고속 이동 시 관통 방지: 한 스텝 이동 거리가 공 반지름의 절반 이하가 되도록 분할
    const distance = Math.hypot(ball.vx, ball.vy) * dt
    const steps = Math.max(1, Math.ceil(distance / (ball.radius / 2)))
    for (let i = 0; i < steps; i++) stepBall(world, ball, dt / steps)
  }

  // 제거 가능한 블록을 모두 제거하면 Stage 클리어 (장애물은 제외하고 판정)
  if (countRemovableBlocks(world.blocks) === 0) {
    world.phase = 'stageClear'
    return
  }

  // 하단으로 사라진 공 제거
  world.balls = world.balls.filter((b) => b.y - b.radius <= GAME_HEIGHT)

  // 화면의 모든 공이 사라지면 목숨 1 차감
  if (world.balls.length === 0) {
    resetItems(world) // 활성 효과와 낙하 아이템 초기화
    world.lives -= 1
    if (world.lives <= 0) {
      world.lives = 0
      world.phase = 'stageFailed'
    } else {
      placeBallOnPaddle(world)
      world.phase = 'countdown'
      world.countdown = COUNTDOWN_SECONDS
    }
  }
}

/**
 * 한 프레임 갱신. 일시정지 중에는 호출하지 않는 것으로 시간 정지를 보장한다.
 * (카운트다운·공 이동 모두 이 dt로만 진행된다.)
 */
export function updateWorld(world: World, dt: number, input: InputState): void {
  updatePaddle(world.paddle, dt, input)
  updateParticles(world.particles, dt) // 일시정지 시 호출되지 않아 함께 멈춘다.

  if (world.phase === 'countdown') {
    // 카운트다운 동안 공은 패들 위에 붙어 따라 움직인다.
    const ball = world.balls[0]
    if (ball) ball.x = world.paddle.x
    world.countdown -= dt
    if (world.countdown <= 0) {
      world.countdown = 0
      launchBall(world)
      world.phase = 'playing'
    }
    return
  }

  if (world.phase === 'playing') {
    updateItems(world, dt) // 일시정지 시 이 함수가 호출되지 않아 타이머·낙하도 멈춘다.
    updateMovingBlocks(world.blocks, dt)
    updateBalls(world, dt)
  }
}
