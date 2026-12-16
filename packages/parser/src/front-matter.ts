import matter from 'gray-matter'

const refuse = (): never => {
  throw new Error('JavaScript front matter is not allowed: use YAML (`---`)')
}

/**
 * gray-matter picks its engine from the text after the opening `---` (`---js`, `---javascript`)
 * and its JavaScript engine runs that block with `eval`. A deck is data: only YAML and JSON are
 * accepted. Passing options also bypasses gray-matter's unbounded module-level cache.
 */
const OPTIONS = { language: 'yaml', engines: { js: refuse, javascript: refuse } }

export function parseFrontMatter(src: string): matter.GrayMatterFile<string> {
  return matter(src, OPTIONS)
}
