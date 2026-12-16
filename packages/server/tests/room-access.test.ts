import { describe, test, expect, afterEach } from 'bun:test'
import { pid } from './player-id'
import { HashQuizServer, sameMachineOrigin } from '../src/server'
import { resolve } from 'node:path'

const QUIZ = resolve(import.meta.dir, '../../../tests/fixtures/demo.hashquiz.md')
const servers: HashQuizServer[] = []
const sockets: WebSocket[] = []
afterEach(() => {
  for (const ws of sockets.splice(0)) ws.close()
  for (const s of servers.splice(0)) s.stop()
})

type Msg = { type: string; [k: string]: unknown }

async function waitFor<T>(check: () => T | undefined | false, timeoutMs = 1500): Promise<T> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const v = check()
    if (v) return v as T
    await new Promise(r => setTimeout(r, 20))
  }
  throw new Error(`waitFor timed out after ${timeoutMs}ms`)
}

function open(url: string, headers?: Record<string, string>) {
  const ws = new (WebSocket as unknown as new (u: string, o?: object) => WebSocket)(url, headers ? { headers } : undefined)
  sockets.push(ws)
  const msgs: Msg[] = []
  let closed = false
  ws.onmessage = e => msgs.push(JSON.parse(String(e.data)) as Msg)
  ws.onclose = () => { closed = true }
  return { ws, msgs, closed: () => closed, find: (type: string) => msgs.find(m => m.type === type) }
}

function start(graceMs = 0): number {
  const server = new HashQuizServer({ quizFile: QUIZ, port: 0, graceMs })
  servers.push(server)
  return server.start()
}

const upgrade = (port: number, query: string, headers: Record<string, string> = {}) =>
  fetch(`http://localhost:${port}/ws?${query}`, { headers: { upgrade: 'websocket', ...headers } })

async function claimHost(port: number) {
  const host = open(`ws://localhost:${port}/ws?role=host`)
  const hello = await waitFor(() => host.find('host_connected'))
  return { host, joinCode: hello['joinCode'] as string, hostToken: hello['hostToken'] as string }
}

describe('HashQuizServer — host access', () => {
  test('the first host screen claims the room and receives a host token', async () => {
    const port = start()
    const { joinCode, hostToken } = await claimHost(port)
    expect(joinCode).toBeTruthy()
    expect(typeof hostToken).toBe('string')
    expect(hostToken.length).toBeGreaterThanOrEqual(32)
  })

  test('once claimed, a host without the token is refused and learns nothing', async () => {
    const port = start()
    const { joinCode } = await claimHost(port)
    const intruder = open(`ws://localhost:${port}/ws?role=host`)
    await waitFor(() => intruder.closed())
    expect(intruder.find('host_refused')).toBeTruthy()
    expect(JSON.stringify(intruder.msgs)).not.toContain(joinCode)
  })

  test('an intruder cannot drive the game with host commands', async () => {
    const port = start()
    const { host } = await claimHost(port)
    const intruder = open(`ws://localhost:${port}/ws?role=host&token=wrong`)
    await new Promise<void>(r => { intruder.ws.onopen = () => r() })
    intruder.ws.send(JSON.stringify({ type: 'host_start' }))
    await new Promise(r => setTimeout(r, 150))
    expect(host.find('game_started')).toBeUndefined()
  })

  test('the claimed token lets the host screen reconnect, even from a second tab', async () => {
    const port = start()
    const { host, hostToken, joinCode } = await claimHost(port)
    host.ws.close()
    const again = open(`ws://localhost:${port}/ws?role=host&token=${hostToken}`)
    const hello = await waitFor(() => again.find('host_connected'))
    expect(hello['joinCode']).toBe(joinCode)
    const second = open(`ws://localhost:${port}/ws?role=host&token=${hostToken}`)
    await waitFor(() => second.find('host_connected'))
  })
})

describe('HashQuizServer — connection rules', () => {
  test('an unknown role is refused', async () => {
    const port = start()
    const ws = new WebSocket(`ws://localhost:${port}/ws?role=spectator&id=x`)
    sockets.push(ws)
    const outcome = await new Promise<string>(r => { ws.onopen = () => r('open'); ws.onerror = () => r('refused') })
    expect(outcome).toBe('refused')
  })

  test('a page from another site cannot open a room socket', async () => {
    const port = start()
    for (const q of ['role=host', `role=player&id=${pid('p1')}&code=X`, `role=solo&deck=d&key=k`]) {
      const res = await upgrade(port, q, { origin: 'https://evil.example' })
      expect(res.status).toBe(403)
    }
  })

  test('pages served by this machine are accepted', async () => {
    const port = start()
    const host = open(`ws://localhost:${port}/ws?role=host`, { origin: 'http://localhost:3031' })
    await waitFor(() => host.find('host_connected'))
  })

  test('the legacy pages of the WebSocket port never show the join code', async () => {
    const port = start()
    const { joinCode } = await claimHost(port)
    for (const path of ['/', '/play']) {
      const html = await (await fetch(`http://localhost:${port}${path}`)).text()
      expect(html).not.toContain(joinCode)
      expect(html).not.toContain('type="email"')
    }
  })
})

describe('HashQuizServer — player sockets', () => {
  test('closing a replaced socket does not drop the player', async () => {
    const port = start(0)
    const { host, joinCode } = await claimHost(port)
    const url = `ws://localhost:${port}/ws?role=player&id=${pid('p1')}&code=${joinCode}`
    const first = open(url)
    await new Promise<void>(r => { first.ws.onopen = () => r() })
    first.ws.send(JSON.stringify({ type: 'player_join', pseudo: 'Alice' }))
    await waitFor(() => host.find('player_joined'))
    const second = open(url)
    await new Promise<void>(r => { second.ws.onopen = () => r() })
    second.ws.send(JSON.stringify({ type: 'player_rejoin', pseudo: 'Alice' }))
    await waitFor(() => second.find('state_snapshot'))
    first.ws.close()
    await new Promise(r => setTimeout(r, 150))
    expect(host.find('player_left')).toBeUndefined()
  })
})

describe('sameMachineOrigin', () => {
  const ws = (u: string) => new URL(u)
  test('accepts pages of the same host name, and loopback names for each other', () => {
    expect(sameMachineOrigin('http://192.168.1.20:3032', ws('ws://192.168.1.20:3030/ws'))).toBe(true)
    expect(sameMachineOrigin('http://127.0.0.1:3031', ws('ws://localhost:3030/ws'))).toBe(true)
    expect(sameMachineOrigin('http://[::1]:3031', ws('ws://localhost:3030/ws'))).toBe(true)
    expect(sameMachineOrigin(null, ws('ws://localhost:3030/ws'))).toBe(true)
  })
  test('refuses other sites, and LAN pages reaching for loopback', () => {
    expect(sameMachineOrigin('https://evil.example', ws('ws://localhost:3030/ws'))).toBe(false)
    expect(sameMachineOrigin('http://192.168.1.20:3032', ws('ws://localhost:3030/ws'))).toBe(false)
    expect(sameMachineOrigin('null', ws('ws://localhost:3030/ws'))).toBe(false)
  })
})
