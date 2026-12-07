import { describe, expect, test } from 'bun:test'
import { decksForTag, legacyTagPath, parseDeckPath, playerBaseUrl, soloUrl, tagCounts, tagForSlug, tagPath, type BrowsableDeck } from '../src/deck-browse'

const deck = (id: string, tags: string[], extra: Partial<BrowsableDeck['quiz']['meta']> = {}, n = 4): BrowsableDeck => ({
  id,
  name: id,
  quiz: {
    meta: { title: id.toUpperCase(), tags, ...extra },
    questions: Array.from({ length: n }, (_, i) => ({ difficulty: i % 2 ? ('hard' as const) : ('easy' as const) })),
  },
})
const decks = [deck('a', ['git', 'dev']), deck('b', ['git']), deck('c', ['docker', 'dev', 'dev']), deck('d', [])]

describe('tagCounts', () => {
  test('unique tags with deck counts, most used first then alphabetical', () => {
    expect(tagCounts(decks)).toEqual([
      { tag: 'dev', count: 2 },
      { tag: 'git', count: 2 },
      { tag: 'docker', count: 1 },
    ])
  })
  test('no decks, no tags', () => {
    expect(tagCounts([])).toEqual([])
  })
})

describe('decksForTag', () => {
  test('keeps decks carrying the tag, in order', () => {
    expect(decksForTag(decks, 'git').map((d) => d.id)).toEqual(['a', 'b'])
  })
  test('unknown tag gives an empty list', () => {
    expect(decksForTag(decks, 'nope')).toEqual([])
  })
})

describe('tag routes', () => {
  test('tag pages live at <base>tag/<slug>, slug shared with the catalogue', () => {
    expect(tagPath('Gen AI')).toBe('/host/tag/gen-ai')
    expect(tagPath('git', '/')).toBe('/tag/git')
    expect(parseDeckPath('/host/tag/gen-ai')).toEqual({ kind: 'tag', slug: 'gen-ai' })
    expect(parseDeckPath('/host/tag/gen-ai/')).toEqual({ kind: 'tag', slug: 'gen-ai' })
    expect(parseDeckPath(tagPath('日本'))).toEqual({ kind: 'tag', slug: '日本' })
  })
  test('other paths are the list', () => {
    expect(parseDeckPath('/host/')).toEqual({ kind: 'list' })
    expect(parseDeckPath('/host/tag/')).toEqual({ kind: 'list' })
    expect(parseDeckPath('/host/tag/a/b')).toEqual({ kind: 'list' })
    expect(parseDeckPath('/host/tag/%E0%A4%A')).toEqual({ kind: 'list' })
  })
  test('a slug finds its tag back', () => {
    const tagged = [deck('x', ['Gen AI', '日本'])]
    expect(tagForSlug(tagged, 'gen-ai')).toBe('Gen AI')
    expect(tagForSlug(tagged, '日本')).toBe('日本')
    expect(tagForSlug(tagged, 'nope')).toBeUndefined()
  })
  test('legacy #/tag/<tag> links map to the tag path', () => {
    expect(legacyTagPath('#/tag/conference')).toBe('/host/tag/conference')
    expect(legacyTagPath('#/tag/c%2B%2B%20%26%20co')).toBe('/host/tag/c-co')
    expect(legacyTagPath('#/other')).toBeNull()
    expect(legacyTagPath('#/tag/%E0%A4%A')).toBeNull()
  })
})

describe('soloUrl', () => {
  test('joins base and solo path with exactly one slash', () => {
    const want = 'https://x.app/quiz/docker/quiz'
    expect(soloUrl('docker/quiz', 'https://x.app/')).toBe(want)
    expect(soloUrl('docker/quiz', 'https://x.app')).toBe(want)
  })
})

describe('playerBaseUrl', () => {
  const loc = { protocol: 'http:', hostname: '192.168.1.20', origin: 'http://192.168.1.20:3031' }
  test('the configured player URL wins', () => {
    expect(playerBaseUrl({ dev: true, playerUrl: 'https://p.app/' }, loc)).toBe('https://p.app/')
  })
  test('dev defaults to the player Vite server on :3032, same host', () => {
    expect(playerBaseUrl({ dev: true, playerUrl: '' }, loc)).toBe('http://192.168.1.20:3032/')
    expect(soloUrl('docker-fundamentals', playerBaseUrl({ dev: true }, loc)))
      .toBe('http://192.168.1.20:3032/quiz/docker-fundamentals')
  })
  test('production defaults to the same origin', () => {
    expect(playerBaseUrl({ dev: false }, { protocol: 'https:', hostname: 'q.app', origin: 'https://q.app' }))
      .toBe('https://q.app/')
  })
})
