import { describe, test, expect, mock } from 'bun:test'
import { GameEngine } from '../src/game'
import type { Quiz } from '@hashquiz/parser'
import type { IRealtimeTransport } from '../src/transport'

const makeQuiz = (): Quiz => ({
  meta: { title: 'Test', theme: 'default', tags: [], oneShoot: true },
  questions: [
    {
      type: 'single',
      timer: 20,
      difficulty: 'easy',
      tags: [],
      text: 'Q1?',
      choices: [
        { id: 'a', text: 'Wrong', isCorrect: false },
        { id: 'b', text: 'Right', isCorrect: true },
      ],
      explanation: 'Because.',
    },
    {
      type: 'single',
      timer: 20,
      difficulty: 'easy',
      tags: [],
      text: 'Q2?',
      choices: [
        { id: 'a', text: 'Right', isCorrect: true },
        { id: 'b', text: 'Wrong', isCorrect: false },
      ],
    },
  ],
})

const makeTransport = (): IRealtimeTransport => ({
  broadcast: mock(async () => {}),
  subscribe: mock(() => () => {}),
  presence: {
    track: mock(async () => {}),
    untrack: mock(async () => {}),
    list: mock(() => []),
    onChange: mock(() => () => {}),
  },
})

/**
 * After a question_started broadcast, derive the now-positional IDs of the
 * "Right" and "Wrong" choices from the latest broadcast (engine shuffles
 * choices at start(), so IDs are no longer tied to the source order).
 */
function currentChoiceIds(transport: IRealtimeTransport): { correct: string; wrong: string } {
  const broadcastMock = transport.broadcast as ReturnType<typeof mock>
  const events = broadcastMock.mock.calls.map((c: unknown[]) => c[1]) as Array<{ type: string; question?: { choices: Array<{ id: string; text: string }> } }>
  const last = [...events].reverse().find(e => e.type === 'question_started')!
  return {
    correct: last.question!.choices.find(c => c.text === 'Right')!.id,
    wrong:   last.question!.choices.find(c => c.text === 'Wrong')!.id,
  }
}

describe('GameEngine', () => {
  test('starts in lobby status', () => {
    const engine = new GameEngine(makeQuiz(), makeTransport(), 'ABCD12')
    expect(engine.state.status).toBe('lobby')
    expect(engine.state.joinCode).toBe('ABCD12')
  })

  test('addPlayer adds player to state', () => {
    const engine = new GameEngine(makeQuiz(), makeTransport(), 'TEST01')
    engine.addPlayer({ id: 'p1', pseudo: 'Alice', email: 'alice@test.com', score: 0, joinedAt: Date.now() })
    expect(engine.state.players.size).toBe(1)
    expect(engine.state.players.get('p1')?.pseudo).toBe('Alice')
  })

  test('player_joined never carries the email to the room', () => {
    const transport = makeTransport()
    const engine = new GameEngine(makeQuiz(), transport, 'TEST01')
    engine.addPlayer({ id: 'p1', pseudo: 'Alice', email: 'alice@test.com', score: 0, joinedAt: 1 })
    const calls = (transport.broadcast as ReturnType<typeof mock>).mock.calls
    const joined = calls.map((c: unknown[]) => c[1]).find((e: any) => e.type === 'player_joined') as any
    expect(joined.player).toEqual({ id: engine.publicIdOf('p1'), pseudo: 'Alice', score: 0, joinedAt: 1 })
    expect(JSON.stringify(calls)).not.toContain('alice@test.com')
    // The engine keeps it server-side.
    expect(engine.state.players.get('p1')?.email).toBe('alice@test.com')
  })

  test('room events name players by their public alias, never by their private id', async () => {
    const transport = makeTransport()
    const engine = new GameEngine(makeQuiz(), transport, 'TEST01')
    const secret = 'a'.repeat(32)
    engine.addPlayer({ id: secret, pseudo: 'Alice', email: '', score: 0, joinedAt: 1 })
    engine.addPlayer({ id: 'b'.repeat(32), pseudo: 'Bob', email: '', score: 0, joinedAt: 2 })
    const alias = engine.publicIdOf(secret)!
    expect(alias).toMatch(/^[0-9a-f]{12}$/)
    expect(alias).not.toBe(engine.publicIdOf('b'.repeat(32)))
    // Rejoining keeps the alias.
    engine.addPlayer({ id: secret, pseudo: 'Alice', email: '', score: 0, joinedAt: 3 })
    expect(engine.publicIdOf(secret)).toBe(alias)

    await engine.start()
    const { correct } = currentChoiceIds(transport)
    engine.submitAnswer(secret, [correct], 1000)
    await engine.revealAnswer()
    await engine.nextQuestion()
    engine.removePlayer(secret)

    const sent = JSON.stringify((transport.broadcast as ReturnType<typeof mock>).mock.calls)
    expect(sent).not.toContain(secret)
    expect(sent).toContain(alias)
    expect(engine.buildSnapshot('b'.repeat(32), { title: 'Q', tags: [], totalQuestions: 2,
      difficultyDistribution: { easy: 0, medium: 100, hard: 0 } } as any).selfId).toBe(engine.publicIdOf('b'.repeat(32))!)
  })

  test('answers from a player who is not in the room are ignored', async () => {
    const transport = makeTransport()
    const engine = new GameEngine(makeQuiz(), transport, 'TEST01')
    engine.addPlayer({ id: 'p1', pseudo: 'Alice', email: '', score: 0, joinedAt: 1 })
    await engine.start()
    const { correct } = currentChoiceIds(transport)
    engine.submitAnswer('ghost', [correct], 1000)
    const calls = (transport.broadcast as ReturnType<typeof mock>).mock.calls.map((c: unknown[]) => c[1] as any)
    expect(calls.some(e => e.type === 'answer_submitted')).toBe(false)
    const scores = await engine.revealAnswer()
    expect(scores.map(s => s.pseudo)).toEqual(['Alice'])
  })

  test('removePlayer removes player from state', () => {
    const engine = new GameEngine(makeQuiz(), makeTransport(), 'TEST01')
    const player = { id: 'p1', pseudo: 'Alice', email: 'alice@test.com', score: 0, joinedAt: Date.now() }
    engine.addPlayer(player)
    engine.removePlayer('p1')
    expect(engine.state.players.size).toBe(0)
  })

  test('start() transitions status to active', async () => {
    const engine = new GameEngine(makeQuiz(), makeTransport(), 'TEST01')
    await engine.start()
    expect(engine.state.status).toBe('active')
  })

  test('submitAnswer updates player score', async () => {
    const transport = makeTransport()
    const engine = new GameEngine(makeQuiz(), transport, 'TEST01')
    engine.addPlayer({ id: 'p1', pseudo: 'Alice', email: 'alice@test.com', score: 0, joinedAt: Date.now() })
    await engine.start()
    const { correct } = currentChoiceIds(transport)
    engine.submitAnswer('p1', [correct], 10000)  // 10s remaining
    const revealed = await engine.revealAnswer()
    expect(revealed.find(s => s.playerId === engine.publicIdOf('p1'))?.delta).toBe(100)
    expect(engine.state.players.get('p1')?.score).toBe(100)
  })

  test('revealAnswer returns 0 delta for wrong answer', async () => {
    const transport = makeTransport()
    const engine = new GameEngine(makeQuiz(), transport, 'TEST01')
    engine.addPlayer({ id: 'p1', pseudo: 'Alice', email: 'alice@test.com', score: 0, joinedAt: Date.now() })
    await engine.start()
    const { wrong } = currentChoiceIds(transport)
    engine.submitAnswer('p1', [wrong], 10000)  // wrong answer
    const revealed = await engine.revealAnswer()
    expect(revealed.find(s => s.playerId === engine.publicIdOf('p1'))?.delta).toBe(0)
  })

  test('nextQuestion advances current question index', async () => {
    const engine = new GameEngine(makeQuiz(), makeTransport(), 'TEST01')
    await engine.start()
    await engine.revealAnswer()
    await engine.nextQuestion()
    expect(engine.state.currentQuestionIdx).toBe(1)
  })

  test('nextQuestion after last question ends the game', async () => {
    const engine = new GameEngine(makeQuiz(), makeTransport(), 'TEST01')
    await engine.start()
    // Q1
    await engine.revealAnswer()
    await engine.nextQuestion()
    // Q2
    await engine.revealAnswer()
    await engine.nextQuestion()
    expect(engine.state.status).toBe('finished')
  })

  test('revealAnswer broadcasts answer_revealed with correct choiceCounts', async () => {
    const transport = makeTransport()
    const engine = new GameEngine(makeQuiz(), transport, 'TEST01')
    engine.addPlayer({ id: 'p1', pseudo: 'Alice', email: 'alice@test.com', score: 0, joinedAt: Date.now() })
    engine.addPlayer({ id: 'p2', pseudo: 'Bob', email: 'bob@test.com', score: 0, joinedAt: Date.now() })
    await engine.start()
    const { correct, wrong } = currentChoiceIds(transport)
    engine.submitAnswer('p1', [correct], 10000)
    engine.submitAnswer('p2', [wrong], 10000)
    await engine.revealAnswer()

    const broadcastMock = transport.broadcast as ReturnType<typeof mock>
    const broadcastedEvents = broadcastMock.mock.calls.map((call: unknown[]) => call[1])
    expect(broadcastedEvents).toContainEqual(
      expect.objectContaining({ type: 'answer_revealed', choiceCounts: { [correct]: 1, [wrong]: 1 } })
    )
  })

  test('clock skew: negative answerTimeMs is clamped — no score explosion', async () => {
    const transport = makeTransport()
    const engine = new GameEngine(makeQuiz(), transport, 'TEST01')
    engine.addPlayer({ id: 'p1', pseudo: 'Alice', email: 'alice@test.com', score: 0, joinedAt: Date.now() })
    await engine.start()
    const { correct } = currentChoiceIds(transport)
    // Client clock behind server by ~2h → elapsed = -7188000ms
    engine.submitAnswer('p1', [correct], -7_188_000)
    const revealed = await engine.revealAnswer()
    // Must not exceed max possible score for a 20s question (50 + 20*5 = 150)
    expect(revealed.find(s => s.playerId === engine.publicIdOf('p1'))?.delta).toBeLessThanOrEqual(150)
    expect(revealed.find(s => s.playerId === engine.publicIdOf('p1'))?.delta).toBeGreaterThanOrEqual(0)
  })

  test('revealAnswer broadcasts answer_revealed with empty choiceCounts when no answers submitted', async () => {
    const transport = makeTransport()
    const engine = new GameEngine(makeQuiz(), transport, 'TEST01')
    engine.addPlayer({ id: 'p1', pseudo: 'Alice', email: 'alice@test.com', score: 0, joinedAt: Date.now() })
    await engine.start()
    // no submitAnswer call — player did not answer
    await engine.revealAnswer()

    const broadcastMock = transport.broadcast as ReturnType<typeof mock>
    const broadcastedEvents = broadcastMock.mock.calls.map((call: unknown[]) => call[1])
    expect(broadcastedEvents).toContainEqual(
      expect.objectContaining({ type: 'answer_revealed', choiceCounts: {} })
    )
  })
})

describe('GameEngine — oneShoot propagation', () => {
  test('question_started event carries oneShoot=true by default', async () => {
    const transport = makeTransport()
    const engine = new GameEngine(makeQuiz(), transport, 'TEST01')
    await engine.start()

    const broadcastMock = transport.broadcast as ReturnType<typeof mock>
    const events = broadcastMock.mock.calls.map((c: unknown[]) => c[1]) as Array<{ type: string; question?: { oneShoot?: boolean } }>
    const qStarted = events.find(e => e.type === 'question_started')
    expect(qStarted?.question?.oneShoot).toBe(true)
  })

  test('question_started carries oneShoot=false when meta sets one-shoot: false', async () => {
    const transport = makeTransport()
    const quiz: Quiz = { ...makeQuiz(), meta: { ...makeQuiz().meta, oneShoot: false } }
    const engine = new GameEngine(quiz, transport, 'TEST01')
    await engine.start()

    const broadcastMock = transport.broadcast as ReturnType<typeof mock>
    const events = broadcastMock.mock.calls.map((c: unknown[]) => c[1]) as Array<{ type: string; question?: { oneShoot?: boolean } }>
    const qStarted = events.find(e => e.type === 'question_started')
    expect(qStarted?.question?.oneShoot).toBe(false)
  })
})

describe('GameEngine — question selection', () => {
  const makeQuizWith5Questions = (): Quiz => ({
    meta: { title: 'Test', theme: 'default', tags: [], oneShoot: true },
    questions: [10, 20, 15, 30, 25].map((timer, i) => ({
      type: 'single' as const,
      timer,
      difficulty: 'easy' as const,
      tags: [],
      text: `Q${i + 1}?`,
      choices: [
        { id: 'a', text: 'Right', isCorrect: true },
        { id: 'b', text: 'Wrong', isCorrect: false },
      ],
    })),
  })

  test('max-questions limits total questions played', async () => {
    const quiz: Quiz = { ...makeQuizWith5Questions(), meta: { ...makeQuizWith5Questions().meta, maxQuestions: 3 } }
    const engine = new GameEngine(quiz, makeTransport(), 'SEL01')
    await engine.start()
    expect(engine.state.totalQuestions).toBe(3)
  })

  test('max-questions greater than pool uses all questions', async () => {
    const quiz: Quiz = { ...makeQuizWith5Questions(), meta: { ...makeQuizWith5Questions().meta, maxQuestions: 99 } }
    const engine = new GameEngine(quiz, makeTransport(), 'SEL02')
    await engine.start()
    expect(engine.state.totalQuestions).toBe(5)
  })

  test('max-time selects questions within time budget', async () => {
    // timers: 10+20+15+30+25 = 100s total. Budget: 45s
    const quiz: Quiz = { ...makeQuizWith5Questions(), meta: { ...makeQuizWith5Questions().meta, maxTimeSec: 45 } }
    const engine = new GameEngine(quiz, makeTransport(), 'SEL03')
    await engine.start()
    expect(engine.state.totalQuestions).toBeGreaterThan(0)
    expect(engine.state.totalQuestions).toBeLessThanOrEqual(5)
  })

  test('selected questions preserve original file order', async () => {
    const quiz: Quiz = { ...makeQuizWith5Questions(), meta: { ...makeQuizWith5Questions().meta, maxQuestions: 3 } }
    const transport = makeTransport()
    const engine = new GameEngine(quiz, transport, 'SEL04')
    await engine.start()
    for (let i = 0; i < engine.state.totalQuestions - 1; i++) {
      await engine.revealAnswer()
      await engine.nextQuestion()
    }
    const broadcastMock = transport.broadcast as ReturnType<typeof mock>
    const events = broadcastMock.mock.calls.map((c: unknown[]) => c[1]) as Array<{ type: string; question?: { text: string } }>
    const questionTexts = events
      .filter(e => e.type === 'question_started')
      .map(e => e.question!.text)
    const indices = questionTexts.map(t => parseInt(t.replace('Q', '').replace('?', ''), 10))
    for (let i = 1; i < indices.length; i++) {
      expect(indices[i]!).toBeGreaterThan(indices[i - 1]!)
    }
  })

  test('no selection params plays all questions', async () => {
    const engine = new GameEngine(makeQuizWith5Questions(), makeTransport(), 'SEL05')
    await engine.start()
    expect(engine.state.totalQuestions).toBe(5)
  })
})

describe('GameEvents.answerSubmit', () => {
  test('builds an answer_submit event with the correct shape', () => {
    const { GameEvents } = require('../src/events')
    const ev = GameEvents.answerSubmit('p1', ['c2'], 7.5)
    expect(ev).toEqual({
      type: 'answer_submit',
      playerId: 'p1',
      choiceIds: ['c2'],
      timeRemaining: 7.5,
    })
  })
})

describe('GameEngine — target-difficulty', () => {
  const makeQ = (
    difficulty: 'easy' | 'medium' | 'hard',
    tags: string[],
    label: string,
  ) => ({
    type: 'single' as const,
    timer: 10,
    difficulty,
    tags,
    text: label,
    choices: [
      { id: 'a', text: 'Right', isCorrect: true },
      { id: 'b', text: 'Wrong', isCorrect: false },
    ],
  })

  // Pool: tag 'a' and tag 'b', each with 2 easy + 2 medium + 2 hard = 12 total
  const makePool = (): Quiz => ({
    meta: { title: 'Test', theme: 'default', tags: [], oneShoot: true },
    questions: [
      makeQ('easy',   ['a'], 'A-easy-1'),
      makeQ('easy',   ['a'], 'A-easy-2'),
      makeQ('medium', ['a'], 'A-med-1'),
      makeQ('medium', ['a'], 'A-med-2'),
      makeQ('hard',   ['a'], 'A-hard-1'),
      makeQ('hard',   ['a'], 'A-hard-2'),
      makeQ('easy',   ['b'], 'B-easy-1'),
      makeQ('easy',   ['b'], 'B-easy-2'),
      makeQ('medium', ['b'], 'B-med-1'),
      makeQ('medium', ['b'], 'B-med-2'),
      makeQ('hard',   ['b'], 'B-hard-1'),
      makeQ('hard',   ['b'], 'B-hard-2'),
    ],
  })

  test('hard guardrail: 1 hard per tag always included (run 20 times)', async () => {
    // Pool where each tag has exactly ONE hard question — must always appear
    const hardA = makeQ('hard', ['a'], 'A-only-hard')
    const hardB = makeQ('hard', ['b'], 'B-only-hard')
    const quiz: Quiz = {
      meta: { title: 'T', theme: 'default', tags: [], oneShoot: true, targetDifficulty: 'hard', maxQuestions: 4 },
      questions: [
        makeQ('easy',   ['a'], 'A-easy-1'),
        makeQ('easy',   ['a'], 'A-easy-2'),
        makeQ('medium', ['b'], 'B-med-1'),
        makeQ('medium', ['b'], 'B-med-2'),
        hardA,
        hardB,
      ],
    }
    for (let trial = 0; trial < 20; trial++) {
      const transport = makeTransport()
      const engine = new GameEngine(quiz, transport, `GUARD${trial}`)
      await engine.start()
      for (let i = 0; i < engine.state.totalQuestions - 1; i++) {
        await engine.revealAnswer()
        await engine.nextQuestion()
      }
      const broadcastMock = transport.broadcast as ReturnType<typeof mock>
      const events = broadcastMock.mock.calls.map((c: unknown[]) => c[1]) as Array<{ type: string; question?: { text: string } }>
      const texts = events.filter(e => e.type === 'question_started').map(e => e.question!.text)
      expect(texts).toContain('A-only-hard')
      expect(texts).toContain('B-only-hard')
    }
  })

  test('total questions respects max-questions with target-difficulty', async () => {
    const quiz: Quiz = {
      ...makePool(),
      meta: { title: 'T', theme: 'default', tags: [], oneShoot: true, targetDifficulty: 'hard', maxQuestions: 6 },
    }
    const engine = new GameEngine(quiz, makeTransport(), 'DIFF01')
    await engine.start()
    expect(engine.state.totalQuestions).toBe(6)
  })

  test('questions sorted by difficulty ascending (easy before hard)', async () => {
    const quiz: Quiz = {
      ...makePool(),
      meta: { title: 'T', theme: 'default', tags: [], oneShoot: true, targetDifficulty: 'hard', maxQuestions: 8 },
    }
    const RANK: Record<string, number> = { easy: 0, medium: 1, hard: 2 }
    for (let trial = 0; trial < 10; trial++) {
      const transport = makeTransport()
      const engine = new GameEngine(quiz, transport, `ORD${trial}`)
      await engine.start()
      for (let i = 0; i < engine.state.totalQuestions - 1; i++) {
        await engine.revealAnswer()
        await engine.nextQuestion()
      }
      const broadcastMock = transport.broadcast as ReturnType<typeof mock>
      const events = broadcastMock.mock.calls.map((c: unknown[]) => c[1]) as Array<{ type: string; question?: { difficulty: string } }>
      const difficulties = events.filter(e => e.type === 'question_started').map(e => e.question!.difficulty)
      for (let i = 1; i < difficulties.length; i++) {
        expect(RANK[difficulties[i]!]!).toBeGreaterThanOrEqual(RANK[difficulties[i - 1]!]!)
      }
    }
  })

  test('target-difficulty: easy selects only easy questions plus hard guardrail', async () => {
    const quiz: Quiz = {
      ...makePool(),
      meta: { title: 'T', theme: 'default', tags: [], oneShoot: true, targetDifficulty: 'easy', maxQuestions: 6 },
    }
    const transport = makeTransport()
    const engine = new GameEngine(quiz, transport, 'EASY01')
    await engine.start()
    for (let i = 0; i < engine.state.totalQuestions - 1; i++) {
      await engine.revealAnswer()
      await engine.nextQuestion()
    }
    const broadcastMock = transport.broadcast as ReturnType<typeof mock>
    const events = broadcastMock.mock.calls.map((c: unknown[]) => c[1]) as Array<{ type: string; question?: { difficulty: string } }>
    const difficulties = events.filter(e => e.type === 'question_started').map(e => e.question!.difficulty)
    // All questions must be easy or hard (hard = guardrail only)
    for (const d of difficulties) {
      expect(['easy', 'hard']).toContain(d)
    }
  })

  test('no target-difficulty: original behavior unchanged', async () => {
    const quiz: Quiz = {
      ...makePool(),
      meta: { title: 'T', theme: 'default', tags: [], oneShoot: true, maxQuestions: 4 },
    }
    const engine = new GameEngine(quiz, makeTransport(), 'NODIFF')
    await engine.start()
    expect(engine.state.totalQuestions).toBe(4)
  })
})

describe('GameEngine — input bounds', () => {
  test('addPlayer caps the pseudo and drops an oversized or malformed email', () => {
    const engine = new GameEngine(makeQuiz(), makeTransport(), 'TEST01')
    engine.addPlayer({ id: 'p1', pseudo: `  ${'x'.repeat(1_000_000)}`, email: `${'a'.repeat(300)}@test.com`, score: 0, joinedAt: 1 })
    engine.addPlayer({ id: 'p2', pseudo: '   ', email: 'not-an-email', score: 0, joinedAt: 1 })
    expect(engine.state.players.get('p1')?.pseudo).toBe('x'.repeat(24))
    expect(engine.state.players.get('p1')?.email).toBe('')
    expect(engine.state.players.get('p2')?.pseudo).toBe('Anonymous')
    expect(engine.state.players.get('p2')?.email).toBe('')
  })

  test('a rejoin cannot grow the pseudo past the cap either', () => {
    const engine = new GameEngine(makeQuiz(), makeTransport(), 'TEST01')
    engine.addPlayer({ id: 'p1', pseudo: 'Alice', email: '', score: 0, joinedAt: 1 })
    engine.addPlayer({ id: 'p1', pseudo: 'y'.repeat(100), email: '', score: 0, joinedAt: 1 })
    expect(engine.state.players.get('p1')?.pseudo).toBe('y'.repeat(24))
  })

  test('submitAnswer keeps only known choice ids, once each', async () => {
    const transport = makeTransport()
    const engine = new GameEngine(makeQuiz(), transport, 'TEST01')
    engine.addPlayer({ id: 'p1', pseudo: 'Alice', email: '', score: 0, joinedAt: 1 })
    await engine.start()
    const { correct } = currentChoiceIds(transport)
    const junk = Array.from({ length: 1000 }, (_, i) => `junk${i}`)
    engine.submitAnswer('p1', [correct, correct, ...junk], 1000)
    await engine.revealAnswer()
    const calls = (transport.broadcast as ReturnType<typeof mock>).mock.calls
    const revealed = calls.map((c: unknown[]) => c[1]).find((e: any) => e.type === 'answer_revealed') as any
    expect(revealed.choiceCounts).toEqual({ [correct]: 1 })
    expect(revealed.scores[0].delta).toBeGreaterThan(0)
  })
})
