import { type Burst, BURST_N, drawBursts, fireBurst, FIREWORK_GAP, rand } from '../fireworks'
import type { Scene } from '../loop'

export interface FireworksProps {
  /** Seconds during which new fireworks keep starting (the last ones then fade out). */
  duration: number
}

interface FireworksState {
  bursts: Burst[]
  fired: boolean
  nextAt: number
}

/** Seconds before the first, full-size burst. */
export const FIRST_AT = 0.4

/**
 * Celebration without a podium (solo end screen): one accent burst in the upper
 * third, then smaller fireworks (mostly white, sometimes accent) every 0.8–1.6 s
 * until `duration`, the same as the hosted podium's.
 * Reduced motion: nothing is drawn.
 */
export const fireworksScene: Scene<FireworksState, FireworksProps> = {
  init() {
    return { bursts: [], fired: false, nextAt: 0 }
  },

  draw(f, s, p) {
    const { w, h, t, theme, reduced } = f
    if (reduced) return
    const radius = Math.max(Math.min(h * 0.04, w * 0.045) * 0.16, 1.8)
    if (!s.fired && t >= FIRST_AT) {
      fireBurst(f, s.bursts, w * 0.5, h * 0.22, 1, theme.accent, BURST_N)
      s.fired = true
      s.nextAt = t + rand(...FIREWORK_GAP)
    }
    if (s.fired && t >= s.nextAt && t < p.duration) {
      const scale = rand(0.45, 0.85)
      const color = Math.random() < 0.25 ? theme.accent : theme.dot
      fireBurst(f, s.bursts, rand(w * 0.15, w * 0.85), rand(h * 0.1, h * 0.4), scale, color, BURST_N * scale * 0.8)
      s.nextAt = t + rand(...FIREWORK_GAP)
    }
    s.bursts = drawBursts(f, s.bursts, radius)
  },
}
