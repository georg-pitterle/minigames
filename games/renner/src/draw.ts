import type { Renderer } from '@walker/core'
import { metrics, type RunState } from './logic'

export function drawWorld(g: Renderer, state: RunState): void {
  const m = metrics({ width: g.width, height: g.height })

  g.clear('#bfe3ff')
  g.rect(0, m.groundY, g.width, g.height - m.groundY, '#7bc267')
  g.rect(
    m.runnerX - m.runnerWidth / 2,
    m.groundY - m.runnerHeight - state.runner.y,
    m.runnerWidth,
    m.runnerHeight,
    '#3b82f6',
  )
}
