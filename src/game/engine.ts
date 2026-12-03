import { GAME_HEIGHT, GAME_WIDTH, MAX_FRAME_DT } from './constants.ts'
import { Input } from './input.ts'
import { render } from './renderer.ts'
import { countRemovableBlocks } from './blocks.ts'
import { createWorld, updateWorld } from './world.ts'
import { playSfx } from '../audio/index.ts'
import type { Phase, World } from './world.ts'

/** HUD 표시용 게임 상태. 값이 바뀔 때만 React로 전달된다. */
export type HudState = {
  stage: number
  lives: number
  remainingBlocks: number // 제거 가능한 블록만 (장애물 제외)
  phase: Phase
  /** 활성 효과의 남은 시간(올림, 초). 0이면 비활성. */
  expandSeconds: number
  slowSeconds: number
}

/** Stage 종료(클리어/실패) 결과. 결과 페이지에 전달된다. */
export type StageResult = {
  outcome: 'clear' | 'failed'
  stage: number
  removedBlocks: number
}

type EngineOptions = {
  /** 현재 Stage 번호 (기본 1). Stage 진행은 Task 7에서 연결한다. */
  stage?: number
  /** HUD 값(Stage/목숨/남은 블록/상태)이 바뀔 때 호출된다. */
  onHudChange?: (hud: HudState) => void
  /** Stage가 클리어 또는 실패로 끝났을 때 한 번 호출된다. */
  onStageEnd?: (result: StageResult) => void
  /** 일시정지 상태가 바뀔 때 호출된다. (React UI 동기화용) */
  onPauseChange?: (paused: boolean) => void
}

/** requestAnimationFrame 기반 게임 루프. React는 start/stop과 제어 메서드만 호출한다. */
export class GameEngine {
  private ctx: CanvasRenderingContext2D
  private input: Input
  private world: World
  private paused = false
  private rafId = 0
  private lastTime = 0
  private onPauseChange?: (paused: boolean) => void
  private onHudChange?: (hud: HudState) => void
  private onStageEnd?: (result: StageResult) => void
  private ended = false
  private stage: number
  private lastHud: HudState | null = null

  constructor(canvas: HTMLCanvasElement, options: EngineOptions = {}) {
    // 고해상도(DPR) 화면에서도 선명하도록 실제 해상도를 키우고, 그리기는 논리 좌표(800×600)를 그대로 쓴다.
    const dpr = Math.max(1, window.devicePixelRatio || 1)
    canvas.width = Math.round(GAME_WIDTH * dpr)
    canvas.height = Math.round(GAME_HEIGHT * dpr)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas 2D context를 생성할 수 없습니다.')
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    this.ctx = ctx
    this.input = new Input(canvas)
    this.onPauseChange = options.onPauseChange
    this.onHudChange = options.onHudChange
    this.onStageEnd = options.onStageEnd
    this.stage = options.stage ?? 1
    this.world = createWorld(this.stage)
    window.addEventListener('keydown', this.onKeyDown)
  }

  start(): void {
    this.lastTime = performance.now()
    this.emitHud()
    this.rafId = requestAnimationFrame(this.frame)
  }

  stop(): void {
    cancelAnimationFrame(this.rafId)
    this.input.destroy()
    window.removeEventListener('keydown', this.onKeyDown)
  }

  /** 일시정지/재개 토글. Stage가 끝난 상태(클리어/실패)에서는 동작하지 않는다. */
  togglePause(): void {
    if (this.ended) return
    this.setPaused(!this.paused)
  }

  /** 현재 Stage를 초기 상태(목숨 3개, 블록 배치 원복)로 처음부터 다시 시작한다. */
  restart(): void {
    this.world = createWorld(this.stage)
    this.ended = false
    this.emitHud()
    this.setPaused(false)
  }

  /** [개발용] 제거 가능한 블록을 모두 제거하고 Stage 클리어 처리한다. 장애물은 남긴다. */
  debugClearBlocks(): void {
    if (this.ended) return
    const before = this.world.blocks.length
    this.world.blocks = this.world.blocks.filter((b) => b.type === 'obstacle')
    this.world.removedBlocks += before - this.world.blocks.length
    this.world.phase = 'stageClear'
  }

  private setPaused(paused: boolean): void {
    if (this.paused === paused) return
    this.paused = paused
    this.onPauseChange?.(paused)
  }

  /** HUD 값이 이전 전달값과 다를 때만 콜백을 호출한다. (매 프레임 setState 방지) */
  private emitHud(): void {
    const hud: HudState = {
      stage: this.stage,
      lives: this.world.lives,
      remainingBlocks: countRemovableBlocks(this.world.blocks),
      phase: this.world.phase,
      expandSeconds: Math.ceil(this.world.effects.expand),
      slowSeconds: Math.ceil(this.world.effects.slow),
    }
    const last = this.lastHud
    if (
      last &&
      last.stage === hud.stage &&
      last.lives === hud.lives &&
      last.remainingBlocks === hud.remainingBlocks &&
      last.phase === hud.phase &&
      last.expandSeconds === hud.expandSeconds &&
      last.slowSeconds === hud.slowSeconds
    )
      return
    this.lastHud = hud
    this.onHudChange?.(hud)
  }

  private checkStageEnd(): void {
    if (this.ended) return
    const { phase, removedBlocks } = this.world
    if (phase !== 'stageClear' && phase !== 'stageFailed') return
    this.ended = true
    playSfx(phase === 'stageClear' ? 'stageClear' : 'gameOver')
    this.onStageEnd?.({
      outcome: phase === 'stageClear' ? 'clear' : 'failed',
      stage: this.stage,
      removedBlocks,
    })
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && !e.repeat) this.togglePause()
  }

  private frame = (time: number) => {
    const dt = Math.min((time - this.lastTime) / 1000, MAX_FRAME_DT)
    this.lastTime = time
    // 일시정지 중에는 갱신하지 않아 카운트다운·공 이동 등 모든 시간이 멈춘다.
    if (!this.paused) updateWorld(this.world, dt, this.input.state)
    for (const e of this.world.events) playSfx(e)
    this.world.events.length = 0
    this.emitHud()
    this.checkStageEnd()
    render(this.ctx, this.world)
    this.rafId = requestAnimationFrame(this.frame)
  }
}
