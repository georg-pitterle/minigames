import type { Renderer } from '@walker/core'
import { metrics, type RunState } from './logic'

export function drawWorld(g: Renderer, state: RunState): void {
  const m = metrics({ width: g.width, height: g.height })

  g.clear('#bfe3ff')
  g.rect(0, m.groundY, g.width, g.height - m.groundY, '#7bc267')
  for (const item of state.obstacles) {
    const color = item.kind === 'stein' ? '#8d97a3' : '#9a6b3f'
    g.rect(item.x, m.groundY - item.height, item.width, item.height, color)
  }

  for (const item of state.pickups) {
    const color = item.kind === 'stern' ? '#f5c211' : '#e5484d'
    g.rect(
      item.x - item.radius,
      m.groundY - item.y - item.radius,
      item.radius * 2,
      item.radius * 2,
      color,
    )
  }

  g.rect(
    m.runnerX - m.runnerWidth / 2,
    m.groundY - m.runnerHeight - state.runner.y,
    m.runnerWidth,
    m.runnerHeight,
    '#3b82f6',
  )
}
