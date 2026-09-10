import { beforeEach, describe, expect, it } from 'vitest'
import { createScoreStore } from './storage'

const KEY = 'walker:v1:scores'

function createMemoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear: () => map.clear(),
    getItem: (key) => map.get(key) ?? null,
    key: (index) => [...map.keys()][index] ?? null,
    removeItem: (key) => {
      map.delete(key)
    },
    setItem: (key, value) => {
      map.set(key, value)
    },
  }
}

describe('createScoreStore', () => {
  let storage: Storage

  beforeEach(() => {
    storage = createMemoryStorage()
  })

  it('liefert 0 für ein unbekanntes Spiel', () => {
    expect(createScoreStore(storage).best('snake')).toBe(0)
  })

  it('übernimmt einen höheren Punktestand', () => {
    const store = createScoreStore(storage)
    expect(store.submit('snake', 12)).toBe(12)
    expect(store.best('snake')).toBe(12)
  })

  it('behält den bisherigen Bestwert bei einem niedrigeren Ergebnis', () => {
    const store = createScoreStore(storage)
    store.submit('snake', 12)
    expect(store.submit('snake', 5)).toBe(12)
    expect(store.best('snake')).toBe(12)
  })

  it('hält Spiele auseinander', () => {
    const store = createScoreStore(storage)
    store.submit('snake', 12)
    expect(store.best('pong')).toBe(0)
  })

  it('erholt sich von beschädigten Daten', () => {
    storage.setItem(KEY, 'kein json')
    const store = createScoreStore(storage)
    expect(store.best('snake')).toBe(0)
    expect(store.submit('snake', 3)).toBe(3)
  })

  it('ignoriert Einträge, die keine Zahlen sind', () => {
    storage.setItem(KEY, JSON.stringify({ snake: 'viele' }))
    expect(createScoreStore(storage).best('snake')).toBe(0)
  })

  it('ignoriert ein gespeichertes Array', () => {
    storage.setItem(KEY, JSON.stringify([1, 2, 3]))
    expect(createScoreStore(storage).best('snake')).toBe(0)
  })

  it('ignoriert einen gespeicherten Skalar', () => {
    storage.setItem(KEY, JSON.stringify(42))
    expect(createScoreStore(storage).best('snake')).toBe(0)
  })

  it('liefert 0, wenn schon der Lesezugriff wirft', () => {
    const blocked: Storage = {
      ...createMemoryStorage(),
      getItem: () => {
        throw new Error('Storage gesperrt')
      },
    }

    expect(createScoreStore(blocked).best('snake')).toBe(0)
  })

  it('zählt den Punktestand, auch wenn das Schreiben wirft', () => {
    const readOnly: Storage = {
      ...createMemoryStorage(),
      setItem: () => {
        throw new Error('Speicher voll')
      },
    }
    const store = createScoreStore(readOnly)

    expect(store.submit('snake', 9)).toBe(9)
    expect(store.best('snake')).toBe(0)
  })
})
