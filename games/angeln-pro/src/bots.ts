import { type Drill, swell } from './drill'

/** Spielweisen für die Tests: Können muss belohnt werden, Hämmern und Nichtstun nicht. */
export type Cranker = (drill: Drill, sinceCrank: number) => boolean

/** Kurbelt in Pausen, hält in der Flucht nur Spannung und schont die Schnur auf dem Kamm. */
export const skilled: Cranker = (drill, since) => {
  if (since < 0.2) return false
  const limit = drill.running ? (drill.tuning.reeds ? 0.72 : 0.5) : 0.68
  return drill.tension < limit - 0.1 * Math.max(0, swell(drill))
}
export const masher: Cranker = (_, since) => since >= 0.13
export const metronome =
  (perSecond: number): Cranker =>
  (_, since) =>
    since >= 1 / perSecond
export const sleeper: Cranker = () => false
