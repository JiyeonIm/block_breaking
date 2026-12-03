import { loadSoundSettings, saveSoundSettings } from '../storage/index.ts'

/**
 * 사운드 매니저. 외부 에셋 없이 Web Audio로 배경음/효과음을 합성한다.
 * - 배경음/효과음 ON/OFF만 제공하며 볼륨 조절은 없다. (설정은 localStorage에 저장)
 * - 브라우저 자동재생 정책 때문에 첫 사용자 입력(클릭/키 입력) 이후에 AudioContext를 만든다.
 */

export type BgmScene = 'title' | 'game' | 'none'
export type SfxName = 'blockBreak' | 'ballHit' | 'itemGet' | 'stageClear' | 'gameOver'

// ---- 상태 ----
let ctx: AudioContext | null = null
let settings = loadSoundSettings()
let scene: BgmScene = 'none'
let bgm: { gain: GainNode; timer: number } | null = null
let activeSfx = 0

// ---- 고정 게인 (효과음 간 음량 차이를 내부에서 맞춘다) ----
const BGM_LEVEL = 0.07
const SFX_GAIN: Record<SfxName, number> = {
  blockBreak: 0.12,
  ballHit: 0.14,
  itemGet: 0.12,
  stageClear: 0.12,
  gameOver: 0.12,
}

// 피로감 방지: 같은 효과음의 최소 재생 간격(ms)과 전체 동시 재생 수 제한
const SFX_MIN_INTERVAL: Record<SfxName, number> = {
  blockBreak: 50,
  ballHit: 80,
  itemGet: 100,
  stageClear: 500,
  gameOver: 500,
}
const MAX_CONCURRENT_SFX = 4
const lastPlayed: Partial<Record<SfxName, number>> = {}

// ---- 배경음 악보 (8분음표 단위 스텝, 0 = 쉼표) ----
type Track = {
  bpm: number
  wave: OscillatorType
  melody: number[]
  bass: number[] // melody와 같은 길이
}

const N = {
  C2: 65.41, F2: 87.31, G2: 98.0, A2: 110.0, C3: 130.81, E3: 164.81,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25,
}

const TRACKS: Record<'title' | 'game', Track> = {
  // 타이틀: 느긋한 아르페지오 (C - Am - F - G)
  title: {
    bpm: 96,
    wave: 'triangle',
    melody: [
      N.C4, N.E4, N.G4, N.E4, N.C4, N.E4, N.G4, N.C5,
      N.A4, N.C5, N.E5, N.C5, N.A4, N.C5, N.E4, N.C5,
      N.F4, N.A4, N.C5, N.A4, N.F4, N.A4, N.C5, N.A4,
      N.G4, N.B4, N.D5, N.B4, N.G4, N.B4, N.D5, N.B4,
    ],
    bass: [
      N.C3, 0, 0, 0, N.C3, 0, 0, 0,
      N.A2, 0, 0, 0, N.A2, 0, 0, 0,
      N.F2, 0, 0, 0, N.F2, 0, 0, 0,
      N.G2, 0, 0, 0, N.G2, 0, 0, 0,
    ],
  },
  // 게임: 빠른 템포의 펄스 멜로디 (Am - F - C - G)
  game: {
    bpm: 150,
    wave: 'square',
    melody: [
      N.A4, 0, N.C5, N.A4, N.E5, 0, N.C5, N.A4,
      N.F4, 0, N.A4, N.F4, N.C5, 0, N.A4, N.F4,
      N.G4, 0, N.C5, N.G4, N.E5, 0, N.C5, N.G4,
      N.G4, 0, N.B4, N.G4, N.D5, 0, N.B4, N.D5,
    ],
    bass: [
      N.A2, 0, N.A2, 0, N.A2, 0, N.A2, 0,
      N.F2, 0, N.F2, 0, N.F2, 0, N.F2, 0,
      N.C3, 0, N.C3, 0, N.C3, 0, N.C3, 0,
      N.G2, 0, N.G2, 0, N.G2, 0, N.G2, 0,
    ],
  },
}

// ---- 저수준 헬퍼 ----
function tone(
  c: AudioContext,
  dest: AudioNode,
  freq: number,
  start: number,
  dur: number,
  type: OscillatorType,
  vol: number,
  freqEnd?: number,
): void {
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, start)
  if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, start + dur)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(vol, start + 0.005)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)
  osc.connect(gain).connect(dest)
  osc.start(start)
  osc.stop(start + dur + 0.02)
}

// ---- 배경음 ----
function stopBgm(): void {
  if (!bgm) return
  window.clearInterval(bgm.timer)
  bgm.gain.disconnect() // 이미 예약된 음도 즉시 끊는다.
  bgm = null
}

function startBgm(): void {
  stopBgm()
  if (!ctx || !settings.bgm || scene === 'none') return
  const c = ctx
  const track = TRACKS[scene]
  const gain = c.createGain()
  gain.gain.value = BGM_LEVEL
  gain.connect(c.destination)

  const stepDur = 60 / track.bpm / 2
  let step = 0
  let next = c.currentTime + 0.05

  const schedule = () => {
    // 약 0.3초 앞까지 미리 예약한다.
    while (next < c.currentTime + 0.3) {
      const i = step % track.melody.length
      const m = track.melody[i]
      const b = track.bass[i]
      if (m) tone(c, gain, m, next, stepDur * 0.9, track.wave, 0.5)
      if (b) tone(c, gain, b, next, stepDur * 3.5, 'triangle', 0.8)
      next += stepDur
      step += 1
    }
  }
  schedule()
  bgm = { gain, timer: window.setInterval(schedule, 100) }
}

// ---- 효과음 ----
function playSfxSound(c: AudioContext, name: SfxName): void {
  const t = c.currentTime
  const out = c.createGain()
  out.gain.value = SFX_GAIN[name]
  out.connect(c.destination)
  let length = 0.2

  switch (name) {
    case 'blockBreak': // 밝고 짧은 하강 "퐁"
      tone(c, out, 880, t, 0.09, 'square', 1, 440)
      length = 0.12
      break
    case 'ballHit': // 낮고 둔탁한 "툭"
      tone(c, out, 200, t, 0.07, 'triangle', 1, 110)
      length = 0.1
      break
    case 'itemGet': // 상승 아르페지오
      tone(c, out, N.C5, t, 0.08, 'sine', 1)
      tone(c, out, N.E5, t + 0.07, 0.08, 'sine', 1)
      tone(c, out, N.E5 * 1.5, t + 0.14, 0.14, 'sine', 1)
      length = 0.32
      break
    case 'stageClear': // 상승 팡파르
      ;[N.C5, N.E5, N.E5 * 1.2, N.C5 * 2].forEach((f, i) =>
        tone(c, out, f, t + i * 0.12, i === 3 ? 0.4 : 0.14, 'square', 0.8),
      )
      length = 0.9
      break
    case 'gameOver': // 하강
      ;[N.G4, N.E4, N.C4, N.C4 / 2].forEach((f, i) =>
        tone(c, out, f, t + i * 0.18, i === 3 ? 0.5 : 0.2, 'sawtooth', 0.7),
      )
      length = 1.0
      break
  }

  activeSfx += 1
  window.setTimeout(() => {
    activeSfx -= 1
    out.disconnect()
  }, length * 1000 + 100)
}

// ---- 공개 API ----
function unlock(): void {
  if (ctx) return
  try {
    ctx = new AudioContext()
  } catch {
    return
  }
  void ctx.resume()
  startBgm()
}

if (typeof window !== 'undefined') {
  const events = ['pointerdown', 'keydown'] as const
  const handler = () => {
    unlock()
    events.forEach((e) => window.removeEventListener(e, handler))
  }
  events.forEach((e) => window.addEventListener(e, handler))
}

/** 현재 화면에 맞는 배경음으로 교체한다. 'none'이면 정지. */
export function setBgmScene(next: BgmScene): void {
  if (scene === next) return
  scene = next
  startBgm() // ctx가 아직 없으면(첫 입력 전) 아무 것도 하지 않는다.
}

export function setBgmEnabled(enabled: boolean): void {
  settings = { ...settings, bgm: enabled }
  saveSoundSettings(settings)
  if (enabled) startBgm()
  else stopBgm()
}

export function setSfxEnabled(enabled: boolean): void {
  settings = { ...settings, sfx: enabled }
  saveSoundSettings(settings)
}

export function playSfx(name: SfxName): void {
  if (!ctx || !settings.sfx || ctx.state !== 'running') return
  const now = performance.now()
  if (now - (lastPlayed[name] ?? -Infinity) < SFX_MIN_INTERVAL[name]) return
  if (activeSfx >= MAX_CONCURRENT_SFX) return
  lastPlayed[name] = now
  playSfxSound(ctx, name)
}
