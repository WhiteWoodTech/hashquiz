import { describe, test, expect, beforeEach } from 'bun:test'
import { fetchPlayCounts, resetPlayCounts } from '../src/solo/play-counts'

beforeEach(resetPlayCounts)

describe('fetchPlayCounts', () => {
  test('reports each count as it arrives and skips failures', async () => {
    const got: [string, number][] = []
    await fetchPlayCounts(['a', 'b', 'c'], async id => (id === 'b' ? { ok: false, error: 'down' } : { ok: true, value: id === 'a' ? 3 : 0 }), (id, n) => got.push([id, n]))
    expect(got.sort()).toEqual([['a', 3], ['c', 0]])
  })

  test('fetches a deck once per page load, retries a failed one', async () => {
    const calls: string[] = []
    let fail = true
    const fetchCount = async (id: string) => {
      calls.push(id)
      if (id === 'b' && fail) return { ok: false as const, error: 'down' }
      return { ok: true as const, value: 1 }
    }
    await fetchPlayCounts(['a', 'b'], fetchCount, () => {})
    fail = false
    const got: string[] = []
    await fetchPlayCounts(['a', 'b'], fetchCount, id => got.push(id))
    expect(calls.sort()).toEqual(['a', 'b', 'b'])
    expect(got.sort()).toEqual(['a', 'b'])
  })

  test('a rejected request counts as a failure', async () => {
    const got: string[] = []
    await fetchPlayCounts(['a'], () => Promise.reject(new Error('offline')), id => got.push(id))
    expect(got).toEqual([])
  })
})
