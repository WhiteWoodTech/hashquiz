import { tagSlug } from '@hashquiz/core/decks'

/**
 * Player routes (history routing, every page also written as a static file by `hashquiz build`):
 *
 * - `/` and `/quiz`: the home (solo / room toggle, quiz cards, top tags);
 * - `/quiz/<slug>`: a quiz page, solo mode by default (pseudo form, leaderboard);
 * - `/quiz/<slug>/host`: the same page in room mode (join form, « Créer un salon » for this quiz);
 * - `/quiz/<slug>/solo`: the solo run (questions, end screen);
 * - `/tags` and `/tags/<tag>`: every tag, the quizzes of one tag.
 *
 * Older links are rewritten in place (see `legacyRedirect`).
 */
export type Route =
  | { kind: 'home'; catalog: boolean }
  | { kind: 'quiz'; slug: string; mode: QuizMode }
  | { kind: 'tags' }
  | { kind: 'tag'; slug: string }

/** `intro`: solo intro (default), `room`: join a room, `play`: the solo run. */
export type QuizMode = 'intro' | 'room' | 'play'

/** The player's home: any unknown path shows it too. */
export const MENU_PATH = '/'
export const CATALOG_PATH = '/quiz'
export const TAGS_PATH = '/tags'

/** `/quiz/<slug>`, `/quiz/<slug>/host` or `/quiz/<slug>/solo` (slugs are URL-safe, see `deckSlugs` in @hashquiz/core). */
export function quizPath(slug: string, mode: QuizMode = 'intro'): string {
  return `${CATALOG_PATH}/${slug}${mode === 'room' ? '/host' : mode === 'play' ? '/solo' : ''}`
}

/** `/tags/<tag slug>`, the slug of the host tag pages. */
export const tagPath = (tag: string): string => `${TAGS_PATH}/${tagSlug(tag)}`

const decode = (s: string): string | null => {
  try {
    return decodeURIComponent(s)
  } catch {
    return null
  }
}

/** The route of a path; trailing slashes are allowed, malformed paths read as the home. */
export function parseRoute(pathname: string): Route {
  const path = decode(pathname.replace(/\/+$/, '')) ?? ''
  if (path === CATALOG_PATH) return { kind: 'home', catalog: true }
  if (path === TAGS_PATH) return { kind: 'tags' }
  if (path.startsWith(`${TAGS_PATH}/`)) {
    const slug = path.slice(TAGS_PATH.length + 1)
    return slug && !slug.includes('/') ? { kind: 'tag', slug } : { kind: 'home', catalog: false }
  }
  if (path.startsWith(`${CATALOG_PATH}/`)) {
    let slug = path.slice(CATALOG_PATH.length + 1)
    let mode: QuizMode = 'intro'
    // A nested slug never ends with `solo` or `host` (deckSlugs), so the suffix is always a mode.
    const m = /^(.+)\/(solo|host)$/.exec(slug)
    if (m) {
      slug = m[1]!
      mode = m[2] === 'solo' ? 'play' : 'room'
    }
    if (slug && !slug.startsWith('tag/')) return { kind: 'quiz', slug, mode }
  }
  return { kind: 'home', catalog: false }
}

/**
 * Where an older link now lives, or null: `/solo/<slug>` (1.0 betas) → `/quiz/<slug>`, the former catalogue tag
 * pages `/quiz/tag/<tag>/` → `/tags/<tag>`. Old `#/solo/<deck id>` links need the deck list: see `parseLegacySoloHash`.
 */
export function legacyRedirect(pathname: string): string | null {
  const solo = /^\/solo\/(.+?)\/*$/.exec(pathname)
  if (solo) return quizPath(solo[1]!)
  const tag = /^\/quiz\/tag\/([^/]+)\/*$/.exec(pathname)
  if (tag) return `${TAGS_PATH}/${tag[1]}`
  return null
}

const LEGACY_HASH = '#/solo/'

/**
 * The deck key of a pre-1.0 hash link, `#/solo/<url-encoded deck id>` (e.g. `#/solo/docker%2Findex.hashquiz.md`),
 * so shared links keep working; null for any other hash.
 */
export function parseLegacySoloHash(hash: string): string | null {
  if (!hash.startsWith(LEGACY_HASH)) return null
  return decode(hash.slice(LEGACY_HASH.length)) || null
}

/** In-app navigation without a page load; App.vue follows `popstate`. `replace` adds no history entry. */
export function navigate(path: string, { replace = false } = {}): void {
  if (path === location.pathname && !location.hash) return
  if (replace) history.replaceState(null, '', path)
  else {
    history.pushState(null, '', path)
    window.scrollTo(0, 0)
  }
  window.dispatchEvent(new PopStateEvent('popstate'))
}

/** Click handler for in-app links: a plain left click navigates in place; modified clicks (new tab…) are left alone. */
export function followLink(e: MouseEvent): void {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  const href = (e.currentTarget as HTMLAnchorElement | null)?.getAttribute('href')
  if (!href || /^[a-z]+:/i.test(href)) return
  e.preventDefault()
  navigate(href)
}
