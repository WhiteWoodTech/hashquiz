import { describe, expect, test } from 'bun:test'
import { deckInfo, deckSlug, deckSlugs, deckVersion, fetchDecks, toDecks, type BrowsableDeck } from '../src/decks'

const quiz = (title: string) => `---
title: ${title}
---

---
type: single
timer: 20
---

## Q1

- [x] A
- [ ] B
`

describe('deck slugs', () => {
  test('drop the file name and keep folders, URL-safe', () => {
    expect(deckSlug('tech-rocks-jour-1/index.hashquiz.md')).toBe('tech-rocks-jour-1')
    expect(deckSlug('maxime-lenne/my-quiz/index.hashquiz.md')).toBe('maxime-lenne/my-quiz')
    expect(deckSlug('Cours Été/Intro Docker.hashquiz.md')).toBe('cours-ete/intro-docker')
  })
  test('are unique whatever the manifest order', () => {
    const ids = ['A/index.hashquiz.md', 'a/index.hashquiz.md', 'tag/index.hashquiz.md']
    const slugs = deckSlugs(ids)
    expect([...slugs.values()].sort()).toEqual(['a', 'a-2', 'tag-2'])
    expect(deckSlugs([...ids].reverse())).toEqual(slugs)
  })
  test('never end a nested slug with a quiz sub-page name', () => {
    const slugs = deckSlugs(['me/solo/index.hashquiz.md', 'me/host.hashquiz.md', 'solo/index.hashquiz.md'])
    expect([...slugs.values()].sort()).toEqual(['me/host-2', 'me/solo-2', 'solo'])
  })
})

describe('toDecks', () => {
  test('keeps the manifest id, names by title, sorts by name', () => {
    const decks = toDecks([
      { id: 'b/index.hashquiz.md', content: quiz('Beta') },
      { id: 'a/index.hashquiz.md', content: quiz('Alpha') },
    ])
    expect(decks.map(d => [d.id, d.slug, d.name])).toEqual([
      ['a/index.hashquiz.md', 'a', 'Alpha'],
      ['b/index.hashquiz.md', 'b', 'Beta'],
    ])
  })
  test('version is the content hash', () => {
    const content = quiz('X')
    expect(toDecks([{ id: 'x.hashquiz.md', content }])[0]?.version).toBe(deckVersion(content))
  })
  test('untitled deck is named by its id', () => {
    expect(toDecks([{ id: 'x.hashquiz.md', content: quiz('') }])[0]?.name).toBe('x.hashquiz.md')
  })
})

describe('fetchDecks', () => {
  test('parses the fetched manifest', async () => {
    const fake = (async () => Response.json([{ id: 'a.hashquiz.md', content: quiz('A') }])) as unknown as typeof fetch
    expect((await fetchDecks('/decks.json', fake)).map(d => d.id)).toEqual(['a.hashquiz.md'])
  })
  test('rejects on an HTTP error', async () => {
    const fake = (async () => new Response('no', { status: 404 })) as unknown as typeof fetch
    await expect(fetchDecks('/decks.json', fake)).rejects.toThrow(/404/)
  })
})

describe('deckVersion', () => {
  test('is stable and 8 hex chars', () => {
    expect(deckVersion('abc')).toBe('1a47e90b')
    expect(deckVersion('')).toMatch(/^[0-9a-f]{8}$/)
  })
  test('changes with content', () => {
    expect(deckVersion('abc')).not.toBe(deckVersion('abd'))
  })
})

const deck = (extra: Partial<BrowsableDeck['quiz']['meta']> = {}, n = 4): BrowsableDeck => ({
  id: 'a',
  name: 'a',
  quiz: {
    meta: { title: 'A', tags: ['x'], ...extra },
    questions: Array.from({ length: n }, (_, i) => ({ difficulty: i % 2 ? ('hard' as const) : ('easy' as const) })),
  },
})

describe('deckInfo', () => {
  test('maps metadata and difficulty split', () => {
    const info = deckInfo(deck({ description: 'd', targetDifficulty: 'hard' }))
    expect(info).toMatchObject({ title: 'A', description: 'd', tags: ['x'], totalQuestions: 4, targetDifficulty: 'hard' })
    expect(info.difficultyDistribution).toEqual({ easy: 50, medium: 0, hard: 50 })
  })
  test('max-questions caps the count', () => {
    expect(deckInfo(deck({ maxQuestions: 3 })).totalQuestions).toBe(3)
    expect(deckInfo(deck({ maxQuestions: 99 })).totalQuestions).toBe(4)
  })
  test('untitled deck falls back to its name', () => {
    expect(deckInfo(deck({ title: '' })).title).toBe('a')
  })
  test('format: fixed list of every question by default, one-shoot on', () => {
    expect(deckInfo(deck())).toMatchObject({ totalQuestions: 4, poolSize: 4, randomDraw: false, oneShoot: true })
  })
  test('format: max-questions, max-time or target-difficulty draw at random from the deck', () => {
    expect(deckInfo(deck({ maxQuestions: 3 }))).toMatchObject({ totalQuestions: 3, poolSize: 4, randomDraw: true })
    expect(deckInfo(deck({ maxTimeSec: 60 })).randomDraw).toBe(true)
    expect(deckInfo(deck({ targetDifficulty: 'easy' })).randomDraw).toBe(true)
  })
  test('format: one-shoot off is forwarded', () => {
    expect(deckInfo(deck({ oneShoot: false })).oneShoot).toBe(false)
  })
})
