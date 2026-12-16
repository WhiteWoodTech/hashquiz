import { parseQuizFile, validateQuiz } from '@hashquiz/parser'
import type { Quiz } from '@hashquiz/parser'
import { GameEngine, isPlayerId, quizFormat, toPublicPlayer } from '@hashquiz/core'
import type { PlayerState, QuizInfo } from '@hashquiz/core'
import { LocalTransport } from '@hashquiz/backend-local'
import {
  createSoloHttpHandler,
  DEFAULT_SOLO_DB,
  SOLO_WS_ROLE,
  SoloPresenceHub,
  SoloStore,
  soloTopic,
  type SoloConn,
  type SoloServerMsg,
} from '@hashquiz/backend-local/solo-server'
import { parseManifest, SoloDeckSource } from '@hashquiz/core/solo-decks'
import { readFileSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import { resolve } from 'node:path'
import type { Server, ServerWebSocket } from 'bun'
import { collectDecks } from './web-assets'
import type { Telemetry } from './telemetry'

/** Largest WebSocket message accepted, in bytes (Bun's default is 16 MiB). */
const MAX_WS_PAYLOAD = 64 * 1024

/**
 * Address players use to reach this machine (QR code URL): `HASHQUIZ_PUBLIC_HOST` when set (a Docker
 * container only sees its own bridge address), else the first non-loopback IPv4 address.
 */
function getLocalIP(): string {
  const publicHost = process.env['HASHQUIZ_PUBLIC_HOST']?.trim()
  if (publicHost) return publicHost
  const nets = networkInterfaces()
  for (const ifaces of Object.values(nets)) {
    for (const iface of ifaces ?? []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address
      }
    }
  }
  return 'localhost'
}

/** Solo hub connection over a Bun socket: drops messages once the socket is no longer open. */
function soloConn(ws: ServerWebSocket<unknown>, deckId: string, key: string): SoloConn {
  return {
    deckId,
    key,
    send(data) {
      if (ws.readyState === WebSocket.OPEN) ws.send(data)
    },
  }
}

/** Generate a random 6-char alphanumeric join code */
function generateJoinCode(): string {
  return Math.random().toString(36).slice(2, 8).toUpperCase()
}

export interface HashQuizServerOptions {
  /** Listening port (default 3030); 0 lets the OS pick a free one, returned by `start()`. */
  port?: number
  quizFile: string
  /** Grace period in ms before a disconnected player is removed. Defaults to HASHQUIZ_GRACE_MS env var or 60000. */
  graceMs?: number
  /** Decks folder of the local solo service (`/solo/*`, `role=solo` sockets); solo is off without it. */
  decksDir?: string
  /** SQLite file of the local solo leaderboard. Defaults to `.hashquiz/solo.db` in the working directory. */
  soloDbPath?: string
  /** Opt-in usage counters (live games, solo runs, distinct players); nothing is counted without it. */
  telemetry?: Telemetry | undefined
}

/** Longest accepted `deck` / `key` query value of a solo socket. */
const SOLO_PARAM_MAX = 200

type WsData =
  | { role: typeof SOLO_WS_ROLE; deckId: string; key: string; conn?: SoloConn }
  | { role: 'player' | 'host' | typeof HOST_REFUSED; playerId: string }

/** A host socket without the room's host token: told so, then closed. It never joins the room. */
const HOST_REFUSED = 'host_refused'
/** Close code sent to a refused host socket. */
const CLOSE_HOST_REFUSED = 4003

const randomToken = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(16).padStart(2, '0')).join('')

/**
 * Browsers send `Origin` with every WebSocket handshake. HashQuiz pages and its WebSocket server run on the same
 * machine (ports 3031/3032 and 3030), so the page's host name must be the one the socket was opened on: a page of
 * another site, open in the host's or a player's browser, cannot reach the room. Clients without `Origin` (not a
 * browser) are accepted.
 */
export function sameMachineOrigin(origin: string | null, wsUrl: URL): boolean {
  if (origin === null) return true
  try {
    const page = new URL(origin).hostname
    return page === wsUrl.hostname || (LOOPBACK.has(page) && LOOPBACK.has(wsUrl.hostname))
  } catch {
    return false
  }
}

/** The host app always opens `ws://localhost:3030`, also when its page is `127.0.0.1:3031`. */
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]'])

const isSolo = (d: WsData): d is Extract<WsData, { deckId: string }> => d.role === SOLO_WS_ROLE

interface SoloService {
  http: (req: Request) => Promise<Response | null>
  hub: SoloPresenceHub
  store: SoloStore
}

const DEFAULT_GRACE_MS = 60_000
function resolveGraceMs(opt?: number): number {
  if (typeof opt === 'number' && Number.isFinite(opt) && opt >= 0) return opt
  const raw = process.env['HASHQUIZ_GRACE_MS']
  if (raw) {
    const n = Number(raw)
    if (Number.isFinite(n) && n >= 0) return n
  }
  return DEFAULT_GRACE_MS
}

export function buildQuizInfo(quiz: Quiz): QuizInfo {
  const { title, description, tags, maxQuestions, targetDifficulty } = quiz.meta
  const all = quiz.questions
  const totalN = maxQuestions !== undefined
    ? Math.min(maxQuestions, all.length)
    : all.length

  let dist: { easy: number; medium: number; hard: number }

  if (!targetDifficulty) {
    // Raw distribution from all questions
    const counts = { easy: 0, medium: 0, hard: 0 }
    for (const q of all) counts[q.difficulty]++
    const total = all.length || 1
    const easyPct   = Math.round(counts.easy   / total * 100)
    const mediumPct = Math.round(counts.medium / total * 100)
    dist = {
      easy:   easyPct,
      medium: mediumPct,
      hard:   100 - easyPct - mediumPct,
    }
  } else {
    // Theoretical distribution: 60/40 split + guardrail
    const RANK: Record<'easy' | 'medium' | 'hard', number> = { easy: 0, medium: 1, hard: 2 }
    const targetRank = RANK[targetDifficulty]

    // Guardrail: 1 hard question per unique tag that has at least 1 hard question
    const uniqueTagsWithHard = new Set(
      all.filter(q => q.difficulty === 'hard').flatMap(q => q.tags)
    )
    const guardrailN = Math.min(uniqueTagsWithHard.size, totalN)

    const slots       = Math.max(0, totalN - guardrailN)
    const targetSlots = Math.round(slots * 0.6)
    const belowSlots  = slots - targetSlots

    // For "below target" slots: distribute proportionally among below-target difficulties
    const belowPool = all.filter(q => RANK[q.difficulty] < targetRank)
    const belowTotal = belowPool.length || 1
    const belowCounts: Record<string, number> = { easy: 0, medium: 0, hard: 0 }
    for (const q of belowPool) belowCounts[q.difficulty]++

    const easyBelow   = Math.round(belowCounts['easy']   / belowTotal * belowSlots)
    const mediumBelow = belowSlots - easyBelow

    const hardN   = guardrailN + (targetDifficulty === 'hard'   ? targetSlots : 0)
    const mediumN = (targetDifficulty === 'medium' ? targetSlots : 0)
                  + (targetDifficulty === 'hard'   ? mediumBelow : 0)
    const easyN   = (targetDifficulty === 'easy'   ? targetSlots + belowSlots : 0)
                  + (targetDifficulty === 'medium'  ? easyBelow  : 0)
                  + (targetDifficulty === 'hard'    ? easyBelow  : 0)

    const total = (hardN + mediumN + easyN) || 1
    const easyPct   = Math.round(easyN   / total * 100)
    const mediumPct = Math.round(mediumN / total * 100)
    dist = {
      easy:   easyPct,
      medium: mediumPct,
      hard:   100 - easyPct - mediumPct,
    }
  }

  return {
    title, description, tags, totalQuestions: totalN, targetDifficulty, difficultyDistribution: dist,
    ...quizFormat(quiz.meta, all.length),
  }
}

/**
 * HashQuizServer manages one game session.
 * - Exposes WebSocket at /ws for real-time game events (`role=host`, `role=player`, `role=solo`)
 * - Serves the local solo API at /solo/* when a decks folder is given
 * - Any other path is an information page without room data: the apps are served on 3031 and 3032
 */
export class HashQuizServer {
  private engine: GameEngine
  private transport: LocalTransport
  private joinCode: string
  private port: number
  private quizFile: string
  private quizMeta: QuizInfo
  private graceMs: number
  private graceTimers: Map<string, ReturnType<typeof setTimeout>> = new Map()
  /**
   * Set by the first host screen that connects (trust on first use) and sent to it in `host_connected`.
   * Later host sockets need it: another device of the network cannot take the host role.
   */
  private hostToken: string | null = null
  /** The current socket of each player: a replaced socket's messages and close are ignored. */
  private playerSockets: Map<string, ServerWebSocket<WsData>> = new Map()
  private server: Server<WsData> | null = null
  private solo: SoloService | null = null
  private telemetry: Telemetry | null

  constructor(options: HashQuizServerOptions) {
    this.telemetry = options.telemetry ?? null
    this.port = options.port ?? 3030
    this.quizFile = options.quizFile
    this.joinCode = generateJoinCode()
    this.transport = new LocalTransport()
    this.graceMs = resolveGraceMs(options.graceMs)

    const content = readFileSync(options.quizFile, 'utf-8')
    const quiz = parseQuizFile(content)
    const result = validateQuiz(quiz)
    if (!result.valid) {
      console.error('Quiz validation failed:')
      for (const err of result.errors) {
        const loc = err.questionIndex !== undefined ? ` Q${err.questionIndex + 1}` : ''
        console.error(`  [${err.field}]${loc}: ${err.message}`)
      }
      process.exit(1)
    }

    this.engine = new GameEngine(quiz, this.transport, this.joinCode)
    this.quizMeta = buildQuizInfo(quiz)

    if (options.decksDir) this.solo = this._createSolo(options.decksDir, options.soloDbPath)
  }

  /**
   * Local solo service: decks read from disk (no TTL, a version mismatch reloads at most once a
   * second: a disk read is cheap), runs in SQLite. Null, with a warning, when the store cannot open
   * (read-only folder, locked or corrupt DB): rooms still run, solo is off.
   */
  private _createSolo(decksDir: string, dbPath?: string): SoloService | null {
    const path = dbPath ?? resolve(DEFAULT_SOLO_DB)
    let store: SoloStore
    try {
      store = SoloStore.open(path)
    } catch (err) {
      console.warn(`Local solo disabled: cannot open the solo leaderboard ${path} (${(err as Error).message})`)
      return null
    }
    const decks = new SoloDeckSource(async () => parseManifest(collectDecks(decksDir)), { ttlMs: Infinity, minRefetchMs: 1_000 })
    const publish = (topic: string, msg: SoloServerMsg) => { this.server?.publish(topic, JSON.stringify(msg)) }
    return { http: createSoloHttpHandler({ decks, store, publish }), hub: new SoloPresenceHub(publish), store }
  }

  /** Stops listening and closes the solo store. */
  stop(): void {
    this.server?.stop(true)
    this.server = null
    for (const t of this.graceTimers.values()) clearTimeout(t)
    this.graceTimers.clear()
    this.playerSockets.clear()
    this.solo?.store.close()
    this.solo = null
  }

  /** Starts listening; returns the bound port. */
  start(): number {
    const self = this
    const server = Bun.serve<WsData>({
      port: this.port,
      async fetch(req, server) {
        const url = new URL(req.url)

        // WebSocket upgrade
        if (req.headers.get('upgrade') === 'websocket') {
          const role = url.searchParams.get('role') ?? 'player'
          if (!sameMachineOrigin(req.headers.get('origin'), url)) {
            return new Response('Origin not allowed', { status: 403 })
          }
          if (role === SOLO_WS_ROLE) {
            // Solo sockets need no join code: they only see one deck's presence and new runs.
            if (!self.solo) return new Response('Solo is not enabled', { status: 404 })
            const deckId = url.searchParams.get('deck')
            const key = url.searchParams.get('key') ?? crypto.randomUUID()
            const sane = (v: string | null): v is string => !!v && v.length <= SOLO_PARAM_MAX
            if (!sane(deckId) || !sane(key)) return new Response('Invalid deck or key', { status: 400 })
            const data: WsData = { role, deckId, key }
            if (server.upgrade(req, { data })) return undefined
            return new Response('WebSocket upgrade failed', { status: 400 })
          }
          if (role !== 'player' && role !== 'host') return new Response('Unknown role', { status: 400 })
          // A player's id is their only proof of identity: refuse ids not drawn like newPlayerId's.
          const id = url.searchParams.get('id')
          if (role === 'player' && !isPlayerId(id)) return new Response('Invalid player id', { status: 400 })
          const playerId = role === 'player' && id ? id : crypto.randomUUID()
          // Players must provide the correct join code
          if (role === 'player' && url.searchParams.get('code') !== self.joinCode) {
            return new Response('Invalid join code', { status: 403 })
          }
          let granted: 'player' | 'host' | typeof HOST_REFUSED = role
          if (role === 'host') {
            if (self.hostToken === null) self.hostToken = randomToken()
            else if (url.searchParams.get('token') !== self.hostToken) granted = HOST_REFUSED
          }
          const upgraded = server.upgrade(req, { data: { role: granted, playerId } })
          if (upgraded) return undefined
          return new Response('WebSocket upgrade failed', { status: 400 })
        }

        if (self.solo) {
          const res = await self.solo.http(req)
          if (res) {
            if (req.method === 'POST' && url.pathname === '/solo/runs' && res.ok) self.telemetry?.soloSession()
            return res
          }
        }

        // No room data here: the join code is only given to the host screen, over its socket.
        return new Response(self._infoHTML(), {
          headers: { 'Content-Type': 'text/html' },
        })
      },
      websocket: {
        // Room messages are small JSON commands; anything bigger closes the socket (1009) before parsing.
        maxPayloadLength: MAX_WS_PAYLOAD,
        open(ws) {
          const data = ws.data
          if (isSolo(data)) {
            if (!self.solo) return
            ws.subscribe(soloTopic(data.deckId))
            self.telemetry?.player(data.key)
            data.conn = soloConn(ws, data.deckId, data.key)
            self.solo.hub.open(data.conn)
            return
          }
          const { role, playerId } = data
          if (role === HOST_REFUSED) {
            ws.send(JSON.stringify({ type: HOST_REFUSED }))
            ws.close(CLOSE_HOST_REFUSED, 'Another host screen controls this room')
            return
          }
          ws.subscribe(`game:${self.joinCode}`)
          if (role === 'host') {
            const localIP = getLocalIP()
            ws.send(JSON.stringify({
              type: 'host_connected',
              joinCode: self.joinCode,
              hostToken: self.hostToken,
              totalQuestions: self.quizMeta.totalQuestions,
              // Port 3032 = dedicated player Vite dev server (apps/player) — see Phase 2 plan
              playerUrl: `http://${localIP}:3032?code=${self.joinCode}`,
              quizMeta: self.quizMeta,
            }))
          } else if (role === 'player') {
            // A new socket replaces any pending disconnect for this playerId, and the previous socket.
            self._cancelGraceTimer(playerId)
            self.playerSockets.set(playerId, ws)
          }
        },
        message(ws, raw) {
          const data = ws.data
          if (isSolo(data)) {
            if (data.conn) self.solo?.hub.message(data.conn, String(raw))
            return
          }
          if (data.role === HOST_REFUSED) return
          if (data.role === 'player' && self.playerSockets.get(data.playerId) !== ws) return
          try {
            const msg = JSON.parse(String(raw)) as {
              type: string
              pseudo?: string
              email?: string
              choiceIds?: string[]
              answerTimeMs?: number
            }

            const { playerId } = ws.data as { playerId: string }

            if (msg.type === 'player_join' || msg.type === 'player_rejoin') {
              self._cancelGraceTimer(playerId)
              const existing = self.engine.state.players.get(playerId)
              const player: PlayerState = existing ?? {
                id: playerId,
                pseudo: msg.pseudo ?? 'Anonymous',
                email: msg.email ?? '',
                score: 0,
                joinedAt: Date.now(),
              }
              if (existing) {
                // Update mutable fields on rejoin if the client provided them
                if (msg.pseudo) existing.pseudo = msg.pseudo
                if (msg.email)  existing.email  = msg.email
                delete existing.disconnectedAt
              }
              const isRejoin = self.engine.addPlayer(player)
              self.telemetry?.player(playerId)
              if (isRejoin) {
                ws.send(JSON.stringify({
                  type: 'state_snapshot',
                  playerId,
                  snapshot: self.engine.buildSnapshot(playerId, self.quizMeta),
                }))
              } else {
                const admitted = self.engine.state.players.get(playerId)
                if (!admitted) return
                ws.send(JSON.stringify({
                  type: 'joined',
                  player: toPublicPlayer(admitted),
                  quizMeta: self.quizMeta,
                  playerCount: self.engine.state.players.size,
                }))
              }
            }

            if (msg.type === 'state_request') {
              ws.send(JSON.stringify({
                type: 'state_snapshot',
                playerId,
                snapshot: self.engine.buildSnapshot(playerId, self.quizMeta),
              }))
            }

            if (msg.type === 'submit_answer') {
              self.engine.submitAnswer(
                playerId,
                msg.choiceIds ?? [],
                msg.answerTimeMs ?? 0
              )
            }

            const { role } = ws.data as { role: string }

            if (role === 'host' && msg.type === 'host_start') {
              self.telemetry?.liveSession()
              void self.engine.start()
            }

            if (role === 'host' && msg.type === 'host_reveal') {
              void self.engine.revealAnswer()
            }

            if (role === 'host' && msg.type === 'host_next') {
              void self.engine.nextQuestion()
            }

            if (role === 'host' && msg.type === 'host_reset') {
              void self.engine.reset()
            }
          } catch {
            // ignore malformed messages
          }
        },
        close(ws) {
          const data = ws.data
          if (isSolo(data)) {
            if (data.conn) self.solo?.hub.close(data.conn)
            return
          }
          const { role, playerId } = data
          if (role !== 'player') return
          // A replaced socket closing must not mark the player as gone: their new socket is live.
          if (self.playerSockets.get(playerId) !== ws) return
          self.playerSockets.delete(playerId)
          if (!self.engine.state.players.has(playerId)) return
          self.engine.markPlayerDisconnected(playerId)
          if (self.graceMs === 0) {
            self.engine.removePlayer(playerId)
            return
          }
          self._cancelGraceTimer(playerId)
          const t = setTimeout(() => {
            self.graceTimers.delete(playerId)
            // Only remove if still disconnected (no rejoin happened in the meantime)
            const p = self.engine.state.players.get(playerId)
            if (p?.disconnectedAt) self.engine.removePlayer(playerId)
          }, self.graceMs)
          self.graceTimers.set(playerId, t)
        },
      },
    })

    this.server = server
    this.port = server.port ?? this.port
    // Attach server to transport for WS broadcast
    this.transport.attachServer(server)

    const localIP = getLocalIP()

    console.log(`
  HashQuiz Dev Server
  ─────────────────────────────────────────
  Host:    http://localhost:3031/host/ (the first screen to open it controls the room)
  Players: http://${localIP}:3032/
  Join code: ${this.joinCode}
  ─────────────────────────────────────────
  Share the URL or join code with players.
  Press Ctrl+C to stop.
`)
    return this.port
  }

  /** Cancel any pending removal-on-grace-expiry timer for this player. */
  private _cancelGraceTimer(playerId: string): void {
    const t = this.graceTimers.get(playerId)
    if (t) {
      clearTimeout(t)
      this.graceTimers.delete(playerId)
    }
  }

  /** Port 3030 only carries the WebSocket and `/solo/*`: the apps are on 3031 (host) and 3032 (players). */
  private _infoHTML(): string {
    return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>HashQuiz server</title></head>
<body>
  <p>HashQuiz WebSocket server. Host screen: <a href="http://localhost:3031/host/">http://localhost:3031/host/</a></p>
</body>
</html>`
  }
}
