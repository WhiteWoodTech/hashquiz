import { describe, test, expect } from 'bun:test'
import { soloRecords } from '../src/solo/records'

const run = (score: number, totalTimeMs: number) => ({ id: `${score}-${totalTimeMs}`, pseudo: `p${score}-${totalTimeMs}`, score, totalTimeMs, finishedAt: '2026-12-07T00:00:00Z' })

describe('soloRecords', () => {
  test('no runs, no records', () => {
    expect(soloRecords([])).toEqual([])
  })
  test('highest score from the first run, fastest finish among the leaderboard runs', () => {
    expect(soloRecords([run(900, 95_000), run(700, 41_000), run(700, 60_000)])).toEqual([
      { value: '900', label: 'meilleur score', by: 'p900-95000' },
      { value: '0:41', label: 'plus rapide', by: 'p700-41000' },
    ])
  })
})
