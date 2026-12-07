import { tagSlug, type BrowsableDeck } from '@hashquiz/core/decks'

// deckInfo and the tag helpers live in @hashquiz/core so the player pages use the same card data and tag pages.
export { deckInfo, decksForTag, tagCounts, tagForSlug, type BrowsableDeck, type TagCount } from '@hashquiz/core/decks'

export type DeckRoute = { kind: 'list' } | { kind: 'tag'; slug: string }

const decodeSegment = (s: string): string | null => {
  try {
    return decodeURIComponent(s)
  } catch {
    return null
  }
}

/** Path of a tag page under the host base: `/host/tag/<tagSlug>` (`tagSlug` in @hashquiz/core, as the catalogue). */
export const tagPath = (tag: string, base = '/host/'): string => `${base.replace(/\/*$/, '/')}tag/${tagSlug(tag)}`

/** History route: `<base>tag/<slug>` (trailing slash allowed) is a tag page, anything else the full list. */
export function parseDeckPath(pathname: string, base = '/host/'): DeckRoute {
  const prefix = `${base.replace(/\/*$/, '/')}tag/`
  if (!pathname.startsWith(prefix)) return { kind: 'list' }
  const slug = decodeSegment(pathname.slice(prefix.length).replace(/\/$/, ''))
  return slug && !slug.includes('/') ? { kind: 'tag', slug } : { kind: 'list' }
}

/** Path replacing a legacy `#/tag/<tag>` link (tag pages lived on the hash before), or null for any other hash. */
export function legacyTagPath(hash: string, base = '/host/'): string | null {
  const m = /^#\/tag\/(.+)$/.exec(hash)
  const tag = m ? decodeSegment(m[1]!) : null
  return tag ? tagPath(tag, base) : null
}

/** Player-app link to a deck's page, solo mode by default: `<base>/quiz/<slug>` (same format as the player `quizPath`). */
export const soloUrl = (slug: string, playerBase: string): string =>
  `${playerBase.replace(/\/+$/, '')}/quiz/${slug}`

/** Player dev server port (apps/player/vite.config.ts). */
export const PLAYER_DEV_PORT = 3032

/**
 * Base URL of the player app: the runtime `playerUrl` (`HASHQUIZ_PLAYER_URL`, `VITE_PLAYER_URL`, …) when set;
 * otherwise the player Vite server on :3032 in dev (the host runs on :3031), and the same origin in
 * production (player at `/`, host at `/host`).
 */
export function playerBaseUrl(
  opts: { dev: boolean; playerUrl?: string | undefined },
  loc: { protocol: string; hostname: string; origin: string },
): string {
  if (opts.playerUrl) return opts.playerUrl
  if (opts.dev) return `${loc.protocol}//${loc.hostname}:${PLAYER_DEV_PORT}/`
  return `${loc.origin}/`
}
