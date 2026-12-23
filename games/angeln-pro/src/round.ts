import type { Rng } from './random'
import type { Fish } from './species'
import type { Press } from './water'

/** Kurzer Hinweis im Bild, Texte in `texts.ts`. */
export type NewsKey =
  | 'neues eis'
  | 'zu frueh'
  | 'verpasst'
  | 'eis bricht'
  | 'seil riss'
  | 'nichts dran'
  | 'geborgen'
  | 'trostpreis'
  | 'hauptpreis'
  | 'laicher'
  | 'baer nimmt'
  | 'baer satt'
  | 'baer hungrig'
  | 'korb leer'
  | 'roh'
  | 'verkocht'
  | 'serviert'
  | 'ausbruch'

/** Ereignis für den Ton. `n` zählt hoch, damit zweimal dasselbe hintereinander auffällt. */
export type CueName =
  | 'tippen'
  | 'bohren'
  | 'echo'
  | 'bruch'
  | 'zupfen'
  | 'biss'
  | 'haken'
  | 'platsch'
  | 'klonk'
  | 'riss'
  | 'heben'
  | 'tausch'
  | 'gut'
  | 'schlecht'
  | 'netz'
  | 'daneben'
  | 'baer'
  | 'zisch'
  | 'grollen'
  | 'ausbruch'

/** Was jede eigenständige Runde mitführt. */
export type RoundBase = {
  time: number
  cue: { n: number; name: CueName }
  news: { key: NewsKey; time: number } | null
  /** Übrige Versuche und bisher Geschafftes. */
  left: number
  scored: number
}

export type Result = {
  fish: Fish
  stars: number
  /** Dritte Angabe auf der Fangkarte, je Art anders gelesen. */
  extra: number
}

/**
 * Level mit eigenem Ablauf, ohne Wurf und Drill. Die Runde führt ihre Phasen selbst und meldet
 * über `outcome` erst dann ein Ende, wenn auch dessen Animation vorbei ist.
 */
export interface Round<S extends RoundBase> {
  start(rng: Rng): S
  press(state: S, press: Press, rng: Rng): S
  tick(state: S, dt: number, rng: Rng): S
  outcome(state: S): Result | 'verloren' | null
}

export const NEWS_SECONDS = 2.6

export function createBase(left: number): RoundBase {
  return { time: 0, cue: { n: 0, name: 'tippen' }, news: null, left, scored: 0 }
}

export const cue = <S extends RoundBase>(state: S, name: CueName): S => ({
  ...state,
  cue: { n: state.cue.n + 1, name },
})

export const tell = <S extends RoundBase>(state: S, key: NewsKey): S => ({
  ...state,
  news: { key, time: 0 },
})

/** Uhr und Hinweis laufen in jeder Runde gleich. */
export function age<S extends RoundBase>(state: S, dt: number): S {
  const news = state.news && { ...state.news, time: state.news.time + dt }
  return {
    ...state,
    time: state.time + dt,
    news: news && news.time < NEWS_SECONDS ? news : null,
  }
}
