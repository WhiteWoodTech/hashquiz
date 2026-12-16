import { describe, test, expect, beforeAll, afterAll, beforeEach } from 'bun:test'
import { createPinia, setActivePinia } from 'pinia'

/** Fake browser globals: a WebSocket that records its URL, and an in-memory localStorage. */
class FakeWS {
  static last: FakeWS | null = null
  readyState = 1
  onmessage: ((e: { data: string }) => void) | null = null
  onclose: (() => void) | null = null
  onerror: (() => void) | null = null
  constructor(public url: string) { FakeWS.last = this }
  send() {}
  close() { this.readyState = 3 }
  emit(msg: unknown) { this.onmessage?.({ data: JSON.stringify(msg) }) }
}
const storage = new Map<string, string>()
const g = globalThis as Record<string, unknown>
const saved = { WebSocket: g['WebSocket'], localStorage: g['localStorage'] }
let savedTransport: string | undefined

type Store = ReturnType<typeof import('../src/stores/game').useGameStore>
let useGameStore: () => Store

beforeAll(async () => {
  Object.assign(globalThis, {
    WebSocket: FakeWS,
    localStorage: {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => { storage.set(k, v) },
      removeItem: (k: string) => { storage.delete(k) },
    },
  })
  // The config is read once per process, possibly by another test file: switch it to the local server here.
  const { config } = await import('../src/config')
  savedTransport = config.transport
  ;(config as { transport: string }).transport = 'local'
  useGameStore = (await import('../src/stores/game')).useGameStore as () => Store
})
afterAll(() => {
  g['WebSocket'] = saved.WebSocket
  g['localStorage'] = saved.localStorage
})
afterAll(async () => {
  const { config } = await import('../src/config')
  ;(config as { transport: string | undefined }).transport = savedTransport
})

const hello = (hostToken?: string) => ({
  type: 'host_connected', joinCode: 'ABC123', totalQuestions: 1, playerUrl: 'http://x:3032', hostToken,
  quizMeta: { title: 'T', tags: [], totalQuestions: 1, difficultyDistribution: { easy: 100, medium: 0, hard: 0 } },
})

describe('host game store — local host token', () => {
  beforeEach(() => { setActivePinia(createPinia()); storage.clear() })

  test('the first screen connects without a token and keeps the one the server gives', () => {
    const game = useGameStore()
    game.connect()
    expect(FakeWS.last!.url).toBe('ws://localhost:3030/ws?role=host')
    FakeWS.last!.emit(hello('t0k3n'))
    expect(game.phase).toBe('lobby')
    expect(storage.get('hashquiz:host-token')).toBe('t0k3n')
  })

  test('a later connection sends the kept token', () => {
    storage.set('hashquiz:host-token', 't0k3n')
    useGameStore().connect()
    expect(FakeWS.last!.url).toBe('ws://localhost:3030/ws?role=host&token=t0k3n')
  })

  test('a refused screen says why instead of waiting forever', () => {
    const game = useGameStore()
    game.connect()
    FakeWS.last!.emit({ type: 'host_refused' })
    expect(game.hostRefused).toBe(true)
    expect(game.phase).toBe('connecting')
  })
})
