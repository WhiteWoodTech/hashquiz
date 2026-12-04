import { parseQuizFile } from '@hashquiz/parser'
import type { Quiz } from '@hashquiz/parser'
import type { QuizInfo } from './types'
import { quizFormat, type QuizFormatMeta } from './quiz-format'

/**
 * One deck of the runtime manifest (`decks.json`), written by `hashquiz build` and
 * served by the Vite plugin in dev (`collectDecks` in packages/server/src/web-assets.ts).
 */
export interface DeckManifestEntry {
  /** Path relative to the decks folder, e.g. `docker-fundamentals/index.hashquiz.md`. */
  id: string
  /** Raw `.hashquiz.md` content, parsed in the browser. */
  content: string
}

/** A parsed deck, as both apps list and play it. */
export interface LoadedDeck {
  /** Manifest id (path relative to the decks folder). */
  id: string
  /** URL slug, unique in the manifest (`deckSlugs`): `/solo/<slug>`, `/quiz/<slug>/`. */
  slug: string
  /** Display name: the quiz title, or the id when untitled. */
  name: string
  /** Content hash (`deckVersion`), used to tag stored solo runs. */
  version: string
  quiz: Quiz
}

/** FNV-1a 32-bit over UTF-16 code units, 8 hex chars. Sync, no crypto: identical in Bun, browsers and build scripts. */
export function deckVersion(content: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < content.length; i++) {
    hash ^= content.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

const slugify = (s: string): string =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

/** URL-safe slug of a manifest id: `Docker Basics/index.hashquiz.md` → `docker-basics`, `me/quiz.hashquiz.md` → `me/quiz`. */
export function deckSlug(id: string): string {
  const path = id.replace(/(^|\/)index\.hashquiz\.md$/, '').replace(/\.hashquiz\.md$/, '')
  return path.split('/').map(slugify).filter(Boolean).join('/') || 'quiz'
}

/**
 * URL-safe slug of a tag: `Gen AI` → `gen-ai`; a tag with no ASCII letter or digit is percent-encoded.
 * Same slug in the host tag pages (`/host/tag/<slug>`) and the catalogue (`/quiz/tag/<slug>/`).
 */
export const tagSlug = (tag: string): string => slugify(tag) || encodeURIComponent(tag.toLowerCase())

/**
 * Unique slugs for the manifest ids, independent of their order: ids are taken alphabetically and a slug already
 * used (or `tag`, the catalogue's tag pages) gets `-2`, `-3`… Same result in the player, the host and `hashquiz build`.
 */
export function deckSlugs(ids: readonly string[]): Map<string, string> {
  const used = new Set<string>()
  const slugs = new Map<string, string>()
  for (const id of [...new Set(ids)].sort()) {
    const base = deckSlug(id)
    let slug = base
    for (let i = 2; used.has(slug) || slug === 'tag'; i++) slug = `${base}-${i}`
    used.add(slug)
    slugs.set(id, slug)
  }
  return slugs
}

/** Parses manifest entries, skipping (and logging) the ones that fail to parse; sorted by name. */
export function toDecks(entries: DeckManifestEntry[]): LoadedDeck[] {
  const slugs = deckSlugs(entries.map((e) => e.id))
  return entries
    .flatMap(({ id, content }) => {
      try {
        const quiz = parseQuizFile(content)
        return [{ id, slug: slugs.get(id)!, name: quiz.meta.title || id, version: deckVersion(content), quiz }]
      } catch (e) {
        console.error(`Skipping deck ${id}:`, e)
        return []
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name))
}

/** Fetches and parses a `decks.json` manifest. */
export async function fetchDecks(url: string, fetchFn: typeof fetch = fetch): Promise<LoadedDeck[]> {
  const res = await fetchFn(url)
  if (!res.ok) throw new Error(`Failed to load ${url}: ${res.status}`)
  return toDecks((await res.json()) as DeckManifestEntry[])
}

/** The part of a deck that deck cards and info panels need. */
export interface BrowsableDeck {
  id: string
  name: string
  quiz: {
    meta: QuizFormatMeta & {
      title: string
      description?: string
      tags: string[]
      maxQuestions?: number
      targetDifficulty?: 'easy' | 'medium' | 'hard'
    }
    questions: { difficulty: 'easy' | 'medium' | 'hard' }[]
  }
}

/** Card data for a deck, in the shape of the lobby info panel. */
export function deckInfo(deck: BrowsableDeck): QuizInfo {
  const { meta, questions } = deck.quiz
  const total = questions.length
  const pct = (d: 'easy' | 'medium' | 'hard') =>
    Math.round((questions.filter((q) => q.difficulty === d).length / (total || 1)) * 100)
  return {
    title: meta.title || deck.name,
    ...(meta.description !== undefined && { description: meta.description }),
    tags: meta.tags,
    totalQuestions: meta.maxQuestions !== undefined ? Math.min(meta.maxQuestions, total) : total,
    ...(meta.targetDifficulty !== undefined && { targetDifficulty: meta.targetDifficulty }),
    difficultyDistribution: { easy: pct('easy'), medium: pct('medium'), hard: pct('hard') },
    ...quizFormat(meta, total),
  }
}
