// 키보드(←/→)와 마우스 입력 추적. 마지막으로 입력된 장치가 우선한다.
import { GAME_WIDTH } from './constants.ts'
import type { InputState } from './world.ts'

export class Input {
  readonly state: InputState = {
    device: 'keyboard',
    left: false,
    right: false,
    mouseX: null,
  }

  private canvas: HTMLCanvasElement

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    window.addEventListener('mousemove', this.onMouseMove)
    window.addEventListener('blur', this.onBlur)
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('mousemove', this.onMouseMove)
    window.removeEventListener('blur', this.onBlur)
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    this.state.device = 'keyboard'
    if (e.key === 'ArrowLeft') this.state.left = true
    else this.state.right = true
  }

  private onKeyUp = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') this.state.left = false
    else if (e.key === 'ArrowRight') this.state.right = false
  }

  private onMouseMove = (e: MouseEvent) => {
    const rect = this.canvas.getBoundingClientRect()
    if (rect.width === 0) return
    // 화면 좌표 → 논리 좌표
    // (캔버스 실제 해상도는 DPR에 따라 달라지므로 논리 너비 기준으로 변환한다.)
    this.state.mouseX = (e.clientX - rect.left) * (GAME_WIDTH / rect.width)
    this.state.device = 'mouse'
  }

  // 창 포커스를 잃으면 눌린 키 상태를 초기화해 패들이 계속 움직이는 것을 방지한다.
  private onBlur = () => {
    this.state.left = false
    this.state.right = false
  }
}
