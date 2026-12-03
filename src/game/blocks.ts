// 블록 데이터와 공-블록 충돌 (DOM/React 비의존 순수 로직)
import { GAME_WIDTH } from './constants.ts'
import type { Ball } from './world.ts'

export type BlockType = 'normal' | 'strong' | 'obstacle'

export type Block = {
  x: number // 좌상단 x
  y: number // 좌상단 y
  w: number
  h: number
  type: BlockType
  hp: number // normal 1, strong 2 이상. obstacle은 감소하지 않는다.
  maxHp: number
  color: string
  hasItem: boolean // 아이템 블록 여부 (Task 10에서 사용)
  vx: number // 현재 이동 속도(px/s). 고정 블록은 0
  move?: { minX: number; maxX: number } // 좌우 왕복 범위(좌상단 x 기준). 없으면 고정
}

/** 움직이는 블록의 이동 속도 (px/s) */
export const MOVING_BLOCK_SPEED = 60

// 블록 배치 영역 상수
export const BLOCK_WIDTH = 68
export const BLOCK_HEIGHT = 22
export const BLOCK_GAP = 6
export const BLOCK_AREA_TOP = 60
export const BLOCK_COLS = 10
/** 블록 배치 영역의 최대 행 수. (패들 위쪽에 공이 움직일 여유 공간을 남긴다: 60 + 10×28 = 340px까지) */
export const BLOCK_MAX_ROWS = 10

/** 블록 좌상단 x 계산의 기준이 되는 배치 영역의 왼쪽 여백 */
export const BLOCK_AREA_LEFT =
  (GAME_WIDTH - (BLOCK_COLS * BLOCK_WIDTH + (BLOCK_COLS - 1) * BLOCK_GAP)) / 2

/** 블록의 격자 좌표(열, 행). */
export function blockCell(b: Block): { col: number; row: number } {
  return {
    col: Math.round((b.x - BLOCK_AREA_LEFT) / (BLOCK_WIDTH + BLOCK_GAP)),
    row: Math.round((b.y - BLOCK_AREA_TOP) / (BLOCK_HEIGHT + BLOCK_GAP)),
  }
}

// 행별 색상 팔레트 (구체 색상은 Task 15에서 조정 가능)
export const ROW_COLORS = ['#ef5350', '#ffa726', '#ffee58', '#66bb6a', '#42a5f5']
export const OBSTACLE_COLOR = '#78808c'

export function createBlock(
  col: number,
  row: number,
  type: BlockType,
  options: {
    hp?: number
    hasItem?: boolean
    color?: string
    /** 좌우로 이동할 수 있는 빈 칸 수. 둘 다 0이면 고정 블록. */
    moveCells?: { left: number; right: number }
  } = {},
): Block {
  const hp = type === 'normal' ? 1 : (options.hp ?? 2)
  const x = BLOCK_AREA_LEFT + col * (BLOCK_WIDTH + BLOCK_GAP)
  const cell = BLOCK_WIDTH + BLOCK_GAP
  const mc = options.moveCells
  const moving = !!mc && mc.left + mc.right > 0
  return {
    x,
    ...(moving && { move: { minX: x - mc.left * cell, maxX: x + mc.right * cell } }),
    vx: moving ? MOVING_BLOCK_SPEED : 0,
    y: BLOCK_AREA_TOP + row * (BLOCK_HEIGHT + BLOCK_GAP),
    w: BLOCK_WIDTH,
    h: BLOCK_HEIGHT,
    type,
    hp,
    maxHp: hp,
    color:
      type === 'obstacle'
        ? OBSTACLE_COLOR
        : (options.color ?? ROW_COLORS[row % ROW_COLORS.length]),
    hasItem: options.hasItem ?? false,
  }
}

/** 움직이는 블록을 dt만큼 이동시키고 범위 끝에서 방향을 뒤집는다. */
export function updateMovingBlocks(blocks: Block[], dt: number): void {
  for (const b of blocks) {
    if (!b.move) continue
    b.x += b.vx * dt
    if (b.x <= b.move.minX) {
      b.x = b.move.minX
      b.vx = Math.abs(b.vx)
    } else if (b.x >= b.move.maxX) {
      b.x = b.move.maxX
      b.vx = -Math.abs(b.vx)
    }
  }
}

/** 클리어 조건/HUD에 쓰는 남은 제거 가능 블록 수. 장애물은 제외한다. */
export function countRemovableBlocks(blocks: Block[]): number {
  let n = 0
  for (const b of blocks) if (b.type !== 'obstacle') n++
  return n
}

/**
 * 공과 블록 충돌을 처리한다. 한 번 호출에 가장 가까운 블록 하나만 처리해 이중 반사를 막는다.
 * 충돌 시 공을 반사/밀어내고, 제거 가능 블록은 hp를 1 감소시켜 0이 되면 배열에서 제거한다.
 * @returns 충돌이 있었으면 해당 블록, 없으면 null (제거되었더라도 반환)
 */
export function collideBallWithBlocks(
  ball: Ball,
  blocks: Block[],
): Block | null {
  let hitIndex = -1
  let bestD2 = Infinity
  let nx = 0
  let ny = 0

  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i]
    const cx = Math.min(Math.max(ball.x, b.x), b.x + b.w)
    const cy = Math.min(Math.max(ball.y, b.y), b.y + b.h)
    const dx = ball.x - cx
    const dy = ball.y - cy
    const d2 = dx * dx + dy * dy
    if (d2 >= ball.radius * ball.radius || d2 >= bestD2) continue

    let candX: number
    let candY: number
    if (d2 > 0) {
      const d = Math.sqrt(d2)
      candX = dx / d
      candY = dy / d
    } else {
      // 공 중심이 블록 안: 가장 가까운 면 방향으로 밀어낸다.
      const left = ball.x - b.x
      const right = b.x + b.w - ball.x
      const top = ball.y - b.y
      const bottom = b.y + b.h - ball.y
      const m = Math.min(left, right, top, bottom)
      candX = m === left ? -1 : m === right ? 1 : 0
      candY = candX !== 0 ? 0 : m === top ? -1 : 1
    }
    // 이미 블록에서 멀어지는 중이면 충돌로 보지 않는다. (중복 판정 방지)
    // 움직이는 블록은 블록 기준 상대 속도로 판단해, 블록이 공 쪽으로 밀고 들어오는 경우도 충돌로 처리한다.
    if ((ball.vx - b.vx) * candX + ball.vy * candY >= 0) continue

    bestD2 = d2
    hitIndex = i
    nx = candX
    ny = candY
  }

  if (hitIndex < 0) return null
  const block = blocks[hitIndex]

  // 반사: v' = v - 2(v·n)n  (면에 맞으면 한 축만 반전, 모서리면 대각 법선)
  // 움직이는 블록은 블록 기준 상대 속도로 반사하고, 공의 속력은 유지한다.
  const speedBefore = Math.hypot(ball.vx, ball.vy)
  const dot = (ball.vx - block.vx) * nx + ball.vy * ny
  ball.vx -= 2 * dot * nx
  ball.vy -= 2 * dot * ny
  const speedAfter = Math.hypot(ball.vx, ball.vy)
  if (block.vx !== 0 && speedAfter > 0) {
    ball.vx *= speedBefore / speedAfter
    ball.vy *= speedBefore / speedAfter
  }

  // 공을 블록 밖으로 밀어낸다.
  const cx = Math.min(Math.max(ball.x, block.x), block.x + block.w)
  const cy = Math.min(Math.max(ball.y, block.y), block.y + block.h)
  if (cx === ball.x && cy === ball.y) {
    // 중심이 블록 안에 있던 경우: 해당 면 바깥으로 이동
    if (nx !== 0) ball.x = nx < 0 ? block.x - ball.radius : block.x + block.w + ball.radius
    else ball.y = ny < 0 ? block.y - ball.radius : block.y + block.h + ball.radius
  } else {
    ball.x = cx + nx * ball.radius
    ball.y = cy + ny * ball.radius
  }

  if (block.type !== 'obstacle') {
    block.hp -= 1
    if (block.hp <= 0) blocks.splice(hitIndex, 1)
  }
  return block
}
