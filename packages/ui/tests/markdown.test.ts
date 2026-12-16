import { describe, test, expect } from 'bun:test'
import { JSDOM } from 'jsdom'
import createDOMPurify from 'dompurify'
import { renderMarkdown } from '../src/markdown'

// bun has no DOM: give DOMPurify a jsdom window, as the browser would.
const purify = createDOMPurify(new JSDOM('').window as unknown as Window & typeof globalThis)

describe('renderMarkdown', () => {
  test('keeps the markdown formatting', () => {
    const html = renderMarkdown('**bold** and `code`\nnext line', purify)
    expect(html).toContain('<strong>bold</strong>')
    expect(html).toContain('<code>code</code>')
    expect(html).toContain('<br>')
  })

  test('strips scripts and event handlers', () => {
    const html = renderMarkdown('<img src=x onerror="alert(1)"><script>alert(2)</script><svg onload=alert(3)>', purify)
    expect(html).not.toContain('onerror')
    expect(html).not.toContain('<script')
    expect(html).not.toContain('onload')
  })

  test('drops javascript: links', () => {
    const html = renderMarkdown('[click](javascript:alert(1)) <a href="JaVaScRiPt:alert(2)">x</a>', purify)
    expect(html.toLowerCase()).not.toContain('javascript:')
  })

  test('empty or missing text renders nothing', () => {
    expect(renderMarkdown(undefined, purify)).toBe('')
    expect(renderMarkdown('', purify)).toBe('')
  })
})
