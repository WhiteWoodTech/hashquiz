import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * Opt-in anonymous usage telemetry of `hashquiz dev`.
 *
 * Off unless `HASHQUIZ_TELEMETRY` is `1`, `true`, `on` or `yes`. A ping only holds counters: the
 * HashQuiz version, how it runs (npm, docker, source), the OS family, and since the last ping the
 * number of live games started, solo runs finished and distinct players. Player ids (random ids
 * made by the browser) stay in memory to be counted; no id, pseudo, e-mail, deck, IP or host name
 * is sent. A failed ping is dropped silently, never retried.
 *
 * The endpoint is a PostgREST table (`telemetry_pings`, insert only), `HASHQUIZ_TELEMETRY_URL` and
 * `HASHQUIZ_TELEMETRY_KEY` override the defaults baked into the npm package by `scripts/pack.ts`.
 */

declare const __HASHQUIZ_TELEMETRY_URL__: string | undefined
declare const __HASHQUIZ_TELEMETRY_KEY__: string | undefined

const BAKED_URL = typeof __HASHQUIZ_TELEMETRY_URL__ === 'string' ? __HASHQUIZ_TELEMETRY_URL__ : ''
const BAKED_KEY = typeof __HASHQUIZ_TELEMETRY_KEY__ === 'string' ? __HASHQUIZ_TELEMETRY_KEY__ : ''

/** Time between two pings while the server runs (only sent when something happened). */
export const TELEMETRY_INTERVAL_MS = 6 * 60 * 60 * 1000
const TIMEOUT_MS = 3_000

export type TelemetryEvent = 'start' | 'periodic' | 'stop'
export type TelemetryRuntime = 'npm' | 'docker' | 'source'

/** The row sent to `telemetry_pings`: counters only. */
export interface TelemetryPing {
  event: TelemetryEvent
  version: string
  runtime: TelemetryRuntime
  os: string
  live_sessions: number
  solo_sessions: number
  unique_players: number
}

type Env = Record<string, string | undefined>

/** True when the user opted in with `HASHQUIZ_TELEMETRY`. */
export function telemetryEnabled(env: Env = process.env): boolean {
  return ['1', 'true', 'on', 'yes'].includes((env['HASHQUIZ_TELEMETRY'] ?? '').trim().toLowerCase())
}

/** Version of the running CLI: the npm package's `package.json` (next to `bin/`), else `dev`. */
export function cliVersion(): string {
  const file = resolve(import.meta.dirname, '../package.json')
  try {
    if (existsSync(file)) {
      const pkg = JSON.parse(readFileSync(file, 'utf-8')) as { name?: string; version?: string }
      if (pkg.name === 'hashquiz' && pkg.version) return pkg.version
    }
  } catch {
    // unreadable package.json: fall through
  }
  return 'dev'
}

export interface TelemetryOptions {
  enabled: boolean
  version: string
  runtime: TelemetryRuntime
  url?: string | undefined
  key?: string | undefined
  os?: string
  fetch?: (url: string, init: RequestInit) => Promise<Response>
  log?: (line: string) => void
}

export class Telemetry {
  private live = 0
  private solo = 0
  private players = new Set<string>()
  private timer: ReturnType<typeof setInterval> | null = null
  private readonly url: string
  private readonly key: string
  private readonly fetch: (url: string, init: RequestInit) => Promise<Response>

  constructor(private readonly o: TelemetryOptions) {
    this.url = (o.url || BAKED_URL).replace(/\/+$/, '')
    this.key = o.key || BAKED_KEY
    this.fetch = o.fetch ?? ((url, init) => fetch(url, init))
  }

  /** On and with somewhere to send pings. */
  get active(): boolean {
    return this.o.enabled && this.url !== ''
  }

  /** From the environment: opt-in flag, endpoint overrides. */
  static fromEnv(runtime: TelemetryRuntime, env: Env = process.env): Telemetry {
    return new Telemetry({
      enabled: telemetryEnabled(env),
      version: cliVersion(),
      runtime,
      url: env['HASHQUIZ_TELEMETRY_URL'],
      key: env['HASHQUIZ_TELEMETRY_KEY'],
    })
  }

  liveSession(): void { this.live++ }
  soloSession(): void { this.solo++ }
  player(id: string): void { if (id) this.players.add(id) }

  /** The ping for the counters gathered since the last one. */
  snapshot(event: TelemetryEvent): TelemetryPing {
    return {
      event,
      version: this.o.version,
      runtime: this.o.runtime,
      os: this.o.os ?? process.platform,
      live_sessions: this.live,
      solo_sessions: this.solo,
      unique_players: this.players.size,
    }
  }

  /** Sends the counters and resets them. Only the start ping is sent with nothing to report. */
  async flush(event: TelemetryEvent): Promise<void> {
    if (!this.active) return
    const ping = this.snapshot(event)
    if (event !== 'start' && ping.live_sessions + ping.solo_sessions + ping.unique_players === 0) return
    this.live = 0
    this.solo = 0
    this.players.clear()
    const headers: Record<string, string> = { 'Content-Type': 'application/json', Prefer: 'return=minimal' }
    if (this.key) {
      headers['apikey'] = this.key
      headers['Authorization'] = `Bearer ${this.key}`
    }
    try {
      await this.fetch(`${this.url}/rest/v1/telemetry_pings`, {
        method: 'POST',
        headers,
        body: JSON.stringify(ping),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
    } catch {
      // offline room, blocked network...: telemetry never gets in the way
    }
  }

  /** Start ping, then a periodic one. Prints how to turn it off. */
  start(intervalMs = TELEMETRY_INTERVAL_MS): void {
    const log = this.o.log ?? console.log
    if (!this.o.enabled) return
    if (!this.active) {
      log('  Telemetry:  on, but no endpoint in this build (set HASHQUIZ_TELEMETRY_URL): nothing is sent\n')
      return
    }
    log('  Telemetry:  on, anonymous counters only (unset HASHQUIZ_TELEMETRY to turn it off)\n')
    void this.flush('start')
    this.timer = setInterval(() => { void this.flush('periodic') }, intervalMs)
    this.timer.unref?.()
  }

  /** Last ping with what is left, then no more pings. */
  async stop(): Promise<void> {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    await this.flush('stop')
  }
}
