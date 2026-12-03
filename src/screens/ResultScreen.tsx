import { useEffect } from 'react'
import type { StageResult } from '../game/engine.ts'
import { setBgmScene } from '../audio/index.ts'

type Props = {
  result: StageResult
  onNextStage: () => void
  onRetry: () => void
  onBackToTitle: () => void
}

export default function ResultScreen({
  result,
  onNextStage,
  onRetry,
  onBackToTitle,
}: Props) {
  const cleared = result.outcome === 'clear'

  // 결과 페이지에서는 배경음을 멈추고 클리어/게임 오버 효과음만 재생한다.
  useEffect(() => {
    setBgmScene('none')
  }, [])

  return (
    <div className="screen">
      <h1>
        Stage {result.stage} {cleared ? '클리어!' : '실패'}
      </h1>
      <p>{cleared ? '성공' : '실패'}</p>
      <p>제거한 블록: {result.removedBlocks}개</p>
      {cleared ? (
        <button type="button" onClick={onNextStage}>
          다음 Stage로 넘어가기
        </button>
      ) : (
        <button type="button" onClick={onRetry}>
          같은 Stage 재도전
        </button>
      )}
      <button type="button" onClick={onBackToTitle}>
        타이틀 페이지로 이동
      </button>
    </div>
  )
}
