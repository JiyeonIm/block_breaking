import { useEffect, useState } from 'react'
import {
  clearProgress,
  loadBestStage,
  loadProgress,
  loadSoundSettings,
} from '../storage/index.ts'
import { setBgmEnabled, setBgmScene, setSfxEnabled } from '../audio/index.ts'

type Props = {
  /** 선택한 Stage로 게임 화면에 진입한다. */
  onStart: (stage: number) => void
}

type Modal = 'none' | 'confirmNew' | 'howTo'

export default function TitleScreen({ onStart }: Props) {
  // 타이틀이 마운트될 때(앱 시작/타이틀 복귀) 저장소 값을 읽는다.
  const [progress] = useState(() => loadProgress())
  const [best] = useState(() => loadBestStage())
  const [sound, setSound] = useState(() => loadSoundSettings())
  const [modal, setModal] = useState<Modal>('none')

  useEffect(() => {
    setBgmScene('title')
  }, [])

  const handleNewGame = () => {
    if (progress !== null) {
      setModal('confirmNew')
      return
    }
    onStart(1)
  }

  const confirmNewGame = () => {
    clearProgress() // 최고 Stage와 사운드 설정은 유지된다.
    onStart(1)
  }

  const toggleSound = (key: 'bgm' | 'sfx') => {
    const next = { ...sound, [key]: !sound[key] }
    setSound(next)
    // 저장도 사운드 매니저가 함께 처리한다.
    if (key === 'bgm') setBgmEnabled(next.bgm)
    else setSfxEnabled(next.sfx)
  }

  return (
    <div className="screen">
      <h1>블록 깨기</h1>
      <p>최고 Stage: {best > 0 ? best : '-'}</p>

      <button type="button" onClick={handleNewGame}>
        새 게임 시작
      </button>
      <button
        type="button"
        disabled={progress === null}
        onClick={() => progress !== null && onStart(progress)}
      >
        이어하기{progress !== null ? ` (Stage ${progress})` : ''}
      </button>
      <button type="button" onClick={() => setModal('howTo')}>
        게임 방법 안내
      </button>

      <div className="sound-toggles">
        <button type="button" onClick={() => toggleSound('bgm')}>
          배경음 {sound.bgm ? 'ON' : 'OFF'}
        </button>
        <button type="button" onClick={() => toggleSound('sfx')}>
          효과음 {sound.sfx ? 'ON' : 'OFF'}
        </button>
      </div>

      {modal === 'confirmNew' && (
        <div className="modal-overlay">
          <div className="modal">
            <p>기존 진행이 삭제됩니다. 새 게임을 시작할까요?</p>
            <div className="modal-buttons">
              <button type="button" onClick={confirmNewGame}>
                확인
              </button>
              <button type="button" onClick={() => setModal('none')}>
                취소
              </button>
            </div>
          </div>
        </div>
      )}

      {modal === 'howTo' && (
        <div className="modal-overlay">
          <div className="modal modal-howto">
            <h2>게임 방법</h2>
            <ul>
              <li>조작: 방향키(← →) 또는 마우스로 패들을 움직입니다.</li>
              <li>공이 패들에 맞아 튕기며 블록을 제거합니다. 시작·목숨 차감 후에는 3초 카운트다운 뒤 공이 자동 발사됩니다.</li>
              <li>제거할 수 있는 블록을 모두 없애면 Stage 클리어, 다음 Stage로 넘어갑니다. 회색 장애물은 제거되지 않습니다.</li>
              <li>화면의 모든 공을 놓치면 목숨이 1개 줄고, 목숨이 0개가 되면 Stage 실패입니다. 기본 목숨은 3개(최대 5개)입니다.</li>
              <li>Esc 키로 일시정지할 수 있습니다.</li>
              <li>
                아이템(블록 제거 시 낙하, 패들로 받아야 획득): 패들 확장, 멀티볼, 슬로우, 하트(목숨 +1)
              </li>
            </ul>
            <button type="button" onClick={() => setModal('none')}>
              닫기
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
