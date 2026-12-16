import { describe, expect, test } from 'bun:test'
import { pid } from './player-id'
import { resolve } from 'node:path'
import { HashQuizServer } from '../src/server'
import { Telemetry, telemetryEnabled, type TelemetryOptions } from '../src/telemetry'

const QUIZ = resolve(import.meta.dir, '../../../tests/fixtures/demo.hashquiz.md')

type Sent = { url: string; init: RequestInit }

function make(over: Partial<TelemetryOptions> = {}): { t: Telemetry; sent: Sent[] } {
  const sent: Sent[] = []
  const t = new Telemetry({
    enabled: true, version: '1.2.3', runtime: 'docker', os: 'linux', url: 'https://example.test/api/telemetry',
    fetch: async (url, init) => { sent.push({ url, init }); return new Response(null, { status: 201 }) },
    log: () => {},
    ...over,
  })
  return { t, sent }
}

const body = (s: Sent) => JSON.parse(String(s.init.body)) as Record<string, unknown>

describe('telemetryEnabled', () => {
  test.each([
    ['1', true], ['true', true], [' ON ', true], ['yes', true],
    [undefined, false], ['', false], ['0', false], ['false', false], ['off', false],
  ])('HASHQUIZ_TELEMETRY=%p → %p', (value, expected) => {
    expect(telemetryEnabled({ HASHQUIZ_TELEMETRY: value })).toBe(expected)
  })
})

describe('Telemetry', () => {
  test('off by default: nothing is sent', async () => {
    const { t, sent } = make({ enabled: false })
    t.liveSession()
    t.start()
    await t.stop()
    expect(sent).toEqual([])
  })

  test('the default endpoint is the hashquiz.dev Worker', async () => {
    const { t, sent } = make({ url: undefined })
    await t.flush('start')
    expect(sent[0]!.url).toBe('https://hashquiz.dev/api/telemetry')
  })

  test('the start line says where pings go', async () => {
    const lines: string[] = []
    const { t } = make({ log: (line) => lines.push(line) })
    t.start()
    await t.stop()
    expect(lines.join('')).toContain('sent to https://example.test/api/telemetry')
  })

  test('a ping holds counters only, then they reset', async () => {
    const { t, sent } = make()
    t.liveSession()
    t.soloSession()
    t.soloSession()
    t.player('p1')
    t.player('p1')
    t.player('p2')
    await t.flush('periodic')
    expect(sent).toHaveLength(1)
    expect(sent[0]!.url).toBe('https://example.test/api/telemetry')
    expect(body(sent[0]!)).toEqual({
      event: 'periodic', version: '1.2.3', runtime: 'docker', os: 'linux',
      live_sessions: 1, solo_sessions: 2, unique_players: 2,
    })
    // Nothing new: periodic and stop pings are skipped, the start ping is always sent.
    await t.flush('periodic')
    await t.flush('stop')
    expect(sent).toHaveLength(1)
    await t.flush('start')
    expect(body(sent[1]!)).toMatchObject({ event: 'start', live_sessions: 0, unique_players: 0 })
  })

  test('a failing endpoint never throws', async () => {
    const { t } = make({ fetch: async () => { throw new Error('offline') } })
    t.liveSession()
    expect(t.flush('stop')).resolves.toBeUndefined()
  })
})

describe('HashQuizServer telemetry', () => {
  test('counts live games and distinct players, never their pseudo or e-mail', async () => {
    const { t, sent } = make()
    const server = new HashQuizServer({ quizFile: QUIZ, port: 0, graceMs: 0, telemetry: t })
    const port = server.start()
    try {
      const host = new WebSocket(`ws://localhost:${port}/ws?role=host`)
      const code = await new Promise<string>(r => {
        host.onmessage = e => {
          const m = JSON.parse(String(e.data)) as { type: string; joinCode?: string }
          if (m.type === 'host_connected') r(m.joinCode!)
        }
      })
      for (const id of ['a', 'b']) {
        const p = new WebSocket(`ws://localhost:${port}/ws?role=player&id=${pid(id)}&code=${code}`)
        await new Promise(r => { p.onopen = r })
        const joined = new Promise(r => { p.onmessage = r })
        p.send(JSON.stringify({ type: 'player_join', pseudo: 'Alice', email: 'alice@example.com' }))
        await joined
      }
      host.send(JSON.stringify({ type: 'host_start' }))
      await new Promise(r => setTimeout(r, 50))
      await t.flush('stop')
      expect(body(sent[0]!)).toMatchObject({ live_sessions: 1, solo_sessions: 0, unique_players: 2 })
      expect(String(sent[0]!.init.body)).not.toMatch(/Alice|alice@example\.com/)
    } finally {
      server.stop()
    }
  })
})
