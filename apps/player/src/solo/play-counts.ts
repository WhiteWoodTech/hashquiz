import type { Outcome } from '@hashquiz/core'

type FetchCount = (deckId: string) => Promise<Outcome<number>>

// One request per deck and page load: going back to the home reuses the counts already fetched.
const cache = new Map<string, Promise<number | null>>()

/**
 * Finished solo runs of each deck, fetched in parallel. `onCount` is called as each count arrives, so the cards
 * fill in one by one and never wait for the slowest; a failed count is skipped (the card shows none).
 */
export function fetchPlayCounts(
  deckIds: string[],
  fetchCount: FetchCount,
  onCount: (deckId: string, count: number) => void,
): Promise<void> {
  return Promise.all(deckIds.map(async id => {
    let pending = cache.get(id)
    if (!pending) {
      pending = fetchCount(id).then(r => (r.ok ? r.value : null), () => null)
      cache.set(id, pending)
      // A failure is not cached: the next page view tries again.
      void pending.then(n => { if (n === null) cache.delete(id) })
    }
    const n = await pending
    if (n !== null) onCount(id, n)
  })).then(() => {})
}

/** Test helper: forgets every fetched count. */
export function resetPlayCounts(): void { cache.clear() }
