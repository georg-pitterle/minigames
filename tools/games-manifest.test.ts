import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { readGames } from './games-manifest'

const okRoot = fileURLToPath(new URL('./__fixtures__/ok/', import.meta.url))
const badRoot = fileURLToPath(new URL('./__fixtures__/bad/', import.meta.url))
const emptyRoot = fileURLToPath(new URL('./__fixtures__/', import.meta.url))
const badTitleRoot = fileURLToPath(new URL('./__fixtures__/bad-title/', import.meta.url))
const badTagsRoot = fileURLToPath(new URL('./__fixtures__/bad-tags/', import.meta.url))
const noIconRoot = fileURLToPath(new URL('./__fixtures__/no-icon/', import.meta.url))

describe('readGames', () => {
  it('liest alle Manifeste und sortiert nach Titel', () => {
    expect(readGames(okRoot).map((game) => game.id)).toEqual(['zebra', 'demo'])
  })

  it('überspringt Ordner ohne game.json', () => {
    expect(readGames(okRoot).map((game) => game.id)).not.toContain('broken')
  })

  it('liefert eine leere Liste, wenn es kein games-Verzeichnis gibt', () => {
    expect(readGames(emptyRoot)).toEqual([])
  })

  it('lehnt ein Manifest ab, dessen id nicht zum Ordner passt', () => {
    expect(() => readGames(badRoot)).toThrow(/passt nicht zum Ordner/)
  })

  it('lehnt ein Manifest ohne title ab', () => {
    expect(() => readGames(badTitleRoot)).toThrow(/title fehlt/)
  })

  it('lehnt tags ab, die keine Liste von Strings sind', () => {
    expect(() => readGames(badTagsRoot)).toThrow(/tags muss eine Liste/)
  })

  it('lehnt ein Spiel ohne icon.svg ab', () => {
    expect(() => readGames(noIconRoot)).toThrow(/demo: icon\.svg fehlt/)
  })
})
