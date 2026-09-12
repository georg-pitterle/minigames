export type StepResult = { steps: number; remainder: number }

/**
 * Zerlegt die vergangene Frame-Zeit in feste Update-Schritte.
 * Deckelt die Schrittzahl, damit ein langer Aussetzer (Tab im Hintergrund)
 * nicht hunderte Updates in einem Frame nachholt.
 */
export function advance(
  accumulator: number,
  frameTime: number,
  stepMs: number,
  maxSteps: number,
): StepResult {
  let remainder = accumulator + frameTime
  let steps = 0

  while (remainder >= stepMs && steps < maxSteps) {
    remainder -= stepMs
    steps += 1
  }

  if (maxSteps > 0 && steps === maxSteps && remainder >= stepMs) {
    remainder = 0
  }

  return { steps, remainder }
}

export interface Scheduler {
  requestFrame(cb: (timeMs: number) => void): number
  cancelFrame(id: number): void
}

export const rafScheduler: Scheduler = {
  requestFrame: (cb) => requestAnimationFrame(cb),
  cancelFrame: (id) => cancelAnimationFrame(id),
}

export type LoopOptions = {
  tickRate: number
  update: (dt: number) => void
  render: (alpha: number) => void
  scheduler?: Scheduler
  maxStepsPerFrame?: number
}

export type LoopHandle = { stop(): void }

export function runLoop(options: LoopOptions): LoopHandle {
  const { tickRate, update, render, scheduler = rafScheduler, maxStepsPerFrame = 5 } = options
  const stepMs = 1000 / tickRate
  const dt = 1 / tickRate

  let accumulator = 0
  let previous: number | null = null
  let frameId = 0
  let running = true

  const frame = (timeMs: number) => {
    if (!running) return

    try {
      const frameTime = previous === null ? 0 : timeMs - previous
      previous = timeMs

      const { steps, remainder } = advance(accumulator, frameTime, stepMs, maxStepsPerFrame)
      accumulator = remainder

      // stop() darf mitten im Frame greifen: keine weiteren Updates, kein Render, kein Nachlegen.
      for (let i = 0; i < steps && running; i += 1) update(dt)
      if (!running) return
      render(accumulator / stepMs)
    } catch (error) {
      // Ohne das bliebe die Schleife als Zombie zurück: running === true, aber nie wieder ein
      // Frame angefordert — samt Listenern, die weiter hängen. Lieber sauber anhalten und werfen.
      running = false
      scheduler.cancelFrame(frameId)
      throw error
    }

    frameId = scheduler.requestFrame(frame)
  }

  frameId = scheduler.requestFrame(frame)

  return {
    stop() {
      running = false
      scheduler.cancelFrame(frameId)
    },
  }
}
