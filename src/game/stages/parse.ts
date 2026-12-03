import { createBlock } from '../blocks.ts'
import type { Block } from '../blocks.ts'

/** 움직이는 블록이 좌우로 이동할 수 있는 최대 빈 칸 수 */
const MAX_MOVE_CELLS = 2

/**
 * 문자 격자를 Block[]으로 변환한다.
 * 'M'(움직이는 일반 블록)은 같은 행의 좌우 빈 칸('.')을 왕복한다. 이웃 블록·다른 이동 블록과
 * 겹치지 않도록 다른 문자나 이미 다른 이동 블록이 차지한 칸에서 멈추고, 최대 2칸까지만 간다.
 */
export function parseStageGrid(grid: string[]): Block[] {
  const blocks: Block[] = []
  grid.forEach((line, row) => {
    const claimed = new Set<number>() // 이동 블록이 차지한 빈 칸
    const free = (c: number) => line[c] === '.' && !claimed.has(c)
    for (let col = 0; col < line.length; col++) {
      switch (line[col]) {
        case 'N':
          blocks.push(createBlock(col, row, 'normal'))
          break
        case 'I':
          blocks.push(createBlock(col, row, 'normal', { hasItem: true }))
          break
        case 'S':
          blocks.push(createBlock(col, row, 'strong'))
          break
        case 'X':
          blocks.push(createBlock(col, row, 'obstacle'))
          break
        case 'M': {
          let left = 0
          while (left < MAX_MOVE_CELLS && free(col - left - 1)) left++
          let right = 0
          while (right < MAX_MOVE_CELLS && free(col + right + 1)) right++
          for (let i = 1; i <= left; i++) claimed.add(col - i)
          for (let i = 1; i <= right; i++) claimed.add(col + i)
          blocks.push(createBlock(col, row, 'normal', { moveCells: { left, right } }))
          break
        }
        // '.'는 빈칸
      }
    }
  })
  return blocks
}
