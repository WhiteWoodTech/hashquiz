import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { parseQuizFile, type Quiz } from '@hashquiz/parser'
import { deckSlug, deckSlugs, tagSlug } from '@hashquiz/core/decks'
import type { SeoSettings } from './seo'

/**
 * Public quiz catalogue written by `hashquiz build` when `HASHQUIZ_CATALOG=true`: plain HTML pages that
 * search engines and AI crawlers read without JavaScript (SEO audit, phase 2):
 *
 * - `quiz/index.html`: every deck;
 * - `quiz/<slug>/index.html`: one deck and the links to play it;
 * - `quiz/tag/<tag>/index.html`: the decks carrying a tag;
 * - `404.html`, and `sitemap.xml` when `HASHQUIZ_SITE_URL` is set.
 *
 * No page shows a question: the questions and answers stay private to the hosts (see docs/TASKS.md).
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
    home: 'Accueil',
    quizzes: 'Quiz',
    questions: (n: number) => `${n} question${n > 1 ? 's' : ''}`,
    perGame: (n: number) => `${n} par partie`,
    difficulty: { easy: 'facile', medium: 'moyen', hard: 'difficile' },
    by: 'par',
    solo: 'Jouable en solo',
    host: 'Animer ce quiz',
    playSolo: 'Jouer en solo',
    tag: (t: string) => `Quiz sur ${t}`,
    notFound: 'Page introuvable',
    notFoundText: 'Cette page n\'existe pas. Les quiz sont tous sur le catalogue.',
    seeCatalog: 'Voir les quiz',
  },
  en: {
    catalogTitle: 'All quizzes',
    catalogIntro: 'Real-time multiplayer quizzes written in Markdown. Run one on a big screen, players answer from their phones.',
    home: 'Home',
    quizzes: 'Quizzes',
    questions: (n: number) => `${n} question${n > 1 ? 's' : ''}`,
    perGame: (n: number) => `${n} per game`,
    difficulty: { easy: 'easy', medium: 'medium', hard: 'hard' },
    by: 'by',
    solo: 'Playable solo',
    host: 'Host this quiz',
    playSolo: 'Play solo',
    tag: (t: string) => `${t} quizzes`,
    notFound: 'Page not found',
    notFoundText: 'This page does not exist. Every quiz is in the catalogue.',
    seeCatalog: 'Browse quizzes',
  },
} as const

/** `HASHQUIZ_CATALOG=true` turns the catalogue on (off by default: each deploy decides to list its decks publicly). */
export function catalogEnabled(env: Record<string, string | undefined>): boolean {
  return ['1', 'true', 'yes'].includes((env.HASHQUIZ_CATALOG ?? '').trim().toLowerCase())
}

export { deckSlug, tagSlug }

/** Parses the manifest into catalogue decks with unique slugs, sorted by title. */
export function catalogDecks(entries: { id: string; content: string }[]): CatalogDeck[] {
  // Same slugs as the player's `/solo/<slug>` route (deckSlugs in @hashquiz/core).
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

interface Ctx {
  lang: Lang
  langTag: string
  siteUrl?: string
}

const abs = (ctx: Ctx, path: string): string => (ctx.siteUrl ? `${ctx.siteUrl}${path}` : path)

const CSS = `
:root{--bg:#130A42;--card:#1d1258;--text:#F9F8F8;--muted:#c9c3e6;--violet:#6523EE;--purple:#A833F5}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:16px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif}
a{color:#d3b4ff}
header,main,footer{max-width:960px;margin:0 auto;padding:0 16px}
header{display:flex;align-items:center;gap:12px;padding-top:20px;padding-bottom:8px}
header img{width:40px;height:40px;border-radius:10px}
header a{color:var(--text);text-decoration:none;font-weight:700}
nav.crumbs{font-size:14px;color:var(--muted)}
nav.crumbs a{color:var(--muted)}
h1{font-size:clamp(28px,5vw,40px);line-height:1.2;margin:16px 0 8px}
h2{margin-top:40px}
.intro{color:var(--muted);font-size:18px}
.grid{list-style:none;padding:0;display:grid;gap:16px;grid-template-columns:repeat(auto-fill,minmax(260px,1fr))}
.card{background:var(--card);border-radius:14px;padding:18px}
.card h2,.card h3{margin:0 0 6px;font-size:20px}
.card p{margin:6px 0;color:var(--muted)}
.meta{display:flex;flex-wrap:wrap;gap:8px;font-size:14px;color:var(--muted);padding:0;list-style:none}
.tags{display:flex;flex-wrap:wrap;gap:6px;padding:0;list-style:none}
.tags a{display:inline-block;font-size:13px;padding:2px 10px;border-radius:999px;background:#2a1b73;text-decoration:none;color:var(--text)}
.actions{display:flex;flex-wrap:wrap;gap:12px;margin:20px 0}
.btn{display:inline-block;padding:10px 18px;border-radius:10px;background:var(--violet);color:#fff;text-decoration:none;font-weight:600}
.btn.alt{background:transparent;border:2px solid var(--purple)}
footer{color:var(--muted);font-size:14px;padding-top:40px;padding-bottom:40px}
`

function page(ctx: Ctx, o: { path: string; title: string; description: string; body: string; ld: unknown[] }): string {
  const url = abs(ctx, o.path)
  const lds = o.ld.map((d) => `<script type="application/ld+json">${ldJson(d)}</script>`).join('\n  ')
  return `<!DOCTYPE html>
<html lang="${esc(ctx.langTag)}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(o.title)}</title>
  <meta name="description" content="${esc(o.description)}">
  <meta name="theme-color" content="#130A42">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  ${ctx.siteUrl ? `<link rel="canonical" href="${esc(url)}">\n  <meta property="og:url" content="${esc(url)}">\n  ` : ''}<meta property="og:type" content="website">
  <meta property="og:site_name" content="HashQuiz">
  <meta property="og:title" content="${esc(o.title)}">
  <meta property="og:description" content="${esc(o.description)}">
  <meta property="og:image" content="${esc(abs(ctx, '/og.png'))}">
  <meta name="twitter:card" content="summary_large_image">
  <style>${CSS}</style>
  ${lds}
</head>
<body>
  <header><a href="/quiz/"><img src="/favicon.svg" alt=""></a><a href="/quiz/">HashQuiz</a></header>
  <main>
${o.body}
  </main>
  <footer>HashQuiz · <a href="https://github.com/WhiteWoodTech/hashquiz">GitHub</a></footer>
</body>
</html>
`
}

function crumbs(ctx: Ctx, items: { name: string; path: string }[]): { html: string; ld: unknown } {
  const html = `<nav class="crumbs" aria-label="breadcrumb">${items
    .map((c, i) => (i === items.length - 1 ? esc(c.name) : `<a href="${esc(c.path)}">${esc(c.name)}</a>`))
    .join(' › ')}</nav>`
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: abs(ctx, c.path) })),
  }
  return { html, ld }
}

function tagList(tags: string[]): string {
  if (!tags.length) return ''
  return `<ul class="tags">${tags.map((t) => `<li><a href="/quiz/tag/${tagSlug(t)}/">#${esc(t)}</a></li>`).join('')}</ul>`
}

function metaLine(ctx: Ctx, quiz: Quiz): string {
  const t = TEXT[ctx.lang]
  const items = [t.questions(quiz.questions.length)]
  if (quiz.meta.maxQuestions && quiz.meta.maxQuestions < quiz.questions.length) items.push(t.perGame(quiz.meta.maxQuestions))
  items.push(t.difficulty[difficultyOf(quiz)])
  if (quiz.meta.solo) items.push(t.solo)
  return `<ul class="meta">${items.map((i) => `<li>${esc(i)}</li>`).join('<li aria-hidden="true">·</li>')}</ul>`
}

function deckCard(ctx: Ctx, d: CatalogDeck): string {
  const { meta } = d.quiz
  return `<li class="card"><h2><a href="/quiz/${d.slug}/">${esc(meta.title || d.id)}</a></h2>
${meta.description ? `<p>${esc(meta.description.trim())}</p>` : ''}
${metaLine(ctx, d.quiz)}
${tagList(meta.tags)}</li>`
}

function quizLd(ctx: Ctx, d: CatalogDeck, path: string): unknown {
  const { meta } = d.quiz
  return {
    '@context': 'https://schema.org',
    '@type': 'Quiz',
    name: meta.title || d.id,
    ...(meta.description && { description: meta.description.trim() }),
    url: abs(ctx, path),
    inLanguage: ctx.langTag,
    isAccessibleForFree: true,
    educationalLevel: difficultyOf(d.quiz),
    ...(meta.tags.length && { keywords: meta.tags.join(', ') }),
    ...(meta.author && { author: { '@type': 'Person', name: meta.author } }),
  }
}

const tagDescription = (lang: Lang, label: string, tagged: CatalogDeck[]): string =>
  `${TEXT[lang].tag(label)} : ${tagged.map((d) => d.quiz.meta.title || d.id).join(', ')}`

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

const langOf = (seo: SeoSettings): Lang => (seo.lang?.toLowerCase().startsWith('fr') ? 'fr' : 'en')

/** Every catalogue file for the given decks. */
export function renderCatalog(decks: CatalogDeck[], seo: SeoSettings): CatalogFile[] {
  const lang = langOf(seo)
  const ctx: Ctx = { lang, langTag: seo.lang ?? 'en', ...(seo.siteUrl && { siteUrl: seo.siteUrl }) }
  const t = TEXT[lang]
  const files: CatalogFile[] = []
  const home = { name: t.quizzes, path: '/quiz/' }

  // Catalogue
  {
    const c = crumbs(ctx, [home])
    files.push({
      path: 'quiz/index.html',
      content: page(ctx, {
        path: '/quiz/',
        title: `${t.catalogTitle} · HashQuiz`,
        description: t.catalogIntro,
        body: `<h1>${esc(t.catalogTitle)}</h1>\n<p class="intro">${esc(t.catalogIntro)}</p>\n<ul class="grid">${decks.map((d) => deckCard(ctx, d)).join('\n')}</ul>`,
        ld: [
          {
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            name: t.catalogTitle,
            itemListElement: decks.map((d, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(ctx, `/quiz/${d.slug}/`), name: d.quiz.meta.title || d.id })),
          },
          c.ld,
        ],
      }),
    })
  }

  for (const d of decks) {
    const { meta, questions } = d.quiz
    const title = meta.title || d.id
    const description = (meta.description ?? '').trim() || `${title} · ${t.questions(questions.length)}`
    const path = `/quiz/${d.slug}/`
    const actions = `<div class="actions"><a class="btn" href="/host/">${esc(t.host)}</a>${
      meta.solo ? `<a class="btn alt" href="/solo/${d.slug}">${esc(t.playSolo)}</a>` : ''
    }</div>`
    const header = `<h1>${esc(title)}</h1>\n${meta.description ? `<p class="intro">${esc(meta.description.trim())}</p>\n` : ''}${metaLine(ctx, d.quiz)}\n${
      meta.author ? `<p>${esc(t.by)} ${esc(meta.author)}</p>\n` : ''
    }${tagList(meta.tags)}`

    const c = crumbs(ctx, [home, { name: title, path }])
    files.push({
      path: `quiz/${d.slug}/index.html`,
      content: page(ctx, {
        path,
        title: `${title} · HashQuiz`,
        description,
        body: `${c.html}\n${header}\n${actions}`,
        ld: [quizLd(ctx, d, path), c.ld],
      }),
    })
  }

  // Tags
  for (const [key, { label, decks: tagged }] of decksByTag(decks)) {
    const path = `/quiz/tag/${key}/`
    const c = crumbs(ctx, [home, { name: `#${label}`, path }])
    files.push({
      path: `quiz/tag/${key}/index.html`,
      content: page(ctx, {
        path,
        title: `${t.tag(label)} · HashQuiz`,
        description: tagDescription(lang, label, tagged),
        body: `${c.html}\n<h1>${esc(t.tag(label))}</h1>\n<ul class="grid">${tagged.map((d) => deckCard(ctx, d)).join('\n')}</ul>`,
        ld: [c.ld],
      }),
    })
  }

  files.push({
    path: '404.html',
    content: page(ctx, {
      path: '/404.html',
      title: `${t.notFound} · HashQuiz`,
      description: t.notFoundText,
      body: `<h1>${esc(t.notFound)}</h1>\n<p class="intro">${esc(t.notFoundText)}</p>\n<div class="actions"><a class="btn" href="/quiz/">${esc(t.seeCatalog)}</a></div>`,
      ld: [],
    }).replace('<meta name="theme-color"', '<meta name="robots" content="noindex">\n  <meta name="theme-color"'),
  })

  return files
}

/** Writes the catalogue under `outDir`; returns the written paths. */
export function writeCatalog(outDir: string, entries: { id: string; content: string }[], seo: SeoSettings): string[] {
  return writeFiles(outDir, renderCatalog(catalogDecks(entries), seo))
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

/**
 * Host pages written by `hashquiz build`: `host/index.html` (every deck and the tag links) and
 * `host/tag/<slug>/index.html` for each tag (`/host/tag/<slug>` then opens on any static host without a rewrite
 * rule). Each one carries its title, description and deck list in the HTML (the app replaces it once started), so
 * search engines read it without JavaScript. Indexable with `HASHQUIZ_INDEXABLE=true` (robots.txt then allows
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
    if (seo.indexable) html = html.replace(/[ \t]*<!--[^>]*-->\n(?=[ \t]*<meta name="robots")/, '').replace(/[ \t]*<meta name="robots" content="[^"]*">\n?/, '')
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

/** Absolute path of a written page: `quiz/git/index.html` → `/quiz/git/`, `host/tag/git/index.html` → `/host/tag/git`. */
export const pagePath = (file: string): string =>
  file.startsWith('host/tag/') ? `/${file.replace(/\/index\.html$/, '')}` : `/${file.replace(/index\.html$/, '')}`
