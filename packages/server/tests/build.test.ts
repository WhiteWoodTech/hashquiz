import { afterAll, describe, expect, test } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { collectDecks } from '../src/web-assets'
import { buildSite } from '../src/build'
import { findWebDist } from '../src/web-dist'
import { applySeo, renderRobots, seoFromEnv } from '../src/seo'
import { linkTheme } from '../src/theme'

const tmp = mkdtempSync(join(tmpdir(), 'hashquiz-build-'))
afterAll(() => rmSync(tmp, { recursive: true, force: true }))
const demo = readFileSync(resolve(import.meta.dirname, '../../../tests/fixtures/demo.hashquiz.md'), 'utf-8')

function decksDir(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmp, 'decks-'))
  for (const [p, c] of Object.entries(files)) {
    mkdirSync(join(dir, p, '..'), { recursive: true })
    writeFileSync(join(dir, p), c)
  }
  return dir
}

describe('collectDecks', () => {
  test('finds nested .hashquiz.md files, skips node_modules and other files', () => {
    const dir = decksDir({ 'b/index.hashquiz.md': 'B', 'a/index.hashquiz.md': 'A', 'a/sources/plan.md': 'x', 'node_modules/z/x.hashquiz.md': 'Z' })
    expect(collectDecks(dir)).toEqual([{ id: 'a/index.hashquiz.md', content: 'A' }, { id: 'b/index.hashquiz.md', content: 'B' }])
  })
})

describe('buildSite', () => {
  test('rejects an invalid deck', () => {
    const dir = decksDir({ 'bad/index.hashquiz.md': '---\ntitle: x\n---\n' })
    expect(() => buildSite({ decksDir: dir, outDir: join(tmp, 'out-bad'), env: {} })).toThrow(/Invalid decks|No|bad/)
  })

  test.skipIf(!findWebDist())('writes the apps, decks.json and config', () => {
    const dir = decksDir({ 'demo/index.hashquiz.md': demo })
    const out = join(tmp, 'out')
    expect(buildSite({ decksDir: dir, outDir: out, env: { HASHQUIZ_TRANSPORT: 'supabase' } })).toBe(1)
    expect(existsSync(join(out, 'index.html'))).toBe(true)
    expect(JSON.parse(readFileSync(join(out, 'host/decks.json'), 'utf-8'))[0].id).toBe('demo/index.hashquiz.md')
    // The player reads the same manifest at the site root (solo decks).
    expect(readFileSync(join(out, 'decks.json'), 'utf-8')).toBe(readFileSync(join(out, 'host/decks.json'), 'utf-8'))
    expect(readFileSync(join(out, 'hashquiz-config.js'), 'utf-8')).toContain('"transport":"supabase"')
  })

  test.skipIf(!findWebDist())('writes the player pages: quiz pages indexable, game screens noindex, older URLs redirected', () => {
    const dir = decksDir({ 'tech-rocks-jour-1/index.hashquiz.md': demo, 'Team Only/index.hashquiz.md': demo.replace('solo: true', 'solo: false') })
    const out = join(tmp, 'out-solo')
    buildSite({ decksDir: dir, outDir: out, env: { HASHQUIZ_INDEXABLE: 'true' } })
    const read = (p: string) => readFileSync(join(out, p), 'utf-8')
    for (const p of ['quiz/index.html', 'quiz/tech-rocks-jour-1/index.html', 'quiz/team-only/index.html', 'tags/index.html', 'tags/web/index.html']) {
      expect(read(p)).not.toContain('noindex')
      expect(read(p)).toContain('src="/hashquiz-config.js"')
    }
    for (const p of ['quiz/tech-rocks-jour-1/solo/index.html', 'quiz/tech-rocks-jour-1/host/index.html', '404.html']) {
      expect(read(p)).toContain('<meta name="robots" content="noindex">')
    }
    expect(read('solo/tech-rocks-jour-1/index.html')).toContain('url=/quiz/tech-rocks-jour-1')
    expect(read('quiz/tag/web/index.html')).toContain('url=/tags/web')
    expect(read('index.html')).not.toContain('noindex')
  })

  test.skipIf(!findWebDist())('keeps every player page noindex by default', () => {
    const dir = decksDir({ 'demo/index.hashquiz.md': demo })
    const out = join(tmp, 'out-player-noindex')
    buildSite({ decksDir: dir, outDir: out, publicDir: mkdtempSync(join(tmp, 'public-')), env: {} })
    for (const p of ['index.html', 'quiz/index.html', 'quiz/demo/index.html', 'tags/web/index.html']) {
      expect(readFileSync(join(out, p), 'utf-8')).toContain('noindex')
    }
  })
})

describe('theme', () => {
  test('links theme.css last in <head>, once', () => {
    const html = '<head>\n  <link rel="stylesheet" href="/assets/app.css">\n</head>\n<body></body>'
    const out = linkTheme(html)
    expect(out.indexOf('href="/theme.css"')).toBeGreaterThan(out.indexOf('app.css'))
    expect(out.indexOf('href="/theme.css"')).toBeLessThan(out.indexOf('</head>'))
    expect(linkTheme(out)).toBe(out)
  })

  test.skipIf(!findWebDist())('build links public/theme.css from the player and host pages only when present', () => {
    const dir = decksDir({ 'demo/index.hashquiz.md': demo })
    const plain = join(tmp, 'out-plain')
    buildSite({ decksDir: dir, outDir: plain, publicDir: mkdtempSync(join(tmp, 'pub-')), env: {} })
    expect(readFileSync(join(plain, 'index.html'), 'utf-8')).not.toContain('theme.css')
    const pub = mkdtempSync(join(tmp, 'pub-'))
    writeFileSync(join(pub, 'theme.css'), ':root { --hq-accent: #5c7063; }')
    const out = join(tmp, 'out-theme')
    buildSite({ decksDir: dir, outDir: out, publicDir: pub, env: {} })
    expect(readFileSync(join(out, 'theme.css'), 'utf-8')).toContain('#5c7063')
    expect(readFileSync(join(out, 'index.html'), 'utf-8')).toContain('<link rel="stylesheet" href="/theme.css">')
    expect(readFileSync(join(out, 'host/index.html'), 'utf-8')).toContain('<link rel="stylesheet" href="/theme.css">')
  })
})

describe('seo', () => {
  const html = [
    '<html lang="en">',
    '  <meta name="robots" content="noindex">',
    '  <meta property="og:image" content="/og.png">',
    '  <!-- hashquiz:head (canonical) -->',
  ].join('\n')

  test('reads and validates the env', () => {
    expect(seoFromEnv({})).toEqual({ indexable: false, hostIndexable: false })
    expect(seoFromEnv({ HASHQUIZ_SITE_URL: 'https://hashquiz.ai/', HASHQUIZ_LANG: 'fr', HASHQUIZ_INDEXABLE: 'true' }))
      .toEqual({ siteUrl: 'https://hashquiz.ai', lang: 'fr', indexable: true, hostIndexable: false })
    expect(seoFromEnv({ HASHQUIZ_HOST_INDEXABLE: 'true' })).toEqual({ indexable: false, hostIndexable: true })
    expect(() => seoFromEnv({ HASHQUIZ_SITE_URL: 'hashquiz.ai' })).toThrow(/not a URL/)
    expect(() => seoFromEnv({ HASHQUIZ_SITE_URL: 'ftp://hashquiz.ai' })).toThrow(/http/)
    expect(() => seoFromEnv({ HASHQUIZ_LANG: 'fr"><script>' })).toThrow(/language/)
  })

  test('leaves the page untouched without settings', () => {
    expect(applySeo(html, { indexable: false })).toBe(html)
  })

  test('applies lang, indexing, canonical and absolute og:image', () => {
    const out = applySeo(html, { siteUrl: 'https://hashquiz.ai', lang: 'fr', indexable: true })
    expect(out).toContain('<html lang="fr">')
    expect(out).not.toContain('noindex')
    expect(out).toContain('<meta property="og:image" content="https://hashquiz.ai/og.png">')
    expect(out).toContain('<link rel="canonical" href="https://hashquiz.ai/">')
    expect(out).toContain('<meta property="og:url" content="https://hashquiz.ai/">')
  })

  test('robots.txt keeps the host out and lists the sitemap only when there is one', () => {
    expect(renderRobots({ indexable: false }, false)).toContain('Disallow: /host')
    expect(renderRobots({ indexable: false }, false)).not.toContain('Allow: /host/tag/')
    expect(renderRobots({ indexable: true }, false)).not.toContain('Allow: /host/')
    expect(renderRobots({ indexable: false, hostIndexable: true }, false)).toContain('Allow: /host/$\nAllow: /host/tag/\nDisallow: /host')
    expect(renderRobots({ siteUrl: 'https://hashquiz.ai', indexable: false }, false)).not.toContain('Sitemap')
    expect(renderRobots({ siteUrl: 'https://hashquiz.ai', indexable: false }, true)).toContain('Sitemap: https://hashquiz.ai/sitemap.xml')
  })
})

describe('buildSite search files', () => {
  test('rejects a missing --public folder', () => {
    const dir = decksDir({ 'demo/index.hashquiz.md': demo })
    expect(() => buildSite({ decksDir: dir, outDir: join(tmp, 'out-pub'), publicDir: join(tmp, 'nope'), env: {} }))
      .toThrow(/Public folder not found/)
  })

  test.skipIf(!findWebDist())('copies public files, writes robots.txt and applies the settings', () => {
    const dir = decksDir({ 'demo/index.hashquiz.md': demo })
    const pub = mkdtempSync(join(tmp, 'public-'))
    writeFileSync(join(pub, 'llms.txt'), '# HashQuiz')
    writeFileSync(join(pub, 'sitemap.xml'), '<urlset/>')
    const out = join(tmp, 'out-seo')
    buildSite({ decksDir: dir, outDir: out, publicDir: pub, env: { HASHQUIZ_SITE_URL: 'https://hashquiz.ai', HASHQUIZ_LANG: 'fr' } })
    expect(readFileSync(join(out, 'llms.txt'), 'utf-8')).toBe('# HashQuiz')
    expect(readFileSync(join(out, 'robots.txt'), 'utf-8')).toContain('Sitemap: https://hashquiz.ai/sitemap.xml')
    const page = readFileSync(join(out, 'index.html'), 'utf-8')
    expect(page).toContain('<html lang="fr">')
    expect(page).toContain('<link rel="canonical" href="https://hashquiz.ai/">')
    expect(page).toContain('content="noindex"')
    expect(readFileSync(join(out, 'host/index.html'), 'utf-8')).toContain('noindex, nofollow')
  })

  test.skipIf(!findWebDist())('keeps a robots.txt shipped in public/', () => {
    const dir = decksDir({ 'demo/index.hashquiz.md': demo })
    const pub = mkdtempSync(join(tmp, 'public-'))
    writeFileSync(join(pub, 'robots.txt'), 'User-agent: *\n')
    const out = join(tmp, 'out-robots')
    buildSite({ decksDir: dir, outDir: out, publicDir: pub, env: {} })
    expect(readFileSync(join(out, 'robots.txt'), 'utf-8')).toBe('User-agent: *\n')
  })
})

describe('buildSite host pages', () => {
  test.skipIf(!findWebDist())('writes host/ and host/tag/<slug>/ pages and lists them in the sitemap with HASHQUIZ_HOST_INDEXABLE', () => {
    const dir = decksDir({ 'demo/index.hashquiz.md': demo })
    const out = join(tmp, 'out-tags')
    buildSite({ decksDir: dir, outDir: out, publicDir: mkdtempSync(join(tmp, 'public-')), env: { HASHQUIZ_INDEXABLE: 'true', HASHQUIZ_HOST_INDEXABLE: 'true', HASHQUIZ_SITE_URL: 'https://hashquiz.ai' } })
    const page = readFileSync(join(out, 'host/tag/web/index.html'), 'utf-8')
    expect(page).not.toContain('noindex')
    expect(page).toContain('src="/hashquiz-config.js"')
    expect(readFileSync(join(out, 'host/index.html'), 'utf-8')).not.toContain('noindex')
    const sitemap = readFileSync(join(out, 'sitemap.xml'), 'utf-8')
    expect(sitemap).toContain('<loc>https://hashquiz.ai/host/tag/web</loc>')
    expect(sitemap).toContain('<loc>https://hashquiz.ai/</loc>')
    expect(sitemap).toContain('<loc>https://hashquiz.ai/host/</loc>')
    expect(readFileSync(join(out, 'robots.txt'), 'utf-8')).toContain('Allow: /host/tag/')
  })

  test.skipIf(!findWebDist())('writes noindex host pages and no sitemap by default', () => {
    const dir = decksDir({ 'demo/index.hashquiz.md': demo })
    const out = join(tmp, 'out-tags-off')
    buildSite({ decksDir: dir, outDir: out, publicDir: mkdtempSync(join(tmp, 'public-')), env: { HASHQUIZ_SITE_URL: 'https://hashquiz.ai' } })
    expect(readFileSync(join(out, 'host/tag/web/index.html'), 'utf-8')).toContain('noindex, nofollow')
    expect(readFileSync(join(out, 'host/index.html'), 'utf-8')).toContain('noindex, nofollow')
    expect(existsSync(join(out, 'sitemap.xml'))).toBe(false)
  })

  test.skipIf(!findWebDist())('HASHQUIZ_INDEXABLE alone keeps the host pages noindex and out of the sitemap', () => {
    const dir = decksDir({ 'demo/index.hashquiz.md': demo })
    const out = join(tmp, 'out-tags-player-only')
    buildSite({ decksDir: dir, outDir: out, publicDir: mkdtempSync(join(tmp, 'public-')), env: { HASHQUIZ_INDEXABLE: 'true', HASHQUIZ_SITE_URL: 'https://hashquiz.ai' } })
    expect(readFileSync(join(out, 'host/index.html'), 'utf-8')).toContain('noindex, nofollow')
    const sitemap = readFileSync(join(out, 'sitemap.xml'), 'utf-8')
    expect(sitemap).toContain('<loc>https://hashquiz.ai/quiz/demo</loc>')
    expect(sitemap).not.toContain('/host')
    expect(readFileSync(join(out, 'robots.txt'), 'utf-8')).not.toContain('Allow: /host')
  })
})

describe('buildSite sitemap', () => {
  test.skipIf(!findWebDist())('lists the quiz and tag pages, never a game screen, a redirect or the 404', () => {
    const dir = decksDir({ 'demo/index.hashquiz.md': demo })
    const out = join(tmp, 'out-sitemap')
    buildSite({ decksDir: dir, outDir: out, publicDir: mkdtempSync(join(tmp, 'public-')), env: { HASHQUIZ_INDEXABLE: 'true', HASHQUIZ_SITE_URL: 'https://hashquiz.ai' } })
    const sitemap = readFileSync(join(out, 'sitemap.xml'), 'utf-8')
    for (const p of ['/quiz', '/quiz/demo', '/tags', '/tags/web']) expect(sitemap).toContain(`<loc>https://hashquiz.ai${p}</loc>`)
    for (const p of ['/quiz/demo/solo', '/quiz/demo/host', '/solo/demo', '/quiz/tag/web', '404']) expect(sitemap).not.toContain(`hashquiz.ai${p}<`)
    expect(sitemap).not.toContain('404')
    expect(readFileSync(join(out, 'robots.txt'), 'utf-8')).toContain('Sitemap: https://hashquiz.ai/sitemap.xml')
  })
})
