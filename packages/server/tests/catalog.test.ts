import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { catalogDecks, deckSlug, isIndexablePage, pagePath, renderHostPages, renderPlayerPages, renderSitemap, tagSlug } from '../src/catalog'

const demo = readFileSync(resolve(import.meta.dirname, '../../../tests/fixtures/demo.hashquiz.md'), 'utf-8')
const byPath = (files: { path: string; content: string }[]) => new Map(files.map((f) => [f.path, f.content]))

describe('slugs', () => {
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

describe('renderPlayerPages', () => {
  const player = [
    '<!DOCTYPE html>',
    '<html lang="en">',
    '<head>',
    '  <title>HashQuiz — real-time multiplayer quiz</title>',
    '  <meta name="description" content="Join a HashQuiz game.">',
    '  <!-- Until a public landing page exists the join screen stays out of search results -->',
    '  <meta name="robots" content="noindex">',
    '  <meta property="og:title" content="HashQuiz">',
    '  <meta property="og:description" content="Join the game.">',
    '  <meta property="og:image" content="/og.png">',
    '  <!-- hashquiz:head (canonical and og:url) -->',
    '</head>',
    '<body>',
    '  <div id="app"></div>',
    '</body>',
    '</html>',
  ].join('\n')
  const entries = [{ id: 'demo/index.hashquiz.md', content: demo }]

  test('writes the catalogue, quiz, mode, tag, redirect and 404 pages', () => {
    const files = byPath(renderPlayerPages(player, entries, { indexable: true }))
    for (const p of [
      'quiz/index.html', 'quiz/demo/index.html', 'quiz/demo/host/index.html', 'quiz/demo/solo/index.html',
      'tags/index.html', 'tags/web/index.html', 'solo/demo/index.html', 'quiz/tag/web/index.html', '404.html',
    ]) expect(files.has(p)).toBe(true)
    expect(files.get('quiz/index.html')).toContain('href="/quiz/demo"')
    expect(files.get('quiz/index.html')).toContain('"@type":"ItemList"')
    expect(files.get('quiz/demo/index.html')).toContain('<title>HashQuiz Demo · HashQuiz</title>')
    expect(files.get('quiz/demo/index.html')).toContain('href="/tags/web"')
    expect(files.get('quiz/demo/index.html')).not.toContain('noindex')
    expect(files.get('quiz/demo/index.html')).not.toContain('hashquiz:head')
    expect(files.get('tags/web/index.html')).toContain('<h1>#web</h1>')
    for (const p of ['quiz/demo/host/index.html', 'quiz/demo/solo/index.html', '404.html']) expect(files.get(p)).toContain('noindex')
    expect(files.get('solo/demo/index.html')).toContain('location.replace("/quiz/demo"')
  })

  test('only the quiz, catalogue and tag pages are sitemap pages', () => {
    const pages = renderPlayerPages(player, entries, { indexable: true }).filter(isIndexablePage).map((f) => pagePath(f.path)).sort()
    expect(pages).toEqual(['/quiz', '/quiz/demo', '/tags', '/tags/demo', '/tags/web'])
  })

  test('noindex everywhere without HASHQUIZ_INDEXABLE', () => {
    for (const f of renderPlayerPages(player, entries, { indexable: false })) expect(f.content).toContain('noindex')
  })

  test('no page shows a question or an answer', () => {
    for (const f of renderPlayerPages(player, entries, { indexable: true })) {
      expect(f.content).not.toContain('What does HTML stand for?')
      expect(f.content).not.toContain('HyperText Markup Language')
      expect(f.content).not.toContain('acceptedAnswer')
    }
  })

  test('site URL adds canonical links (the quiz page for its modes); French labels with HASHQUIZ_LANG=fr', () => {
    const files = byPath(renderPlayerPages(player, entries, { siteUrl: 'https://hashquiz.ai', lang: 'fr', indexable: true }))
    const deck = files.get('quiz/demo/index.html')!
    expect(deck).toContain('<html lang="fr">')
    expect(deck).toContain('<link rel="canonical" href="https://hashquiz.ai/quiz/demo">')
    expect(deck).toContain('"@type":"Quiz"')
    expect(deck).toContain('Rejoindre un salon')
    expect(deck).toContain('content="https://hashquiz.ai/og.png"')
    expect(files.get('quiz/demo/solo/index.html')).toContain('<link rel="canonical" href="https://hashquiz.ai/quiz/demo">')
  })

  test('escapes deck text and keeps JSON-LD inside its script', () => {
    const evil = demo.replace('title: HashQuiz Demo', 'title: "Quiz </script><script>alert(1)</script>"')
    const html = byPath(renderPlayerPages(player, [{ id: 'x/index.hashquiz.md', content: evil }], { indexable: true })).get('quiz/x/index.html')!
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

  test('HASHQUIZ_HOST_INDEXABLE lifts noindex (HASHQUIZ_INDEXABLE does not); site URL and language add canonical and lang', () => {
    expect(byPath(renderHostPages(host, entries, { indexable: true })).get('host/index.html')).toContain('noindex')
    const files = byPath(renderHostPages(host, entries, { siteUrl: 'https://quiz.example', lang: 'fr', indexable: false, hostIndexable: true }))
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
    expect(pagePath('quiz/index.html')).toBe('/quiz')
    expect(pagePath('quiz/demo/index.html')).toBe('/quiz/demo')
    expect(pagePath('tags/web/index.html')).toBe('/tags/web')
    expect(pagePath('host/index.html')).toBe('/host/')
    expect(pagePath('host/tag/web/index.html')).toBe('/host/tag/web')
    const xml = renderSitemap('https://hashquiz.ai', ['/', '/host/tag/web', '/host/tag/%E6%97%A5'])
    expect(xml).toContain('<loc>https://hashquiz.ai/</loc>')
    expect(xml).toContain('<loc>https://hashquiz.ai/host/tag/web</loc>')
    expect(xml).toContain('<loc>https://hashquiz.ai/host/tag/%E6%97%A5</loc>')
  })
})
