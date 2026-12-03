import { useEffect, useRef, useState } from 'react'
import { INITIAL_LIVES } from '../game/constants.ts'
import { GameEngine } from '../game/engine.ts'
import { setBgmScene } from '../audio/index.ts'
import type { HudState, StageResult } from '../game/engine.ts'

type Props = {
  stage: number
  onStageEnd: (result: StageResult) => void
}

export default function GameScreen({ stage, onStageEnd }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<GameEngine | null>(null)
  const [paused, setPaused] = useState(false)
  const [hud, setHud] = useState<HudState | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const engine = new GameEngine(canvas, {
      stage,
      onStageEnd,
      onPauseChange: setPaused,
      onHudChange: setHud,
    })
    engineRef.current = engine
    setBgmScene('game')
    engine.start()
    return () => {
      engine.stop()
      engineRef.current = null
    }
    // 화면 마운트 시 한 번만 엔진을 만든다. (Stage 전환은 App에서 key로 재마운트)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const heartSlots = hud ? Math.max(INITIAL_LIVES, hud.lives) : INITIAL_LIVES

  return (
    <div className="game-wrap">
      <div className="hud">
        <div className="hud-item">Stage {hud?.stage ?? '-'}</div>
        <div className="hud-item">남은 블록 {hud?.remainingBlocks ?? '-'}</div>
        <div className="hud-item hud-lives" aria-label={`목숨 ${hud?.lives ?? 0}개`}>
          {Array.from({ length: heartSlots }, (_, i) => (
            <span
              key={i}
              className={i < (hud?.lives ?? 0) ? 'heart' : 'heart heart-lost'}
            >
              ♥
            </span>
          ))}
        </div>
        <div className="hud-effects">
          {hud && hud.expandSeconds > 0 && <span>확장 {hud.expandSeconds}s</span>}
          {hud && hud.slowSeconds > 0 && <span>슬로우 {hud.slowSeconds}s</span>}
        </div>
        <div className="hud-buttons">
          <button
            type="button"
            className="hud-button"
            onClick={() => engineRef.current?.togglePause()}
          >
            {paused ? '계속하기' : '일시정지'}
          </button>
          <button
            type="button"
            className="hud-button"
            onClick={() => engineRef.current?.restart()}
          >
            재시작
          </button>
        </div>
      </div>

      <div className="canvas-area">
        <canvas ref={canvasRef} className="game-canvas" />
        {paused && (
          <div className="pause-overlay">
            <div className="pause-title">일시정지</div>
            <button
              type="button"
              className="hud-button btn-lg"
              onClick={() => engineRef.current?.togglePause()}
            >
              계속하기
            </button>
            <button
              type="button"
              className="hud-button btn-lg"
              onClick={() => engineRef.current?.restart()}
            >
              재시작
            </button>
          </div>
        )}
      </div>

      {/* [개발용] 개발 서버(npm run dev)에서만 보인다. 프로덕션 빌드에는 표시되지 않는다. */}
      {import.meta.env.DEV && (
        <button
          type="button"
          className="temp-button"
          onClick={() => engineRef.current?.debugClearBlocks()}
        >
          [개발용] 블록 모두 제거
        </button>
      )}
    </div>
  )
}
