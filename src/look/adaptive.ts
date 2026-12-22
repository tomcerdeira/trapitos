import type { Quality } from '../core/types'

const ORDER: Quality[] = ['minima', 'baja', 'media', 'alta']
const SLOW = 1.29 // times the target period
const EASY = 1.22
const GOAL = 16.7
const MIN = 0.62
/** Longer frames are loading or hidden tabs: they say nothing about the GPU. */
const HITCH = 250
const WINDOW = 45
const SUSTAINED = 1500
/** At double the period nobody waits: it drops a level without trying resolution first. */
const AWFUL = { times: 2, sustained: 500 }
const HEADROOM = 20_000

/**
 * Decides with the median of the last frames. Lowers resolution first and then level; raises gradually.
 * If even at the bottom the rate doesn't improve, the limit is the screen (30 Hz, battery saver): restores everything and takes that rate as normal.
 */
export class Adaptive {
  /** Internal resolution scale. */
  scale = 1
  enabled = true
  private gaps: number[] = []
  private last = 0
  private quietUntil = 0
  private slowFor = 0
  private easyFor = 0
  private patience = 4000
  private raisedAt = -1e9
  private goal = GOAL
  private start: { ms: number; quality: Quality; scale: number } | null = null
  private top: Quality

  constructor(top: Quality) { this.top = top }

  /** Doesn't measure for a while: arrivals, trips and cuts bring their own loads. */
  hold(now: number, ms = 2000) { this.quietUntil = Math.max(this.quietUntil, now + ms); this.forget() }
  private forget() { this.gaps = []; this.slowFor = this.easyFor = 0 }

  /** Returns the new level if it must change. */
  tick(now: number, quality: Quality): Quality | null {
    const gap = now - this.last
    this.last = now
    if (!this.enabled || now < this.quietUntil || gap > HITCH || gap <= 0) return null
    this.gaps = [...this.gaps.slice(1 - WINDOW), gap]
    if (this.gaps.length < 20) return null
    const ms = [...this.gaps].sort((a, b) => a - b)[this.gaps.length >> 1]
    const { goal } = this
    this.slowFor = ms > goal * SLOW ? this.slowFor + gap : 0
    this.easyFor = ms < goal * EASY ? this.easyFor + gap : 0
    // The screen went faster again.
    if (goal > GOAL && ms < goal * 0.8) this.goal = Math.max(GOAL, ms)
    if (this.slowFor > (ms > goal * AWFUL.times ? AWFUL.sustained : SUSTAINED)) return this.lower(now, quality, ms)
    if (this.easyFor > 2500) this.start = null
    return this.raise(now, quality)
  }
  private lower(now: number, quality: Quality, ms: number): Quality | null {
    this.forget()
    this.start ??= { ms, quality, scale: this.scale }
    if (now - this.raisedAt < 6000) this.patience = Math.min(120_000, this.patience * 2)
    if (this.scale > MIN && ms < this.goal * AWFUL.times) { this.scale = Math.max(MIN, this.scale - 0.19); return null }
    const next = ORDER[ORDER.indexOf(quality) - 1]
    if (next) { this.scale = 0.8; return next }
    const { start } = this
    if (ms < start.ms * 0.93) return null
    this.goal = ms
    this.scale = start.scale
    this.start = null
    return start.quality === quality ? null : start.quality
  }
  private raise(now: number, quality: Quality): Quality | null {
    if (this.scale < 1) {
      if (this.easyFor > this.patience) { this.scale = Math.min(1, this.scale + 0.08); this.mark(now) }
      return null
    }
    const next = ORDER[ORDER.indexOf(quality) + 1]
    if (quality === this.top || !next || this.easyFor < Math.max(HEADROOM, this.patience)) return null
    this.scale = 0.7
    this.mark(now)
    return next
  }
  private mark(now: number) { this.easyFor = 0; this.raisedAt = now }

  /** With the loading screen covering: level to try if the current one gave `ms` per frame, or `null` if it is enough. */
  below(quality: Quality, ms: number): Quality | null {
    if (ms <= GOAL * SLOW) return null
    const i = ORDER.indexOf(quality)
    return ORDER[i - (ms > GOAL * 3 ? 2 : 1)] ?? (i ? ORDER[0] : null)
  }
  /** Manually chosen level: also the ceiling it can return to. */
  reset(top: Quality) { this.top = top; this.scale = 1; this.start = null; this.forget() }
}
