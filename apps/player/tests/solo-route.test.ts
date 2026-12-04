import { describe, test, expect } from 'bun:test'
import { MENU_PATH, parseLegacySoloHash, parseSoloPath, soloPath } from '../src/solo/route'

describe('solo route', () => {
  test('round-trips slugs, nested ones included', () => {
    for (const slug of ['docker-fundamentals', 'maxime-lenne/tech-rocks-jour-1']) {
      expect(soloPath(slug)).toBe(`/solo/${slug}`)
      expect(parseSoloPath(soloPath(slug))).toEqual({ slug })
    }
  })
  test('accepts a trailing slash', () => {
    expect(parseSoloPath('/solo/docker/')).toEqual({ slug: 'docker' })
  })
  test('returns null for other paths, empty and malformed slugs', () => {
    for (const path of ['/', '/host/', '/quiz/docker/', '/solo/', '/solo/%E0%A4%A']) expect(parseSoloPath(path)).toBeNull()
  })
  test('the menu path is not a solo route (the end screen\'s Menu button leaves solo)', () => {
    expect(parseSoloPath(MENU_PATH)).toBeNull()
  })
  test('reads the deck id of old hash links, so shared links still open', () => {
    expect(parseLegacySoloHash('#/solo/tech-rocks-jour-1%2Findex.hashquiz.md')).toBe('tech-rocks-jour-1/index.hashquiz.md')
    for (const hash of ['', '#/', '#/solo/', '#/tag/x', '#/solo/%E0%A4%A']) expect(parseLegacySoloHash(hash)).toBeNull()
  })
})
