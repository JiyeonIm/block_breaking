// 규칙 기반 Stage 생성기. Stage 번호를 시드로 하는 결정적 난수를 쓰므로 같은 Stage는 항상 같은 배치다.
import {
  BLOCK_AREA_TOP,
  BLOCK_COLS,
  BLOCK_GAP,
  BLOCK_HEIGHT,
  BLOCK_MAX_ROWS,
} from '../blocks.ts'
import { GAME_WIDTH } from '../constants.ts'
import type { Block } from '../blocks.ts'
import { getDifficulty } from '../difficulty.ts'
import type { DifficultyParams } from '../difficulty.ts'
import { parseStageGrid } from './parse.ts'
import { findUnreachableBlocks } from './reachability.ts'

const MAX_ATTEMPTS = 20

/** 안전한 기본 패턴 (모든 시도가 검증에 실패했을 때 사용) */
const SAFE_PATTERN = ['NNNNNNNNNN', 'NNNNNNNNNN', 'NNNNNNNNNN', 'NNNNNNNNNN']

// ---- 결정적 난수 (mulberry32) ----
function createRng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ---- 패턴 템플릿: (행, 열, 총 행 수) → 블록 존재 여부 ----
type Template = (r: number, c: number, rows: number) => boolean
const MID = (BLOCK_COLS - 1) / 2

const TEMPLATES: Record<string, Template> = {
  full: () => true,
  stripes: (r) => r % 2 === 0,
  checker: (r, c) => (r + c) % 2 === 0,
  frame: (r, c, rows) => r === 0 || r === rows - 1 || c === 0 || c === BLOCK_COLS - 1,
  pyramid: (r, c) => Math.abs(c - MID) < r + 1,
  invPyramid: (r, c, rows) => Math.abs(c - MID) < rows - r,
  diamond: (r, c, rows) => Math.abs(c - MID) + Math.abs(r - (rows - 1) / 2) * 1.5 <= 5,
  holes: (r, c) => !(r % 2 === 1 && c % 3 === 1),
  zigzag: (r, c) => (c + r * 2) % 6 < 4,
}

/** 복잡도 레벨별로 사용할 수 있는 템플릿 */
const TEMPLATES_BY_LEVEL: string[][] = [
  ['full', 'stripes'],
  ['checker', 'frame'],
  ['pyramid', 'invPyramid'],
  ['diamond', 'holes'],
  ['zigzag'],
]

function availableTemplates(level: number): string[] {
  return TEMPLATES_BY_LEVEL.slice(0, level + 1).flat()
}

function shuffleTake<T>(items: T[], n: number, rng: () => number): T[] {
  const a = items.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a.slice(0, Math.max(0, n))
}

type Cell = { r: number; c: number }

/** 시도 하나: 문자 격자를 만든다. */
function buildGrid(stage: number, p: DifficultyParams, rng: () => number): string[] {
  const rows = Math.min(8, Math.max(4, Math.ceil(p.blockCount / 8)))
  const names = availableTemplates(p.complexity)
  const template = TEMPLATES[names[Math.floor(rng() * names.length)]]

  const grid: string[][] = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: BLOCK_COLS }, (_, c) => (template(r, c, rows) ? 'N' : '.')),
  )
  const cells = (ch: string): Cell[] => {
    const out: Cell[] = []
    grid.forEach((line, r) => line.forEach((v, c) => v === ch && out.push({ r, c })))
    return out
  }
  const set = (cell: Cell, ch: string) => (grid[cell.r][cell.c] = ch)

  // 목표 블록 수보다 많으면 무작위로 덜어낸다.
  const excess = cells('N').length - p.blockCount
  if (excess > 0) for (const cell of shuffleTake(cells('N'), excess, rng)) set(cell, '.')

  const total = cells('N').length
  if (total === 0) return SAFE_PATTERN

  // 강화 블록
  for (const cell of shuffleTake(cells('N'), Math.round(total * p.strongRatio), rng)) set(cell, 'S')

  // 장애물 (Stage 6부터 최소 1개)
  if (stage > 5) {
    const n = Math.max(1, Math.round(total * p.obstacleRatio))
    for (const cell of shuffleTake(cells('N'), n, rng)) set(cell, 'X')
  }

  // 이동 블록 (Stage 6부터 최소 1개): 좌우에 빈 칸이 있어야 하므로 없으면 이웃 일반 블록을 비운다.
  if (stage > 5) {
    const normals = cells('N')
    const n = Math.max(1, Math.round(normals.length * p.movingRatio))
    let placed = 0
    for (const cell of shuffleTake(normals, normals.length, rng)) {
      if (placed >= n) break
      const line = grid[cell.r]
      const hasFree = line[cell.c - 1] === '.' || line[cell.c + 1] === '.'
      if (!hasFree) {
        const side = rng() < 0.5 ? -1 : 1
        const nb = [cell.c + side, cell.c - side].find((c) => line[c] === 'N')
        if (nb === undefined) continue
        line[nb] = '.'
      }
      line[cell.c] = 'M'
      placed += 1
    }
  }

  // 아이템 블록
  for (const cell of shuffleTake(cells('N'), Math.round(cells('N').length * p.itemRatio), rng))
    set(cell, 'I')

  return grid.map((line) => line.join(''))
}

/** 생성된 배치가 유효한지 검증한다. (Task 11의 도달 가능성 검사 재사용) */
export function validateStage(blocks: Block[]): boolean {
  const removable = blocks.filter((b) => b.type !== 'obstacle')
  if (removable.length < 1) return false
  for (const b of blocks) {
    // 배치 영역(열 수·최대 행)과 패들 영역을 침범하지 않아야 한다.
    if (b.y + b.h > BLOCK_AREA_TOP + BLOCK_MAX_ROWS * (BLOCK_HEIGHT + BLOCK_GAP)) return false
    const left = b.move ? b.move.minX : b.x
    const right = b.move ? b.move.maxX + b.w : b.x + b.w
    if (left < 0 || right > GAME_WIDTH) return false
  }
  return findUnreachableBlocks(blocks).length === 0
}

/** Stage n(수작업 범위 이후)의 문자 격자를 생성한다. 같은 n이면 항상 같은 결과. */
export function generateStageGrid(stage: number): string[] {
  const p = getDifficulty(stage)
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const rng = createRng(stage * 7919 + attempt * 104729)
    const grid = buildGrid(stage, p, rng)
    if (validateStage(parseStageGrid(grid))) return grid
  }
  return SAFE_PATTERN
}
