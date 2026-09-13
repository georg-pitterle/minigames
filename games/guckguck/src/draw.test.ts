import { describe, expect, it } from 'vitest'
import { foundBounce, wiggleAngle } from './draw'
import { FOUND_SECONDS, WIGGLE_SECONDS } from './logic'

describe('wiggleAngle', () => {
  it('beginnt und endet gerade und bleibt unter 0,14 rad', () => {
    expect(wiggleAngle(0)).toBeCloseTo(0)
    expect(wiggleAngle(WIGGLE_SECONDS)).toBeCloseTo(0)
    for (let age = 0; age <= WIGGLE_SECONDS; age += 0.013) {
      expect(Math.abs(wiggleAngle(age))).toBeLessThanOrEqual(0.14)
    }
  })
})

describe('foundBounce', () => {
  it('hüpft zwischen normaler und 1,18-facher Größe und kommt zur Ruhe', () => {
    for (let time = 0; time <= FOUND_SECONDS; time += 0.017) {
      const scale = foundBounce(time)
      expect(scale).toBeGreaterThanOrEqual(1)
      expect(scale).toBeLessThanOrEqual(1.18)
    }
    expect(foundBounce(FOUND_SECONDS)).toBeCloseTo(1)
  })
})
