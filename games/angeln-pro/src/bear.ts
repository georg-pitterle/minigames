import { type Ctx, ellipse, shape, vertical } from './paint'

export type BearPose = {
  /** 0 satt bis 1 ausgehungert. */
  hunger: number
  clock: number
  /** Er läuft gerade zum Korb oder zurück. */
  walking: boolean
  sated: boolean
}

const FUR = '#7a4a2a'
const DARK = '#4a2a1a'
const LIGHT = '#b47c4a'

/** Sitzender Braunbär, schaut nach links; Ursprung ist sein Sitzplatz. */
export function drawBear(c: Ctx, scale: number, { hunger, clock, walking, sated }: BearPose): void {
  const breath = Math.sin(clock * 1.5) * 1.4
  const sway = walking ? Math.sin(clock * 13) : 0
  c.save()
  c.scale(scale, scale)
  c.rotate(sway * 0.05)
  c.fillStyle = 'rgba(8,30,36,0.35)'
  ellipse(c, 4, 4, 62, 10)
  c.fill()
  const body = shape((p) => {
    p.moveTo(-34, 2)
    p.bezierCurveTo(-52, -30, -44, -84 - breath, -18, -100 - breath)
    p.bezierCurveTo(8, -114 - breath, 40, -92, 52, -52)
    p.bezierCurveTo(60, -24, 58, 2, 44, 4)
    p.closePath()
  })
  c.fillStyle = vertical(c, -112, 6, [0, LIGHT], [0.3, FUR], [1, DARK])
  c.fill(body)
  c.save()
  c.clip(body)
  c.fillStyle = 'rgba(214,160,104,0.35)'
  ellipse(c, -18, -36, 26, 36)
  c.fill()
  // Fellsträhnen folgen dem Rücken.
  c.strokeStyle = 'rgba(40,20,10,0.35)'
  c.lineWidth = 1.4
  for (let i = 0; i < 34; i += 1) {
    const x = 50 - ((i * 37) % 80)
    const y = -96 + ((i * 53) % 94)
    c.beginPath()
    c.moveTo(x, y)
    c.quadraticCurveTo(x + 3, y + 5, x + 1, y + 10)
    c.stroke()
  }
  c.restore()
  // Hinterpfoten.
  for (const [x, y] of [
    [-30, -2 + sway * 4],
    [34, -1 - sway * 4],
  ] as const) {
    c.fillStyle = DARK
    ellipse(c, x, y, 22, 11)
    c.fill()
  }
  // Vordertatzen: je hungriger, desto weiter streckt er eine zum Korb.
  const reach = walking ? 1 : Math.max(0, hunger - 0.6) * 2.2
  c.strokeStyle = FUR
  c.lineCap = 'round'
  c.lineWidth = 19
  c.beginPath()
  c.moveTo(-26, -64)
  c.quadraticCurveTo(-46 - reach * 8, -48 - reach * 10, -44 - reach * 26, -26 - reach * 26)
  c.stroke()
  c.fillStyle = DARK
  ellipse(c, -45 - reach * 28, -23 - reach * 28, 11, 9)
  c.fill()

  // Kopf.
  c.save()
  c.translate(-26, -110 - breath)
  c.rotate(sated ? Math.sin(clock * 5) * 0.12 : -0.04 - hunger * 0.12)
  for (const x of [-18, 20]) {
    c.fillStyle = FUR
    ellipse(c, x, -24, 11, 11)
    c.fill()
    c.fillStyle = '#d6a070'
    ellipse(c, x, -23, 5.5, 5.5)
    c.fill()
  }
  c.fillStyle = vertical(c, -32, 28, [0, LIGHT], [0.5, FUR], [1, '#5f3720'])
  ellipse(c, 0, 0, 33, 29)
  c.fill()
  const open = hunger > 0.7 || walking ? 4 + Math.abs(Math.sin(clock * 6)) * 4 : 0
  c.fillStyle = '#3a1410'
  ellipse(c, -16, 14, 10, 3 + open)
  c.fill()
  c.fillStyle = '#d9ab78'
  ellipse(c, -16, 7, 18, 11.5)
  c.fill()
  c.fillStyle = '#1b100c'
  ellipse(c, -24, 0, 7.6, 5.4)
  c.fill()
  c.fillStyle = 'rgba(255,255,255,0.5)'
  ellipse(c, -26, -2, 2.4, 1.3)
  c.fill()
  for (const x of [-15, 9]) {
    if (sated || clock % 4.3 < 0.12) {
      c.strokeStyle = '#1b100c'
      c.lineWidth = 2.2
      c.beginPath()
      c.arc(x, -9, 3.6, Math.PI, 0)
      c.stroke()
      continue
    }
    c.fillStyle = '#1b100c'
    ellipse(c, x, -9, 3.4, 4)
    c.fill()
    c.fillStyle = '#ffffff'
    ellipse(c, x - 1.2, -10.6, 1.1, 1.1)
    c.fill()
    // Brauen sinken mit dem Hunger.
    c.strokeStyle = DARK
    c.lineWidth = 3
    c.beginPath()
    const inner = x < 0 ? 1 : -1
    c.moveTo(x - 6 * inner, -18)
    c.lineTo(x + 6 * inner, -18 + hunger * 6)
    c.stroke()
  }
  c.restore()
  c.restore()
}
