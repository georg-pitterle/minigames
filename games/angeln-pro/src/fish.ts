import { drawJunk, drawMagnet } from './junk'
import { type Ctx, ellipse, shape, vertical } from './paint'
import type { Species } from './species'
import { createSprites } from './sprites'

/** Alle Fische schauen nach rechts und sind um den Nullpunkt rund 290 breit. */
const FISH_BOX = { w: 340, h: 220 }

/** Alles, was es als Bild gibt: jede Art und dazu der rote Lachs in der Laichzeit. */
export type FishSprite = Species | 'laicher'
type Scaly = Exclude<FishSprite, 'stiefel' | 'schrott' | 'ente'>

type Knot = readonly [x: number, y: number]
type Fin = { knots: readonly Knot[]; from: string; to: string; rays: Knot; spots?: string }

type Look = {
  back: readonly Knot[]
  belly: readonly Knot[]
  colors: readonly (readonly [number, string])[]
  fins: readonly Fin[]
  /** Kopf ab hier, Kiemenbogen. */
  gill: number
  eye: readonly [x: number, y: number, r: number, iris: string]
  mouth: readonly [Knot, Knot, Knot]
  scales: boolean
  pattern: (c: Ctx, rand: () => number) => void
}

function curve(p: Path2D, knots: readonly Knot[]): void {
  for (let i = 1; i < knots.length - 1; i += 1) {
    const a = knots[i]
    const b = knots[i + 1]
    if (!a || !b) continue
    const last = i === knots.length - 2
    p.quadraticCurveTo(a[0], a[1], last ? b[0] : (a[0] + b[0]) / 2, last ? b[1] : (a[1] + b[1]) / 2)
  }
}

function bodyPath({ back, belly }: Look): Path2D {
  return shape((p) => {
    const start = back[0] ?? [0, 0]
    p.moveTo(start[0], start[1])
    curve(p, back)
    curve(p, belly)
    p.closePath()
  })
}

const dots = (
  c: Ctx,
  rand: () => number,
  count: number,
  color: string,
  box: readonly [x0: number, x1: number, y0: number, y1: number],
  size: readonly [number, number],
  flat = 0.85,
) => {
  c.fillStyle = color
  for (let i = 0; i < count; i += 1) {
    const r = size[0] + (size[1] - size[0]) * rand()
    c.globalAlpha = 0.5 + 0.4 * rand()
    ellipse(
      c,
      box[0] + (box[1] - box[0]) * rand(),
      box[2] + (box[3] - box[2]) * rand(),
      r,
      r * flat,
    )
    c.fill()
  }
  c.globalAlpha = 1
}

const tail = (x: number, reach: number, from: string, to: string): Fin => ({
  knots: [
    [x + 10, -9],
    [x - 12, -20],
    [x - 42, -reach - 4],
    [x - 48, -reach],
    [x - 34, -8],
    [x - 34, 8],
    [x - 48, reach],
    [x - 42, reach + 4],
    [x - 12, 20],
    [x + 10, 9],
  ],
  from,
  to,
  rays: [x + 14, 0],
})

const FAMILIAR: Record<'forelle' | 'aesche' | 'hecht' | 'zander' | 'marlin', Look> = {
  forelle: {
    back: [
      [138, 3],
      [128, -14],
      [98, -31],
      [50, -40],
      [-10, -38],
      [-70, -21],
      [-108, -11],
    ],
    belly: [
      [-108, -11],
      [-112, 0],
      [-108, 12],
      [-70, 20],
      [-10, 38],
      [50, 39],
      [100, 27],
      [130, 15],
      [138, 3],
    ],
    colors: [
      [0, '#39452f'],
      [0.2, '#66724a'],
      [0.38, '#a9a67c'],
      [0.48, '#d58c86'],
      [0.58, '#dfa79c'],
      [0.72, '#d9dccb'],
      [1, '#fbf7ea'],
    ],
    fins: [
      tail(-104, 42, '#6e7348', '#b58d68'),
      {
        knots: [
          [26, -34],
          [14, -64],
          [2, -70],
          [-12, -56],
          [-34, -30],
        ],
        from: '#59603b',
        to: '#8d8856',
        rays: [10, -8],
        spots: '#1d2216',
      },
      {
        knots: [
          [-70, -18],
          [-84, -36],
          [-92, -33],
          [-88, -22],
          [-86, -13],
        ],
        from: '#5d5a35',
        to: '#8d7a4c',
        rays: [-70, -8],
      },
      {
        knots: [
          [-14, 32],
          [-26, 58],
          [-42, 58],
          [-40, 42],
          [-34, 27],
        ],
        from: '#a96e4c',
        to: '#e3a784',
        rays: [-18, 18],
      },
      {
        knots: [
          [-60, 20],
          [-74, 46],
          [-90, 46],
          [-88, 30],
          [-80, 15],
        ],
        from: '#a96e4c',
        to: '#e3a784',
        rays: [-62, 8],
      },
    ],
    gill: 82,
    eye: [110, -9, 6.4, '#d9b75c'],
    mouth: [
      [137, 5],
      [122, 9],
      [106, 13],
    ],
    scales: true,
    pattern: (c, rand) => {
      for (let i = 0; i < 300; i += 1) {
        const r = 0.7 + rand() * 1.3
        c.globalAlpha = 0.5 + rand() * 0.4
        c.fillStyle = '#1d2216'
        ellipse(c, -108 + rand() * 232, -42 + rand() ** 1.5 * 54, r, r * 0.85)
        c.fill()
      }
      c.globalAlpha = 0.55
      c.fillStyle = '#da7874'
      ellipse(c, 88, 2, 12, 9)
      c.fill()
    },
  },
  aesche: {
    back: [
      [136, 6],
      [128, -8],
      [98, -25],
      [50, -34],
      [-10, -31],
      [-70, -17],
      [-108, -9],
    ],
    belly: [
      [-108, -9],
      [-112, 0],
      [-108, 9],
      [-70, 17],
      [-10, 31],
      [50, 33],
      [100, 25],
      [128, 16],
      [136, 6],
    ],
    colors: [
      [0, '#4a5058'],
      [0.25, '#7d878c'],
      [0.5, '#b9bfb9'],
      [0.75, '#dcdccf'],
      [1, '#f7f3e6'],
    ],
    fins: [
      tail(-104, 40, '#5b5a68', '#8a7f8c'),
      // Die Fahne: ihr Erkennungszeichen.
      {
        knots: [
          [58, -28],
          [56, -64],
          [34, -84],
          [-4, -94],
          [-46, -92],
          [-52, -66],
          [-44, -40],
          [-42, -22],
        ],
        from: '#7b3f63',
        to: '#5d6f86',
        rays: [18, 24],
        spots: '#c8475a',
      },
      {
        knots: [
          [-70, -15],
          [-82, -30],
          [-90, -27],
          [-86, -18],
          [-84, -11],
        ],
        from: '#5b5a68',
        to: '#8a7f8c',
        rays: [-70, -6],
      },
      {
        knots: [
          [2, 27],
          [-8, 54],
          [-26, 56],
          [-24, 40],
          [-20, 24],
        ],
        from: '#a5674f',
        to: '#d9a48a',
        rays: [0, 12],
      },
      {
        knots: [
          [-56, 17],
          [-70, 40],
          [-86, 40],
          [-84, 26],
          [-76, 13],
        ],
        from: '#7a6a78',
        to: '#a897a4',
        rays: [-58, 6],
      },
    ],
    gill: 88,
    eye: [112, -5, 6.2, '#c9b06a'],
    mouth: [
      [135, 9],
      [127, 11],
      [119, 12],
    ],
    scales: true,
    pattern: (c, rand) => {
      dots(c, rand, 26, '#20242a', [10, 84, -26, 0], [0.9, 1.9])
      c.strokeStyle = 'rgba(90,80,110,0.2)'
      c.lineWidth = 1.6
      for (let y = -24; y < 24; y += 5) {
        c.beginPath()
        c.moveTo(-104, y * 0.35)
        c.quadraticCurveTo(0, y * 1.15, 84, y)
        c.stroke()
      }
    },
  },
  hecht: {
    back: [
      [146, 1],
      [138, -5],
      [112, -8],
      [88, -19],
      [40, -26],
      [-30, -26],
      [-80, -17],
      [-112, -9],
    ],
    belly: [
      [-112, -9],
      [-116, 0],
      [-112, 9],
      [-80, 15],
      [-30, 26],
      [40, 25],
      [90, 19],
      [122, 10],
      [144, 7],
      [146, 1],
    ],
    colors: [
      [0, '#28341f'],
      [0.35, '#55662f'],
      [0.62, '#8c8f45'],
      [0.8, '#d9c98a'],
      [1, '#fbf0cf'],
    ],
    fins: [
      tail(-108, 38, '#6a5a2c', '#a8713c'),
      {
        knots: [
          [-46, -22],
          [-54, -50],
          [-70, -58],
          [-88, -48],
          [-92, -14],
        ],
        from: '#6a5a2c',
        to: '#a8713c',
        rays: [-62, 4],
        spots: '#2b2418',
      },
      {
        knots: [
          [-50, 20],
          [-58, 46],
          [-74, 52],
          [-90, 42],
          [-92, 12],
        ],
        from: '#a8713c',
        to: '#6a4a2c',
        rays: [-64, -4],
        spots: '#2b2418',
      },
      {
        knots: [
          [4, 23],
          [-4, 44],
          [-20, 48],
          [-26, 38],
          [-18, 22],
        ],
        from: '#9c6436',
        to: '#c98a50',
        rays: [0, 10],
      },
    ],
    gill: 70,
    eye: [98, -9, 5.4, '#f0c94a'],
    mouth: [
      [146, 3],
      [124, 3],
      [102, 7],
    ],
    scales: true,
    pattern: (c, rand) => {
      // Längliche Bohnenflecken in lockeren Reihen.
      c.fillStyle = '#e4d684'
      for (let row = 0; row < 6; row += 1) {
        for (let x = -106; x < 66; x += 13) {
          c.globalAlpha = 0.5 + rand() * 0.4
          ellipse(c, x + (row % 2) * 6 + rand() * 4, -20 + row * 7 + rand() * 2, 3.6, 1.7, -0.1)
          c.fill()
        }
      }
      dots(c, rand, 20, '#e4d684', [76, 120, -8, 6], [0.8, 1.8], 0.7)
    },
  },
  zander: {
    back: [
      [140, 4],
      [130, -9],
      [98, -24],
      [50, -33],
      [-10, -30],
      [-70, -17],
      [-108, -9],
    ],
    belly: [
      [-108, -9],
      [-112, 0],
      [-108, 9],
      [-70, 16],
      [-10, 30],
      [50, 31],
      [100, 23],
      [130, 13],
      [140, 4],
    ],
    colors: [
      [0, '#3b4138'],
      [0.28, '#6f7455'],
      [0.52, '#aca77d'],
      [0.75, '#dcd9c2'],
      [1, '#faf6e8'],
    ],
    fins: [
      tail(-104, 40, '#5d5a40', '#99906a'),
      // Stachlige erste Rückenflosse, weiche zweite.
      {
        knots: [
          [60, -28],
          [56, -58],
          [44, -68],
          [20, -66],
          [2, -50],
          [-4, -28],
        ],
        from: '#5d5a40',
        to: '#99906a',
        rays: [32, 6],
        spots: '#22241c',
      },
      {
        knots: [
          [-12, -26],
          [-18, -52],
          [-32, -58],
          [-58, -44],
          [-66, -16],
        ],
        from: '#5d5a40',
        to: '#99906a',
        rays: [-34, 2],
        spots: '#22241c',
      },
      {
        knots: [
          [34, 28],
          [24, 50],
          [6, 52],
          [6, 40],
          [12, 26],
        ],
        from: '#b79a6a',
        to: '#d9c79c',
        rays: [32, 14],
      },
      {
        knots: [
          [-34, 24],
          [-46, 46],
          [-62, 46],
          [-64, 32],
          [-58, 18],
        ],
        from: '#b79a6a',
        to: '#d9c79c',
        rays: [-38, 8],
      },
    ],
    gill: 78,
    // Glasauge: milchig statt gelb, damit sieht er im Dunkeln.
    eye: [108, -8, 7.2, '#cfe3dc'],
    mouth: [
      [140, 6],
      [122, 9],
      [98, 13],
    ],
    scales: true,
    pattern: (c, rand) => {
      c.fillStyle = '#262a20'
      for (let x = -98; x < 70; x += 20) {
        c.globalAlpha = 0.28 + rand() * 0.16
        ellipse(c, x + rand() * 5, -14, 5.5, 22, 0.12)
        c.fill()
      }
      dots(c, rand, 90, '#262a20', [-104, 70, -26, 2], [0.8, 2.2])
    },
  },
  marlin: {
    back: [
      [76, -10],
      [60, -20],
      [20, -30],
      [-20, -27],
      [-60, -14],
      [-92, -5],
    ],
    belly: [
      [-92, -5],
      [-96, 0],
      [-92, 6],
      [-50, 13],
      [-10, 24],
      [30, 22],
      [62, 8],
      [76, -10],
    ],
    colors: [
      [0, '#0f2742'],
      [0.36, '#2a6390'],
      [0.52, '#9fc3cf'],
      [1, '#f4f7f2'],
    ],
    fins: [
      {
        knots: [
          [-84, -4],
          [-100, -22],
          [-118, -52],
          [-124, -54],
          [-112, -14],
          [-108, 0],
          [-114, 16],
          [-126, 50],
          [-120, 48],
          [-100, 22],
          [-84, 5],
        ],
        from: '#16324f',
        to: '#2a5377',
        rays: [-80, 0],
      },
      {
        knots: [
          [52, -20],
          [50, -62],
          [36, -72],
          [20, -54],
          [-10, -42],
          [-44, -36],
          [-52, -14],
        ],
        from: '#122a45',
        to: '#24547e',
        rays: [10, 30],
      },
      {
        knots: [
          [34, 17],
          [20, 44],
          [-6, 58],
          [-10, 54],
          [4, 34],
          [12, 18],
        ],
        from: '#24547e',
        to: '#122a45',
        rays: [34, 4],
      },
      {
        knots: [
          [-50, 10],
          [-58, 26],
          [-70, 28],
          [-66, 14],
          [-64, 8],
        ],
        from: '#24547e',
        to: '#122a45',
        rays: [-48, 0],
      },
      // Das Schwert gehört zum Körper, hebt sich aber farblich ab.
      {
        knots: [
          [58, -19],
          [92, -14],
          [150, -9],
          [150, -8],
          [96, -7],
          [60, -4],
        ],
        from: '#0f2742',
        to: '#5d86a3',
        rays: [40, -10],
      },
    ],
    gill: 34,
    eye: [57, -9, 4.6, '#dfe8e6'],
    mouth: [
      [82, -6],
      [66, -1],
      [50, 2],
    ],
    scales: false,
    pattern: (c) => {
      c.fillStyle = '#8fd0ee'
      c.globalAlpha = 0.34
      for (let x = -80; x < 34; x += 11) c.fillRect(x, -32, 3, 40)
    },
  },
}

const recolor = (look: Look, from: string, to: string, tailTo = to): Fin[] =>
  look.fins.map((fin, i) => {
    const { spots: _, ...plain } = fin
    return { ...plain, from, to: i === 0 ? tailTo : to }
  })

const { forelle } = FAMILIAR

/** Die Verwandten der Forelle: gleicher Bau, andere Farben und Muster. */
const LOOKS: Record<Scaly, Look> = {
  ...FAMILIAR,
  saibling: {
    ...forelle,
    colors: [
      [0, '#1f3436'],
      [0.25, '#3f5a50'],
      [0.45, '#8a7a4c'],
      [0.6, '#d9763a'],
      [0.85, '#e2502a'],
      [1, '#f08a5a'],
    ],
    // Weiße Kanten an roten Flossen hat nur der Saibling.
    fins: recolor(forelle, '#c4452a', '#fbeee2', '#3b4a44'),
    eye: [110, -9, 6.4, '#e6cf86'],
    pattern: (c, rand) => {
      dots(c, rand, 70, '#f0dca6', [-104, 78, -32, 12], [1.2, 2.7], 0.9)
    },
  },
  lachs: {
    ...forelle,
    colors: [
      [0, '#27414f'],
      [0.22, '#56788a'],
      [0.42, '#b4c6cd'],
      [0.62, '#e6edee'],
      [1, '#ffffff'],
    ],
    fins: recolor(forelle, '#4c6270', '#a9bac2', '#6f8794'),
    eye: [112, -7, 5.4, '#d8d9c6'],
    pattern: (c, rand) => {
      dots(c, rand, 44, '#18262e', [-90, 116, -36, -8], [1, 2.3])
      c.globalAlpha = 0.4
      c.fillStyle = '#ffffff'
      c.fillRect(-110, -1, 220, 3)
    },
  },
  laicher: {
    ...forelle,
    back: [
      [142, 10],
      [130, -12],
      [98, -34],
      [46, -58],
      [-6, -46],
      [-70, -22],
      [-108, -11],
    ],
    colors: [
      [0, '#8c1f1c'],
      [0.4, '#c93a2a'],
      [0.75, '#d9563a'],
      [1, '#e9a07a'],
    ],
    fins: recolor(forelle, '#7a1f1c', '#c2503a', '#8a2a22'),
    eye: [112, -8, 5.6, '#e8d47a'],
    mouth: [
      [144, 14],
      [126, 4],
      [104, 13],
    ],
    pattern: (c) => {
      c.fillStyle = vertical(c, -34, 34, [0, '#39502f'], [1, '#7f8f58'])
      ellipse(c, 126, 0, 44, 46)
      c.fill()
    },
  },
  cutthroat: {
    ...forelle,
    colors: [
      [0, '#6b5a2a'],
      [0.3, '#b08a3c'],
      [0.6, '#dcb867'],
      [1, '#f3e2b0'],
    ],
    fins: recolor(forelle, '#8f6a34', '#cf9a58'),
    pattern: (c, rand) => {
      for (let i = 0; i < 150; i += 1) {
        // Zum Schwanz hin dichter gepunktet.
        const x = -108 + rand() ** 1.8 * 210
        const r = 1 + rand() * 1.3
        c.globalAlpha = 0.6 + rand() * 0.35
        c.fillStyle = '#2a2013'
        ellipse(c, x, -34 + rand() * 48, r, r)
        c.fill()
      }
      // Der rote Strich an der Kehle gibt ihr den Namen.
      c.globalAlpha = 0.9
      c.strokeStyle = '#d8391f'
      c.lineWidth = 6
      c.beginPath()
      c.moveTo(128, 17)
      c.quadraticCurveTo(108, 26, 84, 25)
      c.stroke()
    },
  },
}

function drawFin(c: Ctx, fin: Fin, rand: () => number): void {
  const path = shape((p) => {
    const start = fin.knots[0] ?? [0, 0]
    p.moveTo(start[0], start[1])
    curve(p, fin.knots)
    p.closePath()
  })
  const ys = fin.knots.map((k) => k[1])
  const xs = fin.knots.map((k) => k[0])
  c.fillStyle = vertical(c, Math.min(...ys), Math.max(...ys), [0, fin.from], [1, fin.to])
  c.fill(path)
  c.save()
  c.clip(path)
  c.strokeStyle = 'rgba(20,20,14,0.32)'
  c.lineWidth = 0.9
  const [x, y] = fin.rays
  for (let a = 0; a < Math.PI * 2; a += 0.075) {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + Math.cos(a) * 160, y + Math.sin(a) * 160)
    c.stroke()
  }
  if (fin.spots) {
    dots(
      c,
      rand,
      34,
      fin.spots,
      [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)],
      [1.1, 2.4],
    )
  }
  c.restore()
}

function paintFish(c: Ctx, species: Scaly): void {
  let s = 4711
  const rand = () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
  const look = LOOKS[species]
  const body = bodyPath(look)
  for (const fin of look.fins) drawFin(c, fin, rand)
  c.fillStyle = vertical(c, -34, 36, ...look.colors)
  c.fill(body)
  c.save()
  c.clip(body)
  if (look.scales) {
    c.lineWidth = 0.55
    for (let y = -42, row = 0; y < 44; y += 3.4, row += 1) {
      for (let x = -116 + (row % 2) * 2.2; x < look.gill; x += 4.4) {
        c.strokeStyle = 'rgba(255,255,255,0.28)'
        c.beginPath()
        c.arc(x, y, 2.6, -1.1, 1.1)
        c.stroke()
        c.strokeStyle = 'rgba(30,36,21,0.16)'
        c.beginPath()
        c.arc(x + 0.7, y + 0.4, 2.6, -1.1, 1.1)
        c.stroke()
      }
    }
  }
  look.pattern(c, rand)
  c.globalAlpha = 1
  c.fillStyle = vertical(
    c,
    -40,
    42,
    [0, 'rgba(0,0,0,0.3)'],
    [0.2, 'rgba(255,255,255,0.32)'],
    [0.36, 'rgba(255,255,255,0)'],
    [0.75, 'rgba(0,0,0,0)'],
    [1, 'rgba(20,30,40,0.45)'],
  )
  c.fillRect(-130, -46, 290, 92)
  c.strokeStyle = 'rgba(30,24,14,0.55)'
  c.lineWidth = 1.8
  c.beginPath()
  c.arc(look.gill + 34, 0, 40, Math.PI * 0.78, Math.PI * 1.22)
  c.stroke()
  c.restore()

  const [from, via, to] = look.mouth
  c.strokeStyle = 'rgba(40,32,20,0.85)'
  c.lineWidth = 1.5
  c.beginPath()
  c.moveTo(from[0], from[1])
  c.quadraticCurveTo(via[0], via[1], to[0], to[1])
  c.stroke()
  const [x, y, r, iris] = look.eye
  for (const [color, dx, dy, size] of [
    [iris, 0, 0, r],
    ['#0a0c0a', r * 0.1, 0, r * 0.58],
    ['#ffffff', r * 0.3, -r * 0.28, r * 0.2],
  ] as const) {
    c.fillStyle = color
    ellipse(c, x + dx, y + dy, size, size)
    c.fill()
  }
  // Brustflosse liegt über dem Körper.
  if (species !== 'marlin') {
    const g = look.gill - 14
    const pale = look.fins.at(-1)
    drawFin(
      c,
      {
        knots: [
          [g, 12],
          [g - 22, 32],
          [g - 44, 34],
          [g - 34, 20],
          [g - 8, 6],
        ],
        from: pale?.from ?? '#a87',
        to: pale?.to ?? '#ecb',
        rays: [g + 4, 4],
      },
      rand,
    )
  }
}

function paintBoot(c: Ctx): void {
  const boot = shape((p) => {
    p.moveTo(-46, -86)
    p.lineTo(8, -86)
    p.bezierCurveTo(10, -40, 6, -10, 14, 6)
    p.bezierCurveTo(30, 22, 74, 20, 82, 44)
    p.bezierCurveTo(86, 58, 82, 66, 78, 68)
    p.lineTo(-44, 68)
    p.bezierCurveTo(-54, 30, -40, -30, -46, -86)
    p.closePath()
  })
  c.fillStyle = vertical(c, -86, 68, [0, '#5c7a4a'], [0.5, '#3c5a38'], [1, '#22351f'])
  c.fill(boot)
  c.save()
  c.clip(boot)
  c.fillStyle = 'rgba(255,255,255,0.2)'
  c.fillRect(-34, -80, 9, 110)
  c.fillStyle = '#16210f'
  c.fillRect(-60, 58, 160, 14)
  c.fillStyle = '#c9b98a'
  c.fillRect(-60, -74, 90, 7)
  c.restore()
  c.fillStyle = '#16210f'
  ellipse(c, -19, -86, 27, 6)
  c.fill()
  // Seetang und ein Loch mit Aussicht.
  c.strokeStyle = '#6f8f3f'
  c.lineCap = 'round'
  c.lineWidth = 5
  for (const [x, y, dx] of [
    [-36, -84, -20],
    [-8, -82, 16],
    [30, 20, 12],
  ] as const) {
    c.beginPath()
    c.moveTo(x, y)
    c.bezierCurveTo(x + dx, y + 16, x - dx * 0.4, y + 34, x + dx * 0.8, y + 58)
    c.stroke()
  }
  c.fillStyle = '#0d150b'
  ellipse(c, 56, 38, 7, 5, 0.4)
  c.fill()
}

function paintDuck(c: Ctx): void {
  const gold = (y0: number, y1: number) =>
    vertical(c, y0, y1, [0, '#ffe98a'], [0.45, '#f7bf2c'], [1, '#b8701a'])
  c.fillStyle = gold(-20, 74)
  c.beginPath()
  c.moveTo(-104, -14)
  c.bezierCurveTo(-88, 6, -60, 2, -30, -4)
  c.bezierCurveTo(0, -10, 40, -14, 66, 4)
  c.bezierCurveTo(92, 26, 70, 72, 10, 74)
  c.lineTo(-30, 74)
  c.bezierCurveTo(-84, 70, -108, 26, -104, -14)
  c.fill()
  c.fillStyle = gold(-94, 10)
  ellipse(c, 38, -40, 44, 44)
  c.fill()
  c.fillStyle = vertical(c, -44, -16, [0, '#ff9a3c'], [1, '#c9501c'])
  c.beginPath()
  c.moveTo(74, -48)
  c.bezierCurveTo(98, -46, 116, -38, 118, -32)
  c.bezierCurveTo(106, -22, 88, -18, 72, -24)
  c.fill()
  c.strokeStyle = 'rgba(80,30,10,0.55)'
  c.lineWidth = 2
  c.beginPath()
  c.moveTo(78, -33)
  c.quadraticCurveTo(98, -30, 116, -32)
  c.stroke()
  // Flügel und Glanz.
  c.strokeStyle = 'rgba(150,84,14,0.55)'
  c.lineWidth = 4
  c.beginPath()
  c.moveTo(-58, 20)
  c.bezierCurveTo(-40, 52, 8, 50, 20, 18)
  c.stroke()
  c.fillStyle = 'rgba(255,255,255,0.65)'
  ellipse(c, 22, -62, 15, 8, -0.6)
  c.fill()
  ellipse(c, -36, 12, 24, 5, 0.05)
  c.fill()
  for (const [color, dx, dy, r] of [
    ['#1a1208', 0, 0, 7.5],
    ['#ffffff', 2.4, -2.6, 2.5],
  ] as const) {
    c.fillStyle = color
    ellipse(c, 56 + dx, -50 + dy, r, r)
    c.fill()
  }
}

/** Ein guter Zug: Rad, Scooter und Topf an einem Magneten. */
function paintScrap(c: Ctx): void {
  for (const [kind, x, y, scale, angle] of [
    ['wagen', -58, 26, 1.25, -0.3],
    ['rad', 62, 24, 1.3, 0.35],
    ['scooter', 6, 36, 1.35, -0.12],
    ['topf', -22, 62, 0.8, 0.5],
  ] as const) {
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    drawJunk(c, kind, scale)
    c.restore()
  }
  c.strokeStyle = '#c9b98a'
  c.lineWidth = 4
  c.beginPath()
  c.moveTo(0, -110)
  c.lineTo(0, -48)
  c.stroke()
  c.save()
  c.translate(0, -24)
  drawMagnet(c, 1.9)
  c.restore()
}

const drawSprite = createSprites<FishSprite>(FISH_BOX, (c, key) => {
  if (key === 'stiefel') paintBoot(c)
  else if (key === 'schrott') paintScrap(c)
  else if (key === 'ente') paintDuck(c)
  else paintFish(c, key)
})

/** `length` ist die Länge im Bild. Mit `shadow` nur als Umriss in der Farbe. */
export function drawFish(c: Ctx, sprite: FishSprite, length: number, shadow?: string): void {
  drawSprite(c, sprite, length / 290, shadow)
}

const HOOK_AT: Record<Exclude<FishSprite, Scaly>, readonly [number, number]> = {
  stiefel: [-19, -86],
  schrott: [0, -110],
  ente: [38, -84],
}

/** Maul im selben Maßstab wie `drawFish`, dort sitzt der Haken. */
export function mouthOf(sprite: FishSprite, length: number): { x: number; y: number } {
  const [x, y] =
    sprite === 'stiefel' || sprite === 'schrott' || sprite === 'ente'
      ? HOOK_AT[sprite]
      : LOOKS[sprite].mouth[0]
  return { x: (x * length) / 290, y: (y * length) / 290 }
}
