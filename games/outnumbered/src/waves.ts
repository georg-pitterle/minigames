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

/**
 * Der gemeinsame Takt: Fässer, Tafeln, Tore und Gegner wachsen alle damit. Wer zurückliegt, holt
 * mit den nächsten Fässern auf, wer vorne liegt, hat nicht für immer gewonnen.
 */
const GROWTH = 1.45

export function scaleOf(number: number): number {
  return GROWTH ** (number - 1)
}

/**
 * Was Gegner darüber hinaus zäher werden. Das gleichen nur die Karten aus: Feuerkraft und Nachschub
 * wachsen damit zusammen etwa quadratisch, deshalb steigt auch die Zähigkeit auf Dauer quadratisch,
 * anfangs aber sanfter. `balance.test.ts` prüft beide Seiten.
 */
function toughness(number: number): number {
  const n = number - 1
  return 1 + 0.25 * n + (2.5 * n ** 3) / (n + 40)
}

export function waveOf(number: number): Wave {
  const n = number - 1
  const scale = scaleOf(number)
  const hp = 0.55 * scale * toughness(number)
  const count = Math.min(480, 120 + 45 * n)
  const giants = Math.min(4, 1 + Math.floor(n / 4))
  return {
    count,
    hp,
    bite: Math.max(0.5, 0.3 * scale),
    giants,
    giantHp: Math.round((count * hp * 0.3) / giants),
    giantBite: Math.ceil(4 * scale),
    speed: 0.85 + Math.min(0.35, 0.03 * n),
  }
}

/** Trefferpunkte eines Tors, das in dieser Welle aufgestellt wird. Das erste wie in der Werbung. */
export function gateHp(wave: number): number {
  return Math.round(999 * scaleOf(wave) * (1 + 0.15 * (wave - 1)))
}

export function barrelValue(wave: number): number {
  return Math.round(33 * scaleOf(wave))
}

/** Grundwert einer Werbetafel, ohne Karten. */
export function plateValue(wave: number): number {
  return Math.max(1, Math.round(scaleOf(wave)))
}
