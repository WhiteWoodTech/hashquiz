import type { RankedRun } from '@hashquiz/core'
import { formatDuration } from './format'

/**
 * The records shown on a quiz page, from the leaderboard already fetched (its best runs, score first): the
 * highest score, and the fastest finish among those runs, so a rushed run with no correct answer never counts.
 */
export function soloRecords(top: RankedRun[]): { value: string; label: string }[] {
  if (!top.length) return []
  const best = top[0]!
  const fastest = Math.min(...top.map(r => r.totalTimeMs))
  return [
    { value: String(best.score), label: 'meilleur score' },
    { value: formatDuration(fastest), label: 'plus rapide' },
  ]
}
