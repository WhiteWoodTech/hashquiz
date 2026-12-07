import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { parseQuizFile, type Quiz } from '@hashquiz/parser'
import { deckSlug, deckSlugs, tagSlug } from '@hashquiz/core/decks'
import type { SeoSettings } from './seo'

/**
 * Static pages written by `hashquiz build` for the player's routes (apps/player/src/route.ts), so every URL opens on
 * any static host without a rewrite rule, and search engines and AI crawlers read each page's title, description
 * and links without JavaScript (the app replaces the static content once started):
 *
 * - `quiz/index.html`: every quiz (the app shows the home);
 * - `quiz/<slug>/index.html`: one quiz, its tags and modes; `quiz/<slug>/host/` and `quiz/<slug>/solo/` (room
 *   mode, solo run) are noindex with the quiz page as canonical;
 * - `tags/index.html` and `tags/<tag>/index.html`: every tag, the quizzes of one tag;
 * - redirects from the older URLs: `solo/<slug>/` (1.0 betas) and `quiz/tag/<tag>/` (former catalogue);
 * - `404.html`.
 *
 * Indexable with `HASHQUIZ_INDEXABLE=true`, noindex otherwise. No page shows a question: the questions and answers
 * stay private to the hosts (see docs/TASKS.md).
 */

export interface CatalogDeck {
  /** Manifest id, e.g. `docker/index.hashquiz.md`. */
  id: string
  /** URL path segment(s), e.g. `docker`. */
  slug: string
  quiz: Quiz
}

export interface CatalogFile {
  /** Path relative to the site root. */
  path: string
  content: string
}

type Lang = 'fr' | 'en'

const TEXT = {
  fr: {
    catalogTitle: 'Tous les quiz',
    catalogIntro: 'Quiz multijoueurs en temps réel, écrits en Markdown. Lancez-en un sur grand écran, les joueurs répondent depuis leur téléphone.',
    quizzes: 'Quiz',
    tags: 'Tags',
    tagsIntro: 'Les quiz par thème.',
    questions: (n: number) => `${n} question${n > 1 ? 's' : ''}`,
    perGame: (n: number) => `${n} par partie`,
    difficulty: { easy: 'facile', medium: 'moyen', hard: 'difficile' },
    by: 'par',
    solo: 'Jouable en solo',
    playSolo: 'Jouer en solo',
    joinRoom: 'Rejoindre un salon',
    tag: (t: string) => `Quiz sur ${t}`,
    moved: 'Cette page a déménagé',
    notFound: 'Page introuvable',
    notFoundText: 'Cette page n\'existe pas. Les quiz sont tous sur la page d\'accueil.',
  },
  en: {
    catalogTitle: 'All quizzes',
    catalogIntro: 'Real-time multiplayer quizzes written in Markdown. Run one on a big screen, players answer from their phones.',
    quizzes: 'Quizzes',
    tags: 'Tags',
    tagsIntro: 'Quizzes by topic.',
    questions: (n: number) => `${n} question${n > 1 ? 's' : ''}`,
    perGame: (n: number) => `${n} per game`,
    difficulty: { easy: 'easy', medium: 'medium', hard: 'hard' },
    by: 'by',
    solo: 'Playable solo',
    playSolo: 'Play solo',
    joinRoom: 'Join a room',
    tag: (t: string) => `${t} quizzes`,
    moved: 'This page has moved',
    notFound: 'Page not found',
    notFoundText: 'This page does not exist. Every quiz is on the home page.',
  },
} as const

export { deckSlug, tagSlug }

/** Parses the manifest into decks with unique slugs, sorted by title. */
export function catalogDecks(entries: { id: string; content: string }[]): CatalogDeck[] {
  // Same slugs as the player's `/quiz/<slug>` route (deckSlugs in @hashquiz/core).
  const slugs = deckSlugs(entries.map((e) => e.id))
  return entries
    .map(({ id, content }) => ({ id, slug: slugs.get(id)!, quiz: parseQuizFile(content) }))
    .sort((a, b) => (a.quiz.meta.title || a.id).localeCompare(b.quiz.meta.title || b.id))
}

const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** JSON for a `<script type="application/ld+json">`: no `</script>` break-out. */
const ldJson = (data: unknown): string => JSON.stringify(data).replace(/</g, '\\u003c')

function difficultyOf(quiz: Quiz): 'easy' | 'medium' | 'hard' {
  if (quiz.meta.targetDifficulty) return quiz.meta.targetDifficulty
  const score = { easy: 1, medium: 2, hard: 3 }
  const avg = quiz.questions.reduce((s, q) => s + score[q.difficulty], 0) / (quiz.questions.length || 1)
  return avg < 1.67 ? 'easy' : avg < 2.34 ? 'medium' : 'hard'
}

const abs = (seo: SeoSettings, path: string): string => (seo.siteUrl ? `${seo.siteUrl}${path}` : path)

/** Player paths (apps/player/src/route.ts). */
const quizPath = (slug: string): string => `/quiz/${slug}`
const tagPath = (key: string): string => `/tags/${key}`

/** Groups decks by tag slug; the label is the first spelling met. */
function decksByTag<D extends { quiz: Quiz }>(decks: D[]): Map<string, { label: string; decks: D[] }> {
  const byTag = new Map<string, { label: string; decks: D[] }>()
  for (const d of decks) {
    for (const tag of new Set(d.quiz.meta.tags)) {
      const key = tagSlug(tag)
      const entry = byTag.get(key) ?? { label: tag, decks: [] }
      entry.decks.push(d)
      byTag.set(key, entry)
    }
  }
  return byTag
}

/** Most used first, then alphabetical (as the tag lists of both apps). */
const byUse = <D>(byTag: Map<string, { label: string; decks: D[] }>) =>
  [...byTag].sort(([, a], [, b]) => b.decks.length - a.decks.length || a.label.localeCompare(b.label))

const langOf = (seo: SeoSettings): Lang => (seo.lang?.toLowerCase().startsWith('fr') ? 'fr' : 'en')

const tagDescription = (lang: Lang, label: string, tagged: CatalogDeck[]): string =>
  `${TEXT[lang].tag(label)} : ${tagged.map((d) => d.quiz.meta.title || d.id).join(', ')}`

function breadcrumbLd(seo: SeoSettings, items: { name: string; path: string }[]): unknown {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: abs(seo, c.path) })),
  }
}

function quizLd(seo: SeoSettings, d: CatalogDeck): unknown {
  const { meta } = d.quiz
  return {
    '@context': 'https://schema.org',
    '@type': 'Quiz',
    name: meta.title || d.id,
    ...(meta.description && { description: meta.description.trim() }),
    url: abs(seo, quizPath(d.slug)),
    inLanguage: seo.lang ?? 'en',
    isAccessibleForFree: true,
    educationalLevel: difficultyOf(d.quiz),
    ...(meta.tags.length && { keywords: meta.tags.join(', ') }),
    ...(meta.author && { author: { '@type': 'Person', name: meta.author } }),
  }
}

interface PlayerPageOptions {
  /** Path the file is served at, e.g. `/quiz/docker`. */
  path: string
  title: string
  description: string
  /** Static content of `#app`, read without JavaScript. */
  body: string
  /** Indexable when the site is (`HASHQUIZ_INDEXABLE=true`); game screens never are. */
  indexable: boolean
  /** Canonical path, the page itself by default. */
  canonical?: string
  ld?: unknown[]
}

/** The player page (`index.html` as built, theme linked) for one route: head, robots and static content. */
function playerPage(html: string, seo: SeoSettings, o: PlayerPageOptions): string {
  const url = abs(seo, o.canonical ?? o.path)
  const head = [
    ...(seo.siteUrl ? [`<link rel="canonical" href="${esc(url)}">`, `<meta property="og:url" content="${esc(url)}">`] : []),
    ...(o.ld ?? []).map((d) => `<script type="application/ld+json">${ldJson(d)}</script>`),
  ].join('\n  ')
  let out = html
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(o.title)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(o.description)}">`)
    .replace(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(o.title)}">`)
    .replace(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(o.description)}">`)
    .replace(/[ \t]*<!-- hashquiz:head[^>]*-->\n?/, head ? `  ${head}\n` : '')
    .replace('<div id="app"></div>', `<div id="app"><main>${o.body}</main></div>`)
  if (seo.lang) out = out.replace(/<html lang="[^"]*">/, `<html lang="${esc(seo.lang)}">`)
  if (seo.siteUrl) out = out.replace(/(<meta property="og:image" content=")\/([^"]*)"/, (_m, start: string, p: string) => `${start}${esc(seo.siteUrl!)}/${p}"`)
  if (seo.indexable && o.indexable) out = out.replace(/[ \t]*<!--[^>]*-->\n(?=[ \t]*<meta name="robots")/, '').replace(/[ \t]*<meta name="robots" content="[^"]*">\n?/, '')
  else if (!/<meta name="robots"/.test(out)) out = out.replace('</head>', '  <meta name="robots" content="noindex">\n</head>')
  return out
}

/** A static redirect (meta refresh and `location.replace`), for the older URLs on any static host. */
function redirectPage(seo: SeoSettings, lang: Lang, to: string): string {
  const url = abs(seo, to)
  return `<!DOCTYPE html>
<html lang="${esc(seo.lang ?? 'en')}">
<head>
  <meta charset="UTF-8">
  <title>${esc(TEXT[lang].moved)}</title>
  <meta name="robots" content="noindex">
  <link rel="canonical" href="${esc(url)}">
  <meta http-equiv="refresh" content="0; url=${esc(to)}">
  <script>location.replace(${ldJson(to)} + location.search + location.hash)</script>
</head>
<body><a href="${esc(to)}">${esc(url)}</a></body>
</html>
`
}

function metaLine(lang: Lang, quiz: Quiz): string {
  const t = TEXT[lang]
  const items = [t.questions(quiz.questions.length)]
  if (quiz.meta.maxQuestions && quiz.meta.maxQuestions < quiz.questions.length) items.push(t.perGame(quiz.meta.maxQuestions))
  items.push(t.difficulty[difficultyOf(quiz)])
  if (quiz.meta.solo) items.push(t.solo)
  return `<p>${items.map(esc).join(' · ')}</p>`
}

const tagLinks = (tags: string[]): string =>
  tags.length ? `<ul>${tags.map((t) => `<li><a href="${tagPath(tagSlug(t))}">#${esc(t)}</a></li>`).join('')}</ul>` : ''

const deckList = (decks: CatalogDeck[]): string =>
  `<ul>${decks
    .map((d) => `<li><h2><a href="${quizPath(d.slug)}">${esc(d.quiz.meta.title || d.id)}</a></h2>${
      d.quiz.meta.description ? `<p>${esc(d.quiz.meta.description.trim())}</p>` : ''
    }</li>`)
    .join('')}</ul>`

/**
 * Every player page beyond the home for the given decks (see the top of this file). `playerHtml` is the built
 * player `index.html`, before `applySeo`.
 */
export function renderPlayerPages(playerHtml: string, entries: { id: string; content: string }[], seo: SeoSettings): CatalogFile[] {
  const lang = langOf(seo)
  const t = TEXT[lang]
  const decks = catalogDecks(entries)
  const byTag = decksByTag(decks)
  const files: CatalogFile[] = []
  const add = (file: string, o: PlayerPageOptions) => files.push({ path: file, content: playerPage(playerHtml, seo, o) })
  const home = { name: t.quizzes, path: '/quiz' }
  const tagsHome = { name: t.tags, path: '/tags' }

  add('quiz/index.html', {
    path: '/quiz',
    title: `${t.catalogTitle} · HashQuiz`,
    description: t.catalogIntro,
    body: `<h1>${esc(t.catalogTitle)}</h1><p>${esc(t.catalogIntro)}</p>${deckList(decks)}<p><a href="/tags">${esc(t.tags)}</a></p>`,
    indexable: true,
    ld: [
      {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: t.catalogTitle,
        itemListElement: decks.map((d, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(seo, quizPath(d.slug)), name: d.quiz.meta.title || d.id })),
      },
    ],
  })

  for (const d of decks) {
    const { meta, questions } = d.quiz
    const title = meta.title || d.id
    const description = (meta.description ?? '').trim() || `${title} · ${t.questions(questions.length)}`
    const path = quizPath(d.slug)
    const body = `<h1>${esc(title)}</h1>${meta.description ? `<p>${esc(meta.description.trim())}</p>` : ''}${metaLine(lang, d.quiz)}${
      meta.author ? `<p>${esc(t.by)} ${esc(meta.author)}</p>` : ''
    }${tagLinks(meta.tags)}<p>${meta.solo ? `<a href="${path}">${esc(t.playSolo)}</a> · ` : ''}<a href="${path}/host">${esc(t.joinRoom)}</a></p>`
    const page = { title: `${title} · HashQuiz`, description, body }
    add(`quiz/${d.slug}/index.html`, { ...page, path, indexable: true, ld: [quizLd(seo, d), breadcrumbLd(seo, [home, { name: title, path }])] })
    // Room mode and the solo run: the same quiz, never a page of their own in search results.
    add(`quiz/${d.slug}/host/index.html`, { ...page, path: `${path}/host`, canonical: path, indexable: false })
    add(`quiz/${d.slug}/solo/index.html`, { ...page, path: `${path}/solo`, canonical: path, indexable: false })
    // `/solo/<slug>` (1.0 betas) now lives at `/quiz/<slug>`.
    files.push({ path: `solo/${d.slug}/index.html`, content: redirectPage(seo, lang, path) })
  }

  add('tags/index.html', {
    path: '/tags',
    title: `${t.tags} · HashQuiz`,
    description: t.tagsIntro,
    body: `<h1>${esc(t.tags)}</h1><ul>${byUse(byTag)
      .map(([key, { label, decks: tagged }]) => `<li><a href="${tagPath(key)}">#${esc(label)}</a> ${tagged.length}</li>`)
      .join('')}</ul>`,
    indexable: true,
    ld: [breadcrumbLd(seo, [tagsHome])],
  })
  for (const [key, { label, decks: tagged }] of byTag) {
    const path = tagPath(key)
    add(`tags/${key}/index.html`, {
      path,
      title: `${t.tag(label)} · HashQuiz`,
      description: tagDescription(lang, label, tagged),
      body: `<p><a href="/tags">← ${esc(t.tags)}</a></p><h1>#${esc(label)}</h1>${deckList(tagged)}`,
      indexable: true,
      ld: [breadcrumbLd(seo, [tagsHome, { name: `#${label}`, path }])],
    })
    // The former catalogue tag pages.
    files.push({ path: `quiz/tag/${key}/index.html`, content: redirectPage(seo, lang, path) })
  }

  add('404.html', {
    path: '/404.html',
    title: `${t.notFound} · HashQuiz`,
    description: t.notFoundText,
    body: `<h1>${esc(t.notFound)}</h1><p>${esc(t.notFoundText)}</p><p><a href="/">${esc(t.catalogTitle)}</a></p>`,
    indexable: false,
    canonical: '/',
  })
  return files
}

/** Writes files under `outDir`; returns their paths. */
export function writeFiles(outDir: string, files: CatalogFile[]): string[] {
  for (const f of files) {
    const target = resolve(outDir, f.path)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, f.content)
  }
  return files.map((f) => f.path)
}

/** Whether a written player or host file is an indexable page (no redirect, no game screen, no 404). */
export function isIndexablePage(file: { path: string; content: string }): boolean {
  return file.path.endsWith('index.html') && !/<meta name="robots"/.test(file.content) && !file.content.includes('http-equiv="refresh"')
}

/**
 * Host pages written by `hashquiz build`: `host/index.html` (every deck and the tag links) and
 * `host/tag/<slug>/index.html` for each tag (`/host/tag/<slug>` then opens on any static host without a rewrite
 * rule). Each one carries its title, description and deck list in the HTML (the app replaces it once started), so
 * search engines read it without JavaScript. Indexable with `HASHQUIZ_HOST_INDEXABLE=true` (robots.txt then allows
 * `/host/` and `/host/tag/`); game screens are states of the same app, never pages of their own. Titles and
 * descriptions only: never a question.
 */
export function renderHostPages(hostHtml: string, entries: { id: string; content: string }[], seo: SeoSettings): CatalogFile[] {
  const lang = langOf(seo)
  const t = TEXT[lang]
  const decks = catalogDecks(entries)
  const byTag = decksByTag(decks)
  const cards = (list: CatalogDeck[]) =>
    `<ul>${list
      .map((d) => `<li><h2>${esc(d.quiz.meta.title || d.id)}</h2>${d.quiz.meta.description ? `<p>${esc(d.quiz.meta.description.trim())}</p>` : ''}</li>`)
      .join('')}</ul>`
  const hostPage = (o: { path: string; title: string; description: string; body: string }): CatalogFile => {
    const url = seo.siteUrl ? `${seo.siteUrl}${o.path}` : null
    const head = [
      `<meta property="og:type" content="website">`,
      `<meta property="og:site_name" content="HashQuiz">`,
      `<meta property="og:title" content="${esc(o.title)}">`,
      `<meta property="og:description" content="${esc(o.description)}">`,
      ...(url ? [`<link rel="canonical" href="${esc(url)}">`, `<meta property="og:url" content="${esc(url)}">`] : []),
    ].map((l) => `  ${l}\n`).join('')
    let html = hostHtml
      .replace(/<title>[^<]*<\/title>/, `<title>${esc(o.title)}</title>`)
      .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(o.description)}">`)
      .replace('</head>', `${head}</head>`)
      .replace('<div id="app"></div>', `<div id="app"><main>${o.body}</main></div>`)
    if (seo.lang) html = html.replace(/<html lang="[^"]*">/, `<html lang="${esc(seo.lang)}">`)
    if (seo.hostIndexable) html = html.replace(/[ \t]*<!--[^>]*-->\n(?=[ \t]*<meta name="robots")/, '').replace(/[ \t]*<meta name="robots" content="[^"]*">\n?/, '')
    return { path: `${o.path.slice(1).replace(/\/?$/, '/')}index.html`, content: html }
  }

  const tagLinks = [...byTag]
    .map(([key, { label }]) => `<li><a href="/host/tag/${key}">#${esc(label)}</a></li>`)
    .join('')
  const files = [
    hostPage({
      path: '/host/',
      title: `${t.catalogTitle} · HashQuiz`,
      description: t.catalogIntro,
      body: `<h1>${esc(t.catalogTitle)}</h1><p>${esc(t.catalogIntro)}</p>${cards(decks)}${tagLinks ? `<ul>${tagLinks}</ul>` : ''}`,
    }),
  ]
  for (const [key, { label, decks: tagged }] of byTag) {
    files.push(hostPage({
      path: `/host/tag/${key}`,
      title: `${t.tag(label)} · HashQuiz`,
      description: tagDescription(lang, label, tagged),
      body: `<a href="/host/">← ${esc(t.catalogTitle)}</a><h1>#${esc(label)}</h1>${cards(tagged)}`,
    }))
  }
  return files
}

/** `sitemap.xml` for absolute page paths (`/quiz/`, `/host/tag/git`…) under `siteUrl`. */
export function renderSitemap(siteUrl: string, paths: string[]): string {
  const urls = paths.map((p) => `${siteUrl}${p.split('/').map((s) => encodeURIComponent(decodeURIComponentSafe(s))).join('/')}`)
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${esc(u)}</loc></url>`)
    .join('\n')}\n</urlset>\n`
}

function decodeURIComponentSafe(s: string): string {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

/**
 * Absolute path of a written page, as the apps link it: `index.html` → `/`, `host/index.html` → `/host/`, any
 * other `<dir>/index.html` → `/<dir>` (`/quiz/git`, `/tags/ia`, `/host/tag/git`).
 */
export const pagePath = (file: string): string =>
  file === 'index.html' || file === 'host/index.html' ? `/${file.replace(/index\.html$/, '')}` : `/${file.replace(/\/index\.html$/, '')}`
