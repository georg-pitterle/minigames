type Context = CanvasRenderingContext2D
type Palette = { light: string; base: string; dark: string; line: string; skin: string }

const BLUE: Palette = {
  light: '#a9dcff',
  base: '#3f97ea',
  dark: '#1d5ba6',
  line: '#0d2c55',
  skin: '#e8b88f',
}
const RED: Palette = {
  light: '#ff8a78',
  base: '#d8282a',
  dark: '#8e1218',
  line: '#3f0609',
  skin: '#2a0709',
}

export type Sprites = {
  blue: HTMLCanvasElement[]
  red: HTMLCanvasElement[]
  giant: HTMLCanvasElement[]
  barrel: HTMLCanvasElement
}

function paint(width: number, height: number, draw: (c: Context) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const c = canvas.getContext('2d')
  if (!c) throw new Error('Canvas2D-Kontext nicht verfügbar')
  draw(c)
  return canvas
}

/** Figuren und Fässer einmal gemalt, danach nur noch kopiert: Es sind Hunderte pro Bild. */
export function createSprites(): Sprites {
  const steps = [-1, 1]
  return {
    blue: steps.map((stride) => paint(72, 88, (c) => soldier(c, BLUE, stride, true))),
    red: steps.map((stride) => paint(72, 88, (c) => soldier(c, RED, stride, false))),
    giant: steps.map((stride) => paint(260, 300, (c) => giant(c, stride))),
    barrel: paint(300, 200, barrel),
  }
}

function shape(c: Context, fill: string | CanvasGradient, line: string, width: number): void {
  c.fillStyle = fill
  c.fill()
  c.strokeStyle = line
  c.lineWidth = width
  c.stroke()
}

function shadow(c: Context, x: number, y: number, rx: number, ry: number): void {
  c.fillStyle = 'rgba(0, 0, 0, 0.35)'
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  c.fill()
}

function round(c: Context, colors: Palette, x: number, y: number, r: number): CanvasGradient {
  const g = c.createRadialGradient(x - r * 0.4, y - r * 0.5, r * 0.1, x, y, r * 1.2)
  g.addColorStop(0, colors.light)
  g.addColorStop(0.45, colors.base)
  g.addColorStop(1, colors.dark)
  return g
}

/** `away`: von hinten, mit Gewehr nach oben. Sonst von vorn, mit Säbel. */
function soldier(c: Context, p: Palette, stride: number, away: boolean): void {
  shadow(c, 36, 79, 21, 7)
  c.lineJoin = 'round'
  for (const side of [-1, 1]) {
    const lift = side === stride ? 5 : 0
    c.beginPath()
    c.roundRect(36 + side * 8 - 6, 58 - lift, 12, 22, 5)
    shape(c, p.dark, p.line, 2.5)
  }
  if (away) {
    c.strokeStyle = '#2b2119'
    c.lineWidth = 6
    c.lineCap = 'round'
    c.beginPath()
    c.moveTo(53, 52)
    c.lineTo(53, 6)
    c.stroke()
    c.strokeStyle = '#9aa7b3'
    c.lineWidth = 2.5
    c.stroke()
  } else {
    c.strokeStyle = '#d9dfe6'
    c.lineWidth = 4
    c.lineCap = 'round'
    c.beginPath()
    c.moveTo(14, 54)
    c.lineTo(8, 24)
    c.stroke()
  }
  c.beginPath()
  c.roundRect(18, 34, 36, 32, 12)
  shape(c, round(c, p, 36, 46, 22), p.line, 2.5)
  c.fillStyle = p.line
  c.fillRect(20, 56, 32, 4)
  for (const side of [-1, 1]) {
    c.beginPath()
    c.arc(36 + side * 19, 42, 8, 0, Math.PI * 2)
    shape(c, round(c, p, 36 + side * 19, 42, 8), p.line, 2.5)
  }
  c.beginPath()
  c.arc(36, 24, 15, 0, Math.PI * 2)
  shape(c, round(c, p, 36, 24, 15), p.line, 2.5)
  if (away) {
    c.beginPath()
    c.ellipse(36, 30, 17, 6, 0, 0, Math.PI)
    shape(c, p.base, p.line, 2)
  } else {
    c.beginPath()
    c.roundRect(25, 23, 22, 8, 3)
    shape(c, p.skin, p.line, 1.5)
  }
}

function giant(c: Context, stride: number): void {
  shadow(c, 130, 274, 84, 22)
  c.lineJoin = 'round'
  for (const side of [-1, 1]) {
    const lift = side === stride ? 12 : 0
    c.beginPath()
    c.roundRect(130 + side * 30 - 22, 190 - lift, 44, 86, 14)
    shape(c, round(c, RED, 130 + side * 30, 226, 44), RED.line, 5)
    c.beginPath()
    c.roundRect(130 + side * 30 - 26, 254 - lift, 52, 24, 9)
    shape(c, '#54100f', RED.line, 5)
  }
  // Schwert
  c.beginPath()
  c.moveTo(34, 168)
  c.lineTo(8, 50)
  c.lineTo(22, 34)
  c.lineTo(50, 162)
  c.closePath()
  const steel = c.createLinearGradient(8, 0, 50, 0)
  steel.addColorStop(0, '#f4f7fa')
  steel.addColorStop(1, '#6f7d8a')
  shape(c, steel, '#26303a', 4)
  c.beginPath()
  c.roundRect(24, 158, 42, 12, 5)
  shape(c, '#c99a3a', '#4a3208', 4)

  c.beginPath()
  c.moveTo(70, 108)
  c.lineTo(190, 108)
  c.lineTo(178, 206)
  c.quadraticCurveTo(130, 226, 82, 206)
  c.closePath()
  shape(c, round(c, RED, 124, 146, 74), RED.line, 5)
  c.strokeStyle = 'rgba(63, 6, 9, 0.7)'
  c.lineWidth = 4
  c.beginPath()
  c.moveTo(130, 112)
  c.lineTo(130, 212)
  c.moveTo(84, 168)
  c.quadraticCurveTo(130, 184, 178, 168)
  c.stroke()
  for (const side of [-1, 1]) {
    c.beginPath()
    c.arc(130 + side * 68, 112, 32, 0, Math.PI * 2)
    shape(c, round(c, RED, 130 + side * 68, 112, 32), RED.line, 5)
  }
  // Schild
  c.beginPath()
  c.moveTo(168, 122)
  c.lineTo(246, 116)
  c.quadraticCurveTo(252, 196, 208, 232)
  c.quadraticCurveTo(166, 196, 168, 122)
  shape(c, round(c, RED, 206, 160, 58), '#e0b04c', 7)
  c.beginPath()
  c.arc(208, 164, 13, 0, Math.PI * 2)
  shape(c, '#e0b04c', '#4a3208', 4)
  // Helm mit Sehschlitz
  c.beginPath()
  c.moveTo(94, 98)
  c.lineTo(94, 54)
  c.quadraticCurveTo(96, 16, 130, 14)
  c.quadraticCurveTo(164, 16, 166, 54)
  c.lineTo(166, 98)
  c.quadraticCurveTo(130, 116, 94, 98)
  shape(c, round(c, RED, 126, 54, 42), RED.line, 5)
  c.beginPath()
  c.roundRect(102, 56, 56, 15, 5)
  c.fillStyle = '#160203'
  c.fill()
  c.fillStyle = '#ffb52e'
  c.fillRect(113, 61, 9, 5)
  c.fillRect(138, 61, 9, 5)
}

function barrel(c: Context): void {
  shadow(c, 150, 176, 128, 20)
  const outline = () => {
    c.beginPath()
    c.moveTo(34, 28)
    c.quadraticCurveTo(150, 2, 266, 28)
    c.quadraticCurveTo(290, 96, 266, 166)
    c.quadraticCurveTo(150, 192, 34, 166)
    c.quadraticCurveTo(10, 96, 34, 28)
    c.closePath()
  }
  const wood = c.createLinearGradient(0, 8, 0, 186)
  wood.addColorStop(0, '#b8752a')
  wood.addColorStop(0.3, '#eda549')
  wood.addColorStop(0.65, '#bd7424')
  wood.addColorStop(1, '#5e350d')
  outline()
  shape(c, wood, '#3a2008', 5)
  c.save()
  outline()
  c.clip()
  c.strokeStyle = 'rgba(70, 36, 6, 0.55)'
  c.lineWidth = 2.5
  for (let i = 1; i < 7; i++) {
    const y = 14 + i * 24
    c.beginPath()
    c.moveTo(20, y)
    c.quadraticCurveTo(150, y + (i - 3.4) * 9, 280, y)
    c.stroke()
  }
  for (const [x, bulge] of [
    [52, -9],
    [104, -4],
    [196, 4],
    [248, 9],
  ] as const) {
    c.beginPath()
    c.moveTo(x, 0)
    c.quadraticCurveTo(x + bulge * 2, 98, x, 196)
    c.strokeStyle = '#2c3238'
    c.lineWidth = 17
    c.stroke()
    c.strokeStyle = '#77838f'
    c.lineWidth = 11
    c.stroke()
  }
  c.restore()
}
