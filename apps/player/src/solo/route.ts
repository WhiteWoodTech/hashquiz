const PREFIX = '/solo/'
const LEGACY_PREFIX = '#/solo/'

/** The player's home (join screen + solo catalog): any path that is not a solo route leaves the solo screens. */
export const MENU_PATH = '/'

/** Parses `/solo/<deck slug>` (a trailing slash is allowed); returns null for any other path. */
export function parseSoloPath(pathname: string): { slug: string } | null {
  if (!pathname.startsWith(PREFIX)) return null
  let raw = pathname.slice(PREFIX.length).replace(/\/+$/, '')
  try {
    raw = decodeURIComponent(raw)
  } catch {
    return null
  }
  return raw ? { slug: raw } : null
}

/** Path of a deck's solo intro: `/solo/<slug>` (slugs are URL-safe, see `deckSlugs` in @hashquiz/core). */
export function soloPath(slug: string): string {
  return PREFIX + slug
}

/**
 * The deck key of a pre-1.0 hash link, `#/solo/<url-encoded deck id>` (e.g. `#/solo/docker%2Findex.hashquiz.md`),
 * so shared links keep working; null for any other hash.
 */
export function parseLegacySoloHash(hash: string): string | null {
  if (!hash.startsWith(LEGACY_PREFIX)) return null
  try {
    return decodeURIComponent(hash.slice(LEGACY_PREFIX.length)) || null
  } catch {
    return null
  }
}

/** In-app navigation without a page load; App.vue follows `popstate`. */
export function navigate(path: string): void {
  if (path === location.pathname && !location.hash) return
  history.pushState(null, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

/** Click handler for in-app links: a plain left click navigates in place; modified clicks (new tab…) are left alone. */
export function followLink(e: MouseEvent): void {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  const href = (e.currentTarget as HTMLAnchorElement | null)?.getAttribute('href')
  if (!href) return
  e.preventDefault()
  navigate(href)
}
