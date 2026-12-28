import { describe, expect, it } from 'vitest'
import { number, signed } from './format'

describe('number', () => {
  it('kürzt große Zahlen, aber keine kleinen', () => {
    expect(number(999)).toBe('999')
    expect(number(9999)).toBe('9999')
    expect(number(12_345)).toBe('12,3k')
    expect(number(999_999)).toBe('999k')
    expect(number(1_000_000)).toBe('1M')
    expect(number(4.2e21)).toBe('4e21')
  })

  it('bleibt in jeder Größe kurz', () => {
    for (let power = 0; power < 100; power++) {
      expect(number(7.77 * 10 ** power).length).toBeLessThanOrEqual(5)
    }
  })
})

describe('signed', () => {
  it('setzt immer ein Vorzeichen', () => {
    expect(signed(33)).toBe('+33')
    expect(signed(-8)).toBe('−8')
  })
})
