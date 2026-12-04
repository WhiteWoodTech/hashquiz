import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { catalogDecks, catalogEnabled, deckSlug, pagePath, renderCatalog, renderHostPages, renderSitemap, tagSlug } from '../src/catalog'

const demo = readFileSync(resolve(import.meta.dirname, '../../../tests/fixtures/demo.hashquiz.md'), 'utf-8')
const byPath = (files: { path: string; content: string }[]) => new Map(files.map((f) => [f.path, f.content]))

describe('catalog settings and slugs', () => {
  test('HASHQUIZ_CATALOG is off by default', () => {
    expect(catalogEnabled({})).toBe(false)
    expect(catalogEnabled({ HASHQUIZ_CATALOG: 'true' })).toBe(true)
    expect(catalogEnabled({ HASHQUIZ_CATALOG: 'no' })).toBe(false)
  })

  test('slugs are URL-safe and unique', () => {
    expect(deckSlug('docker-fundamentals/index.hashquiz.md')).toBe('docker-fundamentals')
    expect(deckSlug('Cours Été/Intro Docker.hashquiz.md')).toBe('cours-ete/intro-docker')
    expect(tagSlug('Gen AI')).toBe('gen-ai')
    const decks = catalogDecks([
      { id: 'a/index.hashquiz.md', content: demo },
      { id: 'A/index.hashquiz.md', content: demo },
      { id: 'tag/index.hashquiz.md', content: demo },
    ])
    expect(new Set(decks.map((d) => d.slug)).size).toBe(3)
    expect(decks.map((d) => d.slug)).not.toContain('tag')
  })
})

describe('renderCatalog', () => {
  const decks = catalogDecks([{ id: 'demo/index.hashquiz.md', content: demo }])

  test('writes the catalogue, deck, tag and 404 pages', () => {
    const files = byPath(renderCatalog(decks, { indexable: false }))
    for (const p of ['quiz/index.html', 'quiz/demo/index.html', 'quiz/tag/web/index.html', '404.html']) {
      expect(files.has(p)).toBe(true)
    }
    expect(files.has('sitemap.xml')).toBe(false)
    expect(files.get('quiz/index.html')).toContain('href="/quiz/demo/"')
    expect(files.get('quiz/index.html')).toContain('"@type":"ItemList"')
    expect(files.get('404.html')).toContain('noindex')
    expect(files.get('quiz/index.html')).not.toContain('noindex')
  })

  test('no page shows a question or an answer', () => {
    const files = renderCatalog(decks, { indexable: false })
    expect(files.some((f) => f.path.includes('details'))).toBe(false)
    for (const f of files) {
      expect(f.content).not.toContain('What does HTML stand for?')
      expect(f.content).not.toContain('HyperText Markup Language')
    }
    const deck = byPath(files).get('quiz/demo/index.html')!
    expect(deck).toContain('"@type":"Quiz"')
    expect(deck).not.toContain('acceptedAnswer')
    // Solo decks link to the player's solo route.
    expect(deck).toContain('href="/solo/demo"')
  })

  test('site URL adds canonical links; French labels with HASHQUIZ_LANG=fr', () => {
    const files = byPath(renderCatalog(decks, { siteUrl: 'https://hashquiz.ai', lang: 'fr', indexable: false }))
    const deck = files.get('quiz/demo/index.html')!
    expect(deck).toContain('<html lang="fr">')
    expect(deck).toContain('<link rel="canonical" href="https://hashquiz.ai/quiz/demo/">')
    expect(deck).toContain('Animer ce quiz')
    expect(files.has('sitemap.xml')).toBe(false)
  })

  test('escapes deck text in attributes and keeps JSON-LD inside its script', () => {
    const evil = demo.replace('title: HashQuiz Demo', 'title: "Quiz </script><script>alert(1)</script>"')
    const html = byPath(renderCatalog(catalogDecks([{ id: 'x/index.hashquiz.md', content: evil }]), { indexable: false }))
      .get('quiz/x/index.html')!
    expect(html).not.toContain('</script><script>alert(1)')
  })
})

describe('renderHostPages', () => {
  const host = [
    '<!DOCTYPE html>',
    '<html lang="en">',
    '<head>',
    '  <title>HashQuiz Host</title>',
    '  <meta name="description" content="HashQuiz host dashboard: run a real-time multiplayer quiz.">',
    '  <!-- The host dashboard is a tool, never a search result -->',
    '  <meta name="robots" content="noindex, nofollow">',
    '</head>',
    '<body>',
    '  <div id="app"></div>',
    '</body>',
    '</html>',
  ].join('\n')
  const entries = [{ id: 'demo/index.hashquiz.md', content: demo }]

  test('the list and one page per tag with title, description and decks in the HTML, noindex by default', () => {
    const files = byPath(renderHostPages(host, entries, { indexable: false }))
    const list = files.get('host/index.html')!
    expect(list).toContain('<title>All quizzes · HashQuiz</title>')
    expect(list).toContain('<h2>HashQuiz Demo</h2>')
    expect(list).toContain('href="/host/tag/web"')
    expect(list).toContain('noindex, nofollow')
    const page = files.get('host/tag/web/index.html')!
    expect(page).toContain('<title>web quizzes · HashQuiz</title>')
    expect(page).toContain('<meta name="description" content="web quizzes : HashQuiz Demo">')
    expect(page).toContain('<h1>#web</h1>')
    expect(page).toContain('<h2>HashQuiz Demo</h2>')
    expect(page).toContain('noindex, nofollow')
    expect(page).not.toContain('What does HTML stand for?')
    expect(page).not.toContain('HyperText Markup Language')
  })

  test('HASHQUIZ_INDEXABLE lifts noindex; site URL and language add canonical and lang', () => {
    const files = byPath(renderHostPages(host, entries, { siteUrl: 'https://quiz.example', lang: 'fr', indexable: true }))
    const page = files.get('host/tag/web/index.html')!
    expect(page).not.toContain('noindex')
    expect(page).not.toContain('never a search result')
    expect(page).toContain('<html lang="fr">')
    expect(page).toContain('<link rel="canonical" href="https://quiz.example/host/tag/web">')
    expect(page).toContain('<title>Quiz sur web · HashQuiz</title>')
    expect(files.get('host/index.html')).toContain('<link rel="canonical" href="https://quiz.example/host/">')
    expect(files.get('host/index.html')).not.toContain('noindex')
  })
})

describe('renderSitemap', () => {
  test('page paths of written files, absolute and encoded', () => {
    expect(pagePath('index.html')).toBe('/')
    expect(pagePath('quiz/demo/index.html')).toBe('/quiz/demo/')
    expect(pagePath('host/index.html')).toBe('/host/')
    expect(pagePath('host/tag/web/index.html')).toBe('/host/tag/web')
    const xml = renderSitemap('https://hashquiz.ai', ['/', '/host/tag/web', '/host/tag/%E6%97%A5'])
    expect(xml).toContain('<loc>https://hashquiz.ai/</loc>')
    expect(xml).toContain('<loc>https://hashquiz.ai/host/tag/web</loc>')
    expect(xml).toContain('<loc>https://hashquiz.ai/host/tag/%E6%97%A5</loc>')
  })
})
