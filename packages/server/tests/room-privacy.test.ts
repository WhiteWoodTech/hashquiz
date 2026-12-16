import { describe, test, expect, afterEach } from 'bun:test'
import { HashQuizServer } from '../src/server'
import { resolve } from 'node:path'

const QUIZ = resolve(import.meta.dir, '../../../tests/fixtures/demo.hashquiz.md')
const servers: HashQuizServer[] = []
const sockets: WebSocket[] = []
afterEach(() => {
  for (const ws of sockets.splice(0)) ws.close()
  for (const s of servers.splice(0)) s.stop()
})

async function waitFor<T>(check: () => T | undefined | false, timeoutMs = 1500): Promise<T> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const v = check()
    if (v) return v as T
    await new Promise(r => setTimeout(r, 20))
  }
  throw new Error(`waitFor timed out after ${timeoutMs}ms`)
}

function open(url: string): { ws: WebSocket; raw: string[]; closed: () => boolean } {
  const ws = new WebSocket(url)
  sockets.push(ws)
  const raw: string[] = []
  let isClosed = false
  ws.onmessage = e => raw.push(String(e.data))
  ws.onclose = () => { isClosed = true }
  return { ws, raw, closed: () => isClosed }
}

async function start(): Promise<{ port: number; joinCode: string; host: ReturnType<typeof open> }> {
  const server = new HashQuizServer({ quizFile: QUIZ, port: 0, graceMs: 0 })
  servers.push(server)
  const port = server.start()
  const host = open(`ws://localhost:${port}/ws?role=host`)
  const hello = await waitFor(() => host.raw.map(r => JSON.parse(r)).find(m => m.type === 'host_connected'))
  return { port, joinCode: (hello as { joinCode: string }).joinCode, host }
}

async function join(port: number, code: string, id: string, payload: object) {
  const p = open(`ws://localhost:${port}/ws?role=player&id=${id}&code=${code}`)
  await new Promise<void>(r => { p.ws.onopen = () => r() })
  p.ws.send(JSON.stringify({ type: 'player_join', ...payload }))
  return p
}

describe('HashQuizServer — room privacy and bounds', () => {
  test('no client ever receives another player\'s email', async () => {
    const { port, joinCode, host } = await start()
    const alice = await join(port, joinCode, 'pa', { pseudo: 'Alice', email: 'alice@example.com' })
    await waitFor(() => alice.raw.some(r => JSON.parse(r).type === 'joined'))
    await join(port, joinCode, 'pb', { pseudo: 'Bob', email: 'bob@example.com' })
    await waitFor(() => alice.raw.some(r => JSON.parse(r).type === 'player_joined' && JSON.parse(r).player.id === 'pb'))
    await waitFor(() => host.raw.some(r => JSON.parse(r).type === 'player_joined' && JSON.parse(r).player.id === 'pb'))
    expect(alice.raw.join('\n')).not.toContain('bob@example.com')
    expect(host.raw.join('\n')).not.toContain('@example.com')
  })

  test('an oversized message closes the socket and is never rebroadcast', async () => {
    const { port, joinCode, host } = await start()
    const big = await join(port, joinCode, 'pbig', { pseudo: 'z'.repeat(1024 * 1024), email: '' })
    await waitFor(() => big.closed())
    await new Promise(r => setTimeout(r, 100))
    expect(host.raw.some(r => r.includes('z'.repeat(1000)))).toBe(false)
  })
})
