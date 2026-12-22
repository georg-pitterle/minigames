import { describe, expect, it } from 'vitest'
import { normalizeBase } from './base-path'

describe('normalizeBase', () => {
  it('ist ohne Angabe die Wurzel', () => {
    expect(normalizeBase(undefined)).toBe('/')
    expect(normalizeBase('')).toBe('/')
    expect(normalizeBase('/')).toBe('/')
  })

  it('setzt genau einen Schrägstrich vorn und hinten', () => {
    expect(normalizeBase('minigames')).toBe('/minigames/')
    expect(normalizeBase('/minigames')).toBe('/minigames/')
    expect(normalizeBase('//minigames//')).toBe('/minigames/')
    expect(normalizeBase(' /a/b/ ')).toBe('/a/b/')
  })
})
