import { marked } from 'marked'
import DOMPurify from 'dompurify'

type Purifier = Pick<typeof DOMPurify, 'sanitize' | 'isSupported'>

const escapeHtml = (s: string): string =>
  s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/**
 * Markdown → HTML that is safe for `v-html`. Explanations come from deck files and, in Supabase mode,
 * from events any room member can send: `marked` keeps raw HTML and `javascript:` links, so its output
 * always goes through DOMPurify. Without a DOM (DOMPurify unsupported) the text is escaped instead.
 */
export function renderMarkdown(src: string | undefined, purify: Purifier = DOMPurify): string {
  if (!src) return ''
  if (!purify.isSupported) return escapeHtml(src)
  const html = marked.parse(src, { breaks: true, gfm: true, async: false }) as string
  return purify.sanitize(html)
}
