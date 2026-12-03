import { GAME_HEIGHT, GAME_WIDTH } from './constants.ts'
import type { Block } from './blocks.ts'
import type { Item, ItemType } from './items.ts'
import type { World } from './world.ts'

export function render(ctx: CanvasRenderingContext2D, world: World): void {
  ctx.fillStyle = '#151833'
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT)

  const { paddle, balls, blocks } = world

  for (const b of blocks) drawBlock(ctx, b)

  ctx.fillStyle = '#4fc3f7'
  ctx.fillRect(
    paddle.x - paddle.width / 2,
    paddle.y,
    paddle.width,
    paddle.height,
  )

  // 파티클: 작고 반투명하게 그려 공/블록을 가리지 않는다.
  for (const p of world.particles) {
    ctx.globalAlpha = 0.7 * (p.life / p.maxLife)
    ctx.fillStyle = p.color
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size)
  }
  ctx.globalAlpha = 1

  for (const item of world.items) drawItem(ctx, item)

  ctx.fillStyle = '#ffffff'
  for (const ball of balls) {
    ctx.beginPath()
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2)
    ctx.fill()
  }

  if (world.phase === 'countdown') {
    drawCenterText(ctx, String(Math.ceil(world.countdown)), 96, GAME_HEIGHT / 2 + 40)
  }
}

function drawCenterText(
  ctx: CanvasRenderingContext2D,
  text: string,
  size: number,
  y: number,
): void {
  ctx.fillStyle = '#ffffff'
  ctx.font = `bold ${size}px sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, GAME_WIDTH / 2, y)
}

const ITEM_STYLE: Record<ItemType, { color: string; label: string }> = {
  expand: { color: '#26c6da', label: '확장' },
  multiball: { color: '#ab47bc', label: '멀티' },
  slow: { color: '#7e57c2', label: '슬로' },
  heart: { color: '#ef5350', label: '♥' },
}

function drawItem(ctx: CanvasRenderingContext2D, item: Item): void {
  const { color, label } = ITEM_STYLE[item.type]
  ctx.fillStyle = color
  ctx.fillRect(item.x - item.w / 2, item.y - item.h / 2, item.w, item.h)
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 1
  ctx.strokeRect(item.x - item.w / 2, item.y - item.h / 2, item.w, item.h)
  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 12px sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(label, item.x, item.y + 1)
}

function drawBlock(ctx: CanvasRenderingContext2D, b: Block): void {
  ctx.fillStyle = b.color
  ctx.fillRect(b.x, b.y, b.w, b.h)

  if (b.move) {
    // 움직이는 블록 표시: 좌우 화살표
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)'
    ctx.font = 'bold 14px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('◀ ▶', b.x + b.w / 2, b.y + b.h / 2 + 1)
  }

  if (b.type === 'strong') {
    // 남은 hp 개수만큼 흰 테두리를 안쪽으로 겹쳐 그려 상태를 구분한다.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)'
    ctx.lineWidth = 2
    for (let i = 0; i < b.hp; i++) {
      const inset = 2 + i * 4
      ctx.strokeRect(b.x + inset, b.y + inset, b.w - inset * 2, b.h - inset * 2)
    }
  } else if (b.type === 'obstacle') {
    ctx.strokeStyle = '#3c4048'
    ctx.lineWidth = 2
    ctx.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2)
    ctx.beginPath()
    ctx.moveTo(b.x + 4, b.y + b.h - 4)
    ctx.lineTo(b.x + b.w - 4, b.y + 4)
    ctx.stroke()
  }
}
