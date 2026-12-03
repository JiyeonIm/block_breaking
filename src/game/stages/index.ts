import type { Block } from '../blocks.ts'
import { generateStageGrid } from './generator.ts'
import { HANDCRAFTED_STAGES } from './handcrafted.ts'
import { parseStageGrid } from './parse.ts'

export { parseStageGrid } from './parse.ts'

/**
 * Stage n의 초기 블록 배치를 반환한다. 같은 n이면 항상 같은 배치를 새 객체로 반환한다.
 * 수작업 범위(1~5)는 직접 설계한 배치, 이후는 규칙 기반 생성기가 만든다.
 */
export function loadStage(n: number): Block[] {
  if (n > HANDCRAFTED_STAGES.length) return parseStageGrid(generateStageGrid(n))
  return parseStageGrid(HANDCRAFTED_STAGES[Math.max(n, 1) - 1])
}
