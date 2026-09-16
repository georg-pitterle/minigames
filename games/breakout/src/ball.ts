import { brickRect, clamp, type Field, type Layout, type Rect } from './layout'

export type Ball = {
  readonly x: number
  readonly y: number
  /** Pixel pro Sekunde. */
  readonly vx: number
  /** Pixel pro Sekunde, negativ heißt nach oben. */
  readonly vy: number
}

export type BallStep = {
  readonly ball: Ball
  readonly bricks: readonly boolean[]
  /** Indizes der Steine, die in diesem Schritt gebrochen sind. */
  readonly broken: readonly number[]
  readonly paddleHits: number
  readonly lost: boolean
}

type Flip = { readonly x: boolean; readonly y: boolean }

const MAX_BOUNCE_DEGREES = 65

export function circleTouchesRect(x: number, y: number, radius: number, rect: Rect): boolean {
  const dx = x - clamp(x, rect.x, rect.x + rect.width)
  const dy = y - clamp(y, rect.y, rect.y + rect.height)
  return dx * dx + dy * dy < radius * radius
}

/** Welche Geschwindigkeitskomponenten beim Treffer auf `rect` umkehren. */
export function bounceFlip(rect: Rect, ball: Ball): Flip {
  const dx = ball.x - clamp(ball.x, rect.x, rect.x + rect.width)
  const dy = ball.y - clamp(ball.y, rect.y, rect.y + rect.height)
  if (dx === 0 && dy === 0) return { x: false, y: true }

  const towardX = (dx < 0 && ball.vx > 0) || (dx > 0 && ball.vx < 0)
  const towardY = (dy < 0 && ball.vy > 0) || (dy > 0 && ball.vy < 0)
  if (dy === 0) return { x: towardX, y: false }
  if (dx === 0) return { x: false, y: towardY }

  // Ecke: Der größere Abstand gehört zur Achse mit der kleineren Eindringtiefe.
  return Math.abs(dx) > Math.abs(dy) ? { x: towardX, y: false } : { x: false, y: towardY }
}

/**
 * Bewegt den Ball in Teilschritten von höchstens einem halben Radius, damit er auch bei großem
 * `dt` nicht durch einen Stein tunnelt. Hört auf, sobald der letzte Stein bricht oder der Ball
 * unten aus dem Feld ist.
 */
export function moveBall(
  ball: Ball,
  bricks: readonly boolean[],
  size: number,
  l: Layout,
  field: Field,
  paddleX: number,
  dt: number,
): BallStep {
  const radius = l.ballRadius
  const steps = Math.max(1, Math.ceil((Math.hypot(ball.vx, ball.vy) * dt) / (radius / 2)))
  const slice = dt / steps
  const paddle: Rect = {
    x: paddleX - l.paddleWidth / 2,
    y: l.paddleY - l.paddleHeight / 2,
    width: l.paddleWidth,
    height: l.paddleHeight,
  }

  let current = ball
  let alive = bricks
  const broken: number[] = []
  let paddleHits = 0

  for (let i = 0; i < steps; i += 1) {
    current = bounceWalls(
      { ...current, x: current.x + current.vx * slice, y: current.y + current.vy * slice },
      radius,
      field,
    )

    const touched = touchedBricks(alive, size, l, current, radius)
    const nearest = touched[0]
    if (nearest !== undefined) {
      const flip = bounceFlip(brickRect(l, size, nearest), current)
      current = {
        ...current,
        vx: flip.x ? -current.vx : current.vx,
        vy: flip.y ? -current.vy : current.vy,
      }
      alive = alive.map((standing, index) => standing && !touched.includes(index))
      broken.push(...touched)
      if (!alive.includes(true)) break
    }

    if (current.vy > 0 && circleTouchesRect(current.x, current.y, radius, paddle)) {
      current = deflect(current, paddle, radius)
      paddleHits += 1
    }

    if (current.y - radius > field.height) {
      return { ball: current, bricks: alive, broken, paddleHits, lost: true }
    }
  }

  return { ball: current, bricks: alive, broken, paddleHits, lost: false }
}

function bounceWalls(ball: Ball, radius: number, field: Field): Ball {
  let { x, y, vx, vy } = ball
  if (x - radius < 0 && vx < 0) {
    x = radius
    vx = -vx
  }
  if (x + radius > field.width && vx > 0) {
    x = field.width - radius
    vx = -vx
  }
  if (y - radius < 0 && vy < 0) {
    y = radius
    vy = -vy
  }
  return { x, y, vx, vy }
}

/** Stehende Steine unter dem Ball, der nächstgelegene zuerst. */
function touchedBricks(
  bricks: readonly boolean[],
  size: number,
  l: Layout,
  ball: Ball,
  radius: number,
): number[] {
  if (l.brickWidth <= 0 || l.brickHeight <= 0) return []
  const colFrom = Math.max(0, Math.floor((ball.x - radius - l.bricks.x) / l.brickWidth))
  const colTo = Math.min(size - 1, Math.floor((ball.x + radius - l.bricks.x) / l.brickWidth))
  const rowFrom = Math.max(0, Math.floor((ball.y - radius - l.bricks.y) / l.brickHeight))
  const rowTo = Math.min(size - 1, Math.floor((ball.y + radius - l.bricks.y) / l.brickHeight))

  const hits: Array<{ index: number; distance: number }> = []
  for (let row = rowFrom; row <= rowTo; row += 1) {
    for (let col = colFrom; col <= colTo; col += 1) {
      const index = row * size + col
      if (bricks[index] !== true) continue
      const rect = brickRect(l, size, index)
      if (!circleTouchesRect(ball.x, ball.y, radius, rect)) continue
      const cx = rect.x + rect.width / 2
      const cy = rect.y + rect.height / 2
      hits.push({ index, distance: (ball.x - cx) ** 2 + (ball.y - cy) ** 2 })
    }
  }
  return hits.sort((a, b) => a.distance - b.distance).map((hit) => hit.index)
}

/** Winkel aus der Trefferstelle: Mitte senkrecht, Rand 65° zur Senkrechten. Tempo bleibt. */
function deflect(ball: Ball, paddle: Rect, radius: number): Ball {
  const center = paddle.x + paddle.width / 2
  const t = clamp((ball.x - center) / (paddle.width / 2), -1, 1)
  const angle = (t * MAX_BOUNCE_DEGREES * Math.PI) / 180
  const speed = Math.hypot(ball.vx, ball.vy)
  return {
    x: ball.x,
    y: paddle.y - radius,
    vx: speed * Math.sin(angle),
    vy: -speed * Math.cos(angle),
  }
}
