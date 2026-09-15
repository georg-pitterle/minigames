export type Vec = { x: number; y: number }
export type Direction = 'up' | 'down' | 'left' | 'right'
export type Rng = () => number

export type SnakeState = {
  readonly cols: number
  readonly rows: number
  /** Kopf zuerst. */
  readonly body: readonly Vec[]
  /** Zuletzt ausgeführte Richtung. */
  readonly direction: Direction
  /** Richtung für den nächsten Tick. */
  readonly pending: Direction
  readonly food: Vec
  readonly score: number
  readonly over: boolean
}

const DELTA: Record<Direction, Vec> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
}

const OPPOSITE: Record<Direction, Direction> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
}

function occupies(body: readonly Vec[], x: number, y: number): boolean {
  return body.some((cell) => cell.x === x && cell.y === y)
}

export function placeFood(body: readonly Vec[], cols: number, rows: number, rng: Rng): Vec {
  const free: Vec[] = []
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if (!occupies(body, x, y)) free.push({ x, y })
    }
  }

  const fallback = body[0] ?? { x: 0, y: 0 }
  if (free.length === 0) return fallback

  const index = Math.min(free.length - 1, Math.floor(rng() * free.length))
  return free[index] ?? fallback
}

export function createGame(options: { cols: number; rows: number; rng: Rng }): SnakeState {
  const { cols, rows, rng } = options
  const head: Vec = { x: Math.floor(cols / 2), y: Math.floor(rows / 2) }
  const body: Vec[] = [head, { x: head.x - 1, y: head.y }]

  return {
    cols,
    rows,
    body,
    direction: 'right',
    pending: 'right',
    food: placeFood(body, cols, rows, rng),
    score: 0,
    over: false,
  }
}

/** Breite des Sektors, in dem ein Tipp quer zur Fahrtrichtung abbiegt. */
export const TURN_SECTOR_DEGREES = 135

const TURN_SLOPE = Math.tan(((TURN_SECTOR_DEGREES / 2) * Math.PI) / 180)

/**
 * Richtung vom Kopf zu einem Punkt in Zelleinheiten, etwa einem Tipp. Die beiden Querrichtungen
 * bekommen je einen Sektor von TURN_SECTOR_DEGREES um ihre Achse. Übrig bleibt je ein Keil vorn
 * (geradeaus weiter) und hinten (null). Ein Tipp auf den Kopf ergibt ebenfalls null.
 */
export function directionToward(head: Vec, point: Vec, heading: Direction): Direction | null {
  const dx = point.x - (head.x + 0.5)
  const dy = point.y - (head.y + 0.5)
  if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return null

  const forward = DELTA[heading]
  const along = dx * forward.x + dy * forward.y
  const horizontal = forward.x !== 0
  const across = horizontal ? dy : dx

  if (Math.abs(along) <= TURN_SLOPE * Math.abs(across)) {
    if (horizontal) return across > 0 ? 'down' : 'up'
    return across > 0 ? 'right' : 'left'
  }
  return along > 0 ? heading : null
}

/** Gegenrichtungen werden verworfen — sonst fährt die Schlange in sich selbst. */
export function turn(state: SnakeState, direction: Direction): SnakeState {
  if (state.over) return state
  if (direction === OPPOSITE[state.direction]) return state
  return { ...state, pending: direction }
}

export function tick(state: SnakeState, rng: Rng): SnakeState {
  if (state.over) return state

  const head = state.body[0]
  if (!head) return state

  const direction = state.pending
  const delta = DELTA[direction]
  const next: Vec = { x: head.x + delta.x, y: head.y + delta.y }

  if (next.x < 0 || next.y < 0 || next.x >= state.cols || next.y >= state.rows) {
    return { ...state, direction, over: true }
  }

  const eats = next.x === state.food.x && next.y === state.food.y
  // Ohne Futter rückt der Schwanz weg — seine Zelle ist im selben Tick wieder frei.
  const kept = eats ? state.body : state.body.slice(0, -1)

  if (occupies(kept, next.x, next.y)) {
    return { ...state, direction, over: true }
  }

  const body = [next, ...kept]

  return {
    ...state,
    direction,
    body,
    score: eats ? state.score + 1 : state.score,
    food: eats ? placeFood(body, state.cols, state.rows, rng) : state.food,
  }
}
