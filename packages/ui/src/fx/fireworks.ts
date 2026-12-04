import { clamp01, dot, line } from './draw'
import type { Frame } from './loop'

interface Spark {
  x: number
  y: number
  vx: number
  vy: number
  a: number
}

/** One firework: an expanding ring and a gerbe of sparks from (x, y). */
export interface Burst {
  x: number
  y: number
  at: number
  /** Relative size (1 = a winner's burst, smaller ones get a tighter ring). */
  scale: number
  color: string
  sparks: Spark[]
}

/** Sparks of a full-size burst. */
export const BURST_N = 70
/** Seconds between two looping fireworks (min, max). */
export const FIREWORK_GAP: [number, number] = [0.8, 1.6]
/** Upper bound on live sparks, to stay smooth on large games and small phones. */
export const MAX_SPARKS = 250
const RING_DURATION = 1.4

export const rand = (a: number, b: number): number => a + Math.random() * (b - a)
const ease = (v: number): number => 1 - Math.pow(1 - clamp01(v), 3)

const liveSparks = (bursts: Burst[]): number => bursts.reduce((n, b) => n + b.sparks.length, 0)

/** Adds a burst of up to `n` sparks at (x, y), within the `MAX_SPARKS` budget. */
export function fireBurst(f: Frame, bursts: Burst[], x: number, y: number, scale: number, color: string, n: number): void {
  const count = Math.min(Math.round(n), MAX_SPARKS - liveSparks(bursts))
  if (count <= 0) return
  const sparks = Array.from({ length: count }, () => {
    const a = rand(0, Math.PI * 2)
    const v = rand(60, 200) * Math.max(f.h / 1080, 0.5) * 1.6 * scale
    return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40 * scale, a: 1 }
  })
  bursts.push({ x, y, at: f.t, scale, color, sparks })
}

/** Moves and draws every burst (ring, then sparks with light gravity, drag and fade); returns the live ones. */
export function drawBursts(f: Frame, bursts: Burst[], radius: number): Burst[] {
  const { t, dt, h } = f
  for (const b of bursts) {
    const u = (t - b.at) / RING_DURATION
    if (u < 1) {
      const rr = ease(u) * h * (b.scale < 1 ? 0.28 : 0.4) * b.scale
      const steps = 48
      for (let i = 0; i < steps; i++) {
        const a0 = (i / steps) * Math.PI * 2
        const a1 = ((i + 1) / steps) * Math.PI * 2
        line(f, b.x + Math.cos(a0) * rr, b.y + Math.sin(a0) * rr, b.x + Math.cos(a1) * rr, b.y + Math.sin(a1) * rr, 2.5 * (1 - u), 1.5, b.color)
      }
    }
    for (const p of b.sparks) {
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vx *= 0.97
      p.vy = p.vy * 0.97 + 30 * dt
      p.a -= dt * 0.4
      if (p.a > 0) dot(f, p.x, p.y, radius * 0.9 * Math.max(b.scale, 0.7), p.a, b.color)
    }
    b.sparks = b.sparks.filter((p) => p.a > 0)
  }
  return bursts.filter((b) => b.sparks.length > 0 || t - b.at < RING_DURATION)
}
