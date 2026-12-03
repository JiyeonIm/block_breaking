// Stage별 난이도 파라미터 (순수 함수). 모든 수치는 DIFFICULTY_CONFIG 한 곳에서 조정한다.

export const DIFFICULTY_CONFIG = {
  ballSpeed: { start: 360, perStage: 11.76, max: 600 }, // px/s
  paddleWidth: { start: 100, perStage: -3, min: 50 }, // px
  blockCount: { start: 30, perStage: 3, max: 70 }, // 생성 Stage의 목표 블록 수
  strongRatio: { start: 0, perStage: 0.04, max: 0.4 }, // 생성 Stage의 강화 블록 비율
  complexity: { stagesPerLevel: 5, maxLevel: 4 }, // 패턴 복잡도 레벨
  // 생성 Stage의 특수 블록 비율. fromStage 이후 Stage마다 perStage씩 증가한다.
  obstacleRatio: { fromStage: 5, perStage: 0.01, max: 0.12 }, // 전체 블록 수 대비 장애물
  movingRatio: { fromStage: 5, perStage: 0.04, max: 0.25 }, // 일반 블록 중 이동 블록
  itemRatio: 0.1, // 일반 블록 중 아이템 블록
}

export type DifficultyParams = {
  ballSpeed: number
  paddleWidth: number
  blockCount: number
  strongRatio: number
  complexity: number
  obstacleRatio: number
  movingRatio: number
  itemRatio: number
}

function ramp(
  stage: number,
  c: { start: number; perStage: number },
  min: number,
  max: number,
): number {
  const v = c.start + c.perStage * (Math.max(stage, 1) - 1)
  return Math.min(max, Math.max(min, v))
}

export function ballSpeed(stage: number): number {
  const c = DIFFICULTY_CONFIG.ballSpeed
  return ramp(stage, c, c.start, c.max)
}

export function paddleWidth(stage: number): number {
  const c = DIFFICULTY_CONFIG.paddleWidth
  return ramp(stage, c, c.min, c.start)
}

export function blockCount(stage: number): number {
  const c = DIFFICULTY_CONFIG.blockCount
  return Math.round(ramp(stage, c, c.start, c.max))
}

export function strongBlockRatio(stage: number): number {
  const c = DIFFICULTY_CONFIG.strongRatio
  return ramp(stage, c, c.start, c.max)
}

export function patternComplexity(stage: number): number {
  const c = DIFFICULTY_CONFIG.complexity
  return Math.min(c.maxLevel, Math.floor((Math.max(stage, 1) - 1) / c.stagesPerLevel))
}

function ratioFrom(
  stage: number,
  c: { fromStage: number; perStage: number; max: number },
): number {
  return Math.min(c.max, Math.max(0, c.perStage * (stage - c.fromStage)))
}

export function obstacleRatio(stage: number): number {
  return ratioFrom(stage, DIFFICULTY_CONFIG.obstacleRatio)
}

export function movingBlockRatio(stage: number): number {
  return ratioFrom(stage, DIFFICULTY_CONFIG.movingRatio)
}

export function getDifficulty(stage: number): DifficultyParams {
  return {
    ballSpeed: ballSpeed(stage),
    paddleWidth: paddleWidth(stage),
    blockCount: blockCount(stage),
    strongRatio: strongBlockRatio(stage),
    complexity: patternComplexity(stage),
    obstacleRatio: obstacleRatio(stage),
    movingRatio: movingBlockRatio(stage),
    itemRatio: DIFFICULTY_CONFIG.itemRatio,
  }
}
