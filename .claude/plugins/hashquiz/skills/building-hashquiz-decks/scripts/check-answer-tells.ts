#!/usr/bin/env bun
/**
 * Flags answer "tells" in HashQuiz decks: clues that let a player find the
 * correct choice without knowing the answer.
 *
 * Usage: bun check-answer-tells.ts <deck.hashquiz.md> [more decks...]
 *
 * Per question (errors, exit code 1):
 *   - not exactly 4 choices
 *   - a correct choice is the longest and more than 20% longer than the longest wrong one
 *   - a correct choice is the shortest and more than 20% shorter than the shortest wrong one
 *   - only correct choices use parentheses, a colon, bold, italic or code spans
 * Per deck (warnings):
 *   - a correct choice is the longest in more than 40% of the questions (chance is 25%)
 *   - correct answers of single-choice questions pile up in one position (over 40%)
 */

interface Choice {
  text: string
  correct: boolean
}

interface Question {
  title: string
  choices: Choice[]
}

const LENGTH_RATIO = 1.2
const DECK_SHARE = 0.4
const MARKERS: [string, RegExp][] = [
  ['parentheses', /\(/],
  ['a colon', /\s:|:\s/],
  ['bold', /\*\*/],
  ['italic', /(^|[^*])\*[^*]|(^|\W)_\S/],
  ['a code span', /`/],
]

function parse(source: string): Question[] {
  const questions: Question[] = []
  let current: Question | undefined
  for (const line of source.split('\n')) {
    const heading = /^## (.+)$/.exec(line)
    if (heading) {
      current = { title: heading[1], choices: [] }
      questions.push(current)
      continue
    }
    const choice = /^- \[([ xX])\] (.+)$/.exec(line)
    if (choice && current) {
      current.choices.push({ text: choice[2].trim(), correct: choice[1] !== ' ' })
    }
  }
  return questions
}

function checkQuestion(q: Question): string[] {
  const problems: string[] = []
  if (q.choices.length !== 4) problems.push(`has ${q.choices.length} choices instead of 4`)
  const right = q.choices.filter((c) => c.correct).map((c) => c.text)
  const wrong = q.choices.filter((c) => !c.correct).map((c) => c.text)
  if (right.length === 0 || wrong.length === 0) return problems

  const rightMax = Math.max(...right.map((t) => t.length))
  const wrongMax = Math.max(...wrong.map((t) => t.length))
  if (rightMax > wrongMax * LENGTH_RATIO) {
    problems.push(`correct choice is the longest (${rightMax} vs ${wrongMax} chars)`)
  }
  const rightMin = Math.min(...right.map((t) => t.length))
  const wrongMin = Math.min(...wrong.map((t) => t.length))
  if (rightMin * LENGTH_RATIO < wrongMin) {
    problems.push(`correct choice is the shortest (${rightMin} vs ${wrongMin} chars)`)
  }
  for (const [name, pattern] of MARKERS) {
    if (right.some((t) => pattern.test(t)) && !wrong.some((t) => pattern.test(t))) {
      problems.push(`only correct choices use ${name}`)
    }
  }
  return problems
}

function checkDeck(path: string, questions: Question[]): { errors: number; warnings: string[] } {
  let errors = 0
  let longest = 0
  const positions = [0, 0, 0, 0]
  let single = 0
  for (const q of questions) {
    for (const problem of checkQuestion(q)) {
      console.log(`  ✗ ${q.title.slice(0, 70)}: ${problem}`)
      errors++
    }
    const lengths = q.choices.map((c) => c.text.length)
    const max = Math.max(...lengths)
    if (q.choices.some((c) => c.correct && c.text.length === max)) longest++
    const correct = q.choices.flatMap((c, i) => (c.correct ? [i] : []))
    if (correct.length === 1 && correct[0] < 4) {
      positions[correct[0]]++
      single++
    }
  }

  const warnings: string[] = []
  const n = questions.length
  if (n >= 4 && longest / n > DECK_SHARE) {
    warnings.push(`a correct choice is the longest in ${longest}/${n} questions (aim for about ${Math.round(n / 4)})`)
  }
  const spread = positions.map((count, i) => `${'ABCD'[i]}=${count}`).join(' ')
  if (single >= 4 && Math.max(...positions) / single > DECK_SHARE) {
    warnings.push(`correct answers pile up in one position (${spread})`)
  }
  for (const w of warnings) console.log(`  ⚠ ${w}`)
  console.log(`  ${n} questions, correct longest in ${longest}/${n}, positions ${spread}`)
  return { errors, warnings }
}

const files = process.argv.slice(2)
if (files.length === 0) {
  console.error('Usage: bun check-answer-tells.ts <deck.hashquiz.md> [more decks...]')
  process.exit(2)
}

let failed = false
for (const path of files) {
  console.log(path)
  const { errors, warnings } = checkDeck(path, parse(await Bun.file(path).text()))
  if (errors > 0 || warnings.length > 0) failed = true
}
process.exit(failed ? 1 : 0)
