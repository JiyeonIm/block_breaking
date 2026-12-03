// 블록 제거 파티클 (DOM/React 비의존). 짧고 작게, 플레이를 가리지 않도록 제한한다.
import type { Block } from './blocks.ts'

export type Particle = {
  x: number
  y: number
  vx: number
  vy: number
  life: number // 남은 수명(초)
  maxLife: number
  size: number
  color: string
}

const PARTICLES_PER_BLOCK = 8
const PARTICLE_LIFE_MIN = 0.3
const PARTICLE_LIFE_MAX = 0.5
const PARTICLE_SPEED_MIN = 40
const PARTICLE_SPEED_MAX = 140
const PARTICLE_SIZE = 3
const MAX_PARTICLES = 200 // 연속으로 많이 깨도 개수를 제한해 성능을 지킨다.

/** 제거된 블록 위치에서 블록 색상의 입자를 흩뿌린다. */
export function spawnBlockParticles(particles: Particle[], block: Block): void {
  const cx = block.x + block.w / 2
  const cy = block.y + block.h / 2
  for (let i = 0; i < PARTICLES_PER_BLOCK; i++) {
    if (particles.length >= MAX_PARTICLES) return
    const angle = Math.random() * Math.PI * 2
    const speed = PARTICLE_SPEED_MIN + Math.random() * (PARTICLE_SPEED_MAX - PARTICLE_SPEED_MIN)
    const life = PARTICLE_LIFE_MIN + Math.random() * (PARTICLE_LIFE_MAX - PARTICLE_LIFE_MIN)
    particles.push({
      x: cx + (Math.random() - 0.5) * block.w * 0.6,
      y: cy + (Math.random() - 0.5) * block.h * 0.6,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life,
      maxLife: life,
      size: PARTICLE_SIZE,
      color: block.color,
    })
  }
}

/** 파티클을 이동시키고 수명이 끝난 것은 제거한다. */
export function updateParticles(particles: Particle[], dt: number): void {
  let w = 0
  for (const p of particles) {
    p.life -= dt
    if (p.life <= 0) continue
    p.x += p.vx * dt
    p.y += p.vy * dt
    particles[w++] = p
  }
  particles.length = w
}
