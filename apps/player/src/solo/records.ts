import type { RankedRun } from '@hashquiz/core'
import { formatDuration } from './format'

/**
 * The records shown on a quiz page, from the leaderboard already fetched (its best runs, score first): the
 * highest score, and the fastest finish among those runs, so a rushed run with no correct answer never counts.
 */
export function soloRecords(top: RankedRun[]): { value: string; label: string; by: string }[] {
  if (!top.length) return []
  const best = top[0]!
  // The first of the fastest runs in leaderboard order: on a tie, the better score wins.
  const fastest = top.reduce((a, r) => (r.totalTimeMs < a.totalTimeMs ? r : a))
  return [
    { value: String(best.score), label: 'meilleur score', by: best.pseudo },
    { value: formatDuration(fastest.totalTimeMs), label: 'plus rapide', by: fastest.pseudo },
  ]
}
