export type Field = { readonly width: number; readonly height: number }

export type Rect = {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

export type Circle = { readonly x: number; readonly y: number; readonly radius: number }

export type Orientation = 'portrait' | 'landscape'

export type Layout = {
  /** Das ganze Steinfeld; die Steine füllen es lückenlos. */
  readonly bricks: Rect
  readonly brickWidth: number
  readonly brickHeight: number
  /** Mittelpunkt des Paddles in der Höhe. Die x-Position ist Spielzustand. */
  readonly paddleY: number
  readonly paddleWidth: number
  readonly paddleHeight: number
  readonly ballRadius: number
}

const HUD_HEIGHT = 36
const BRICKS_BOTTOM_SHARE = 0.55
const MARGIN_MIN = 12
const MARGIN_SHARE = 0.03
const PADDLE_WIDTH_MIN = 80
const PADDLE_WIDTH_SHARE = 0.25
const PADDLE_HEIGHT_MIN = 14
const PADDLE_HEIGHT_SHARE = 0.025
const PADDLE_LIFT_MIN = 48
const PADDLE_LIFT_SHARE = 0.1
const BALL_RADIUS_MIN = 8
const BALL_RADIUS_SHARE = 0.02
const PLAY_Y_SHARE = 0.72
const PLAY_RADIUS_MIN = 40
const PLAY_RADIUS_SHARE = 0.14

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

/**
 * Rechnet alle Maße aus der Feldgröße. Wird jeden Schritt neu aufgerufen, damit Drehen und
 * Fenstergröße die Steine mitwandern lassen.
 */
export function layout(field: Field, size: number): Layout {
  const { width, height } = field
  const short = Math.min(width, height)
  const margin = Math.max(MARGIN_MIN, MARGIN_SHARE * short)
  const bricksWidth = Math.max(0, width - 2 * margin)
  const bricksHeight = Math.max(0, BRICKS_BOTTOM_SHARE * height - HUD_HEIGHT)

  return {
    bricks: { x: margin, y: HUD_HEIGHT, width: bricksWidth, height: bricksHeight },
    brickWidth: bricksWidth / size,
    brickHeight: bricksHeight / size,
    paddleY: height - Math.max(PADDLE_LIFT_MIN, PADDLE_LIFT_SHARE * height),
    paddleWidth: Math.max(PADDLE_WIDTH_MIN, PADDLE_WIDTH_SHARE * width),
    paddleHeight: Math.max(PADDLE_HEIGHT_MIN, PADDLE_HEIGHT_SHARE * height),
    ballRadius: Math.max(BALL_RADIUS_MIN, BALL_RADIUS_SHARE * short),
  }
}

export function brickRect(l: Layout, size: number, index: number): Rect {
  const col = index % size
  const row = Math.floor(index / size)
  return {
    x: l.bricks.x + col * l.brickWidth,
    y: l.bricks.y + row * l.brickHeight,
    width: l.brickWidth,
    height: l.brickHeight,
  }
}

/** Der ▶ auf dem Zwischenbildschirm, zwischen Steinfeld und Paddle-Bereich. */
export function playButton(field: Field): Circle {
  return {
    x: field.width / 2,
    y: PLAY_Y_SHARE * field.height,
    radius: Math.max(PLAY_RADIUS_MIN, PLAY_RADIUS_SHARE * Math.min(field.width, field.height)),
  }
}

export function orientationOf(size: { width: number; height: number }): Orientation {
  return size.height > size.width ? 'portrait' : 'landscape'
}
