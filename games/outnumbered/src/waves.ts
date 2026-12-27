/** Nach dieser Welle ist die Schlacht gewonnen; danach geht es auf Wunsch endlos weiter. */
export const LAST_WAVE = 10

export type Wave = {
  count: number
  hp: number
  /** Soldaten, die ein durchgekommener Gegner mitnimmt; Bruchteile sammeln sich an. */
  bite: number
  giants: number
  giantHp: number
  giantBite: number
  speed: number
}

export function waveOf(number: number): Wave {
  const n = number - 1
  const hp = Math.round(0.55 * 1.8 ** n * 100) / 100
  const count = Math.min(480, 120 + 45 * n)
  return {
    count,
    hp,
    bite: Math.max(0.5, hp / 3),
    giants: 1 + Math.floor(n / 4),
    giantHp: Math.round((count * hp * 0.3) / (1 + Math.floor(n / 4))),
    giantBite: Math.ceil(7 * hp),
    speed: 0.85 + Math.min(0.35, 0.03 * n),
  }
}

/** Trefferpunkte des wievielten Tors, gezählt ab 0. Das erste wie in der Werbung: 999. */
export function gateHp(index: number): number {
  return index === 0 ? 999 : Math.round(999 * 2.1 ** index)
}

export function barrelValue(index: number): number {
  return Math.round(33 * 1.5 ** index)
}

/** Grundwert einer Werbetafel, ohne Karten. */
export function plateValue(wave: number): number {
  return 1 + Math.floor((wave - 1) / 3)
}
