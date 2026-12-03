// Stage 클리어 가능성(도달 가능성) 검사. Task 14의 생성 Stage 검증과 공유한다.
import { BLOCK_COLS, BLOCK_MAX_ROWS, blockCell } from '../blocks.ts'
import type { Block } from '../blocks.ts'

/**
 * 제거 가능한 블록 중 공이 도달할 수 없는 블록을 반환한다. (빈 배열이면 클리어 가능)
 *
 * 모델: 배치 영역 바깥(위·좌·우·아래)은 공이 다닐 수 있는 열린 공간이다.
 * 장애물은 영구히 막고, 나머지 블록은 공이 도달하면 언젠가 제거되어 길이 열린다.
 * 따라서 "장애물이 아닌 칸"을 4방향으로 따라 바깥 열린 공간과 이어지면 도달 가능하다.
 * (칸 사이 간격은 공 지름보다 좁아 대각선 이동은 불가능하다.)
 */
export function findUnreachableBlocks(blocks: Block[]): Block[] {
  const rows = BLOCK_MAX_ROWS
  const cols = BLOCK_COLS
  const key = (c: number, r: number) => r * cols + c
  const obstacle = new Set<number>()
  for (const b of blocks) {
    if (b.type !== 'obstacle') continue
    const { col, row } = blockCell(b)
    obstacle.add(key(col, row))
  }

  // 영역 가장자리의 장애물이 아닌 칸에서 시작해 장애물이 아닌 칸을 따라 번진다.
  const seen = new Set<number>()
  const queue: [number, number][] = []
  const push = (c: number, r: number) => {
    if (c < 0 || c >= cols || r < 0 || r >= rows) return
    const k = key(c, r)
    if (obstacle.has(k) || seen.has(k)) return
    seen.add(k)
    queue.push([c, r])
  }
  for (let c = 0; c < cols; c++) {
    push(c, 0)
    push(c, rows - 1)
  }
  for (let r = 0; r < rows; r++) {
    push(0, r)
    push(cols - 1, r)
  }
  while (queue.length > 0) {
    const [c, r] = queue.shift()!
    push(c + 1, r)
    push(c - 1, r)
    push(c, r + 1)
    push(c, r - 1)
  }

  return blocks.filter((b) => {
    if (b.type === 'obstacle') return false
    const { col, row } = blockCell(b)
    return !seen.has(key(col, row))
  })
}
