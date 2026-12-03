// localStorage 저장 모듈 (React 비의존)
// 저장 항목: 진행 Stage, 최고 클리어 Stage, 배경음/효과음 ON/OFF

const STORAGE_KEY = 'brick-breaker:save'

export type SoundSettings = {
  bgm: boolean
  sfx: boolean
}

type SaveData = {
  progress: number | null // 이어하기용 진행 Stage. null이면 기록 없음
  best: number // 최고 클리어 Stage. 0이면 기록 없음
  sound: SoundSettings
}

const DEFAULT_SOUND: SoundSettings = { bgm: true, sfx: true }

function defaultData(): SaveData {
  return { progress: null, best: 0, sound: { ...DEFAULT_SOUND } }
}

function isStage(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1
}

// 저장된 값을 읽고, 손상된 항목은 항목별로 기본값으로 복구한다.
function read(): SaveData {
  const data = defaultData()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw === null) return data
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return data
    const obj = parsed as Record<string, unknown>

    if (isStage(obj.progress)) data.progress = obj.progress
    if (isStage(obj.best)) data.best = obj.best

    const sound = obj.sound
    if (typeof sound === 'object' && sound !== null) {
      const s = sound as Record<string, unknown>
      if (typeof s.bgm === 'boolean') data.sound.bgm = s.bgm
      if (typeof s.sfx === 'boolean') data.sound.sfx = s.sfx
    }
  } catch {
    // localStorage 접근 실패 또는 JSON 파싱 실패 → 기본값 사용
  }
  return data
}

function write(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    // 저장 실패(용량 초과, 비공개 모드 등)여도 앱은 계속 동작한다.
  }
}

// ── 진행 Stage (이어하기) ──

/** 저장된 진행 Stage. 기록이 없으면 null. */
export function loadProgress(): number | null {
  return read().progress
}

export function saveProgress(stage: number): void {
  if (!isStage(stage)) return
  const data = read()
  data.progress = stage
  write(data)
}

/** 진행 기록만 삭제한다. 최고 Stage와 사운드 설정은 유지한다. */
export function clearProgress(): void {
  const data = read()
  data.progress = null
  write(data)
}

// ── 최고 클리어 Stage ──

/** 최고 클리어 Stage. 기록이 없으면 0. */
export function loadBestStage(): number {
  return read().best
}

/** 기존 값보다 클 때만 갱신한다. */
export function updateBestStage(stage: number): void {
  if (!isStage(stage)) return
  const data = read()
  if (stage > data.best) {
    data.best = stage
    write(data)
  }
}

// ── 사운드 설정 ──

export function loadSoundSettings(): SoundSettings {
  return read().sound
}

export function saveSoundSettings(settings: SoundSettings): void {
  const data = read()
  data.sound = { bgm: !!settings.bgm, sfx: !!settings.sfx }
  write(data)
}
