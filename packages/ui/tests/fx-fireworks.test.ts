import { describe, expect, test } from 'bun:test'
import { type Burst, fireBurst, MAX_SPARKS } from '../src/fx/fireworks'
import type { Frame } from '../src/fx/loop'

const frame = { w: 390, h: 844, t: 1, dt: 0 } as Frame

describe('fireBurst', () => {
  test('adds a burst with the requested sparks, stamped with the scene time', () => {
    const bursts: Burst[] = []
    fireBurst(frame, bursts, 10, 20, 1, 'red', 70)
    expect(bursts).toHaveLength(1)
    expect(bursts[0]).toMatchObject({ x: 10, y: 20, at: 1, scale: 1, color: 'red' })
    expect(bursts[0]!.sparks).toHaveLength(70)
  })

  test('never goes over MAX_SPARKS live sparks', () => {
    const bursts: Burst[] = []
    for (let i = 0; i < 10; i++) fireBurst(frame, bursts, 0, 0, 1, 'red', 70)
    expect(bursts.reduce((n, b) => n + b.sparks.length, 0)).toBe(MAX_SPARKS)
  })
})
