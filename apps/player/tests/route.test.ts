import { describe, test, expect } from 'bun:test'
import { legacyRedirect, MENU_PATH, parseLegacySoloHash, parseRoute, quizPath, tagPath } from '../src/route'

describe('player routes', () => {
  test('quiz pages round-trip, nested slugs and modes included', () => {
    for (const slug of ['docker-fundamentals', 'maxime-lenne/tech-rocks-jour-1']) {
      for (const mode of ['intro', 'room', 'play'] as const) {
        expect(parseRoute(quizPath(slug, mode))).toEqual({ kind: 'quiz', slug, mode })
      }
    }
    expect(quizPath('docker')).toBe('/quiz/docker')
    expect(quizPath('docker', 'room')).toBe('/quiz/docker/host')
    expect(quizPath('docker', 'play')).toBe('/quiz/docker/solo')
  })
  test('reads the home, the catalogue and the tag pages, trailing slashes allowed', () => {
    const cases: [string, unknown][] = [
      ['/', { kind: 'home', catalog: false }],
      ['/quiz', { kind: 'home', catalog: true }],
      ['/quiz/', { kind: 'home', catalog: true }],
      ['/quiz/docker/', { kind: 'quiz', slug: 'docker', mode: 'intro' }],
      ['/tags', { kind: 'tags' }],
      ['/tags/gen-ai/', { kind: 'tag', slug: 'gen-ai' }],
      [tagPath('日本'), { kind: 'tag', slug: '日本' }],
    ]
    for (const [path, route] of cases) expect(parseRoute(path)).toEqual(route as never)
  })
  test('anything else is the home', () => {
    for (const path of [MENU_PATH, '/unknown', '/tags/a/b', '/quiz/tag/git', '/solo/docker', '/quiz/%E0%A4%A']) {
      expect(parseRoute(path).kind).toBe('home')
    }
  })
  test('redirects the older links', () => {
    expect(legacyRedirect('/solo/docker')).toBe('/quiz/docker')
    expect(legacyRedirect('/solo/me/quiz/')).toBe('/quiz/me/quiz')
    expect(legacyRedirect('/quiz/tag/gen-ai/')).toBe('/tags/gen-ai')
    for (const path of ['/', '/quiz/docker', '/tags/git', '/solo/']) expect(legacyRedirect(path)).toBeNull()
  })
  test('reads the deck id of old hash links, so shared links still open', () => {
    expect(parseLegacySoloHash('#/solo/tech-rocks-jour-1%2Findex.hashquiz.md')).toBe('tech-rocks-jour-1/index.hashquiz.md')
    for (const hash of ['', '#/', '#/solo/', '#/tag/x', '#/solo/%E0%A4%A']) expect(parseLegacySoloHash(hash)).toBeNull()
  })
})
