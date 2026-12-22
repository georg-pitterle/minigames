import { describe, expect, it } from 'vitest'
import { emptySave, isOpen, type PlayerSave, readSaves, SAVE_KEY, writeSaves } from './save'

function fakeStorage(raw?: string): () => Storage {
  const map = new Map<string, string>(raw === undefined ? [] : [[SAVE_KEY, raw]])
  const storage = {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
  } as Storage
  return () => storage
}
const blocked = (): Storage => {
  throw new Error('gesperrt')
}
const EMPTY = Array.from({ length: 4 }, emptySave)
const catches = (some: Partial<PlayerSave['catches']>): PlayerSave['catches'] => ({
  ...emptySave().catches,
  ...some,
})
const DONE: PlayerSave = { catches: catches({ steg: 5, bach: 2 }), last: 'bach' }

describe('Speichern', () => {
  it('liest, was es geschrieben hat', () => {
    const storage = fakeStorage()
    const saves = [emptySave(), DONE, emptySave(), emptySave()]
    writeSaves(storage, saves)
    expect(readSaves(storage)).toEqual(saves)
  })

  it.each([undefined, '{kaputt', 'null', '{}', '7'])('beginnt bei %s von vorn', (raw) => {
    expect(readSaves(fakeStorage(raw))).toEqual(EMPTY)
  })

  it('setzt nur den Spieler mit kaputtem Eintrag zurück', () => {
    const bad = [
      { catches: { steg: -1, bach: 0 }, last: 'steg' },
      { catches: { steg: 5, bach: 99 }, last: 'steg' },
      { catches: { steg: 5, bach: 0 }, last: 'mond' },
    ]
    expect(readSaves(fakeStorage(JSON.stringify([...bad, DONE])))).toEqual([
      emptySave(),
      emptySave(),
      emptySave(),
      DONE,
    ])
  })

  it('behält alte Stände aus der Zeit mit zwei Stationen', () => {
    const raw = JSON.stringify([{ catches: { steg: 5, bach: 5 }, last: 'bach' }])
    expect(readSaves(fakeStorage(raw))[0]).toEqual({
      catches: { steg: 5, bach: 5, ruderboot: 0, abend: 0, meer: 0 },
      last: 'bach',
    })
  })

  it('stellt niemanden an eine Station, die noch im Nebel liegt', () => {
    const raw = JSON.stringify([{ catches: { steg: 2, bach: 0 }, last: 'bach' }])
    expect(readSaves(fakeStorage(raw))[0]).toEqual({ catches: catches({ steg: 2 }), last: 'steg' })
  })

  it('übersteht gesperrten Speicher', () => {
    expect(readSaves(blocked)).toEqual(EMPTY)
    expect(() => writeSaves(blocked, EMPTY)).not.toThrow()
  })

  it('öffnet den Bach mit genau fünf Fängen am Steg', () => {
    const save = (steg: number): PlayerSave => ({ catches: catches({ steg }), last: 'steg' })
    expect(isOpen(save(0), 'steg')).toBe(true)
    expect(isOpen(save(4), 'bach')).toBe(false)
    expect(isOpen(save(5), 'bach')).toBe(true)
  })
})
