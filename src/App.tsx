import { useState } from 'react'
import type { StageResult } from './game/engine.ts'
import { saveProgress, updateBestStage } from './storage/index.ts'
import TitleScreen from './screens/TitleScreen'
import GameScreen from './screens/GameScreen'
import ResultScreen from './screens/ResultScreen'

type Screen = 'title' | 'game' | 'result'

function App() {
  const [screen, setScreen] = useState<Screen>('title')
  const [stage, setStage] = useState(1)
  // 같은 Stage를 다시 시작할 때 GameScreen을 새로 마운트하기 위한 key
  const [runId, setRunId] = useState(0)
  const [result, setResult] = useState<StageResult | null>(null)

  const startStage = (next: number) => {
    setStage(next)
    setRunId((id) => id + 1)
    setScreen('game')
  }

  const handleStageEnd = (r: StageResult) => {
    if (r.outcome === 'clear') {
      // Stage 클리어 시 최고 Stage 갱신 + 다음 Stage를 진행 상황으로 자동 저장
      updateBestStage(r.stage)
      saveProgress(r.stage + 1)
    }
    setResult(r)
    setScreen('result')
  }

  if (screen === 'game') {
    return <GameScreen key={runId} stage={stage} onStageEnd={handleStageEnd} />
  }
  if (screen === 'result' && result) {
    return (
      <ResultScreen
        result={result}
        onNextStage={() => startStage(result.stage + 1)}
        onRetry={() => startStage(result.stage)}
        onBackToTitle={() => setScreen('title')}
      />
    )
  }
  return <TitleScreen onStart={startStage} />
}

export default App
