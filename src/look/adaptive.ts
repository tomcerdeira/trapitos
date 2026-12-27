import type { Quality } from '../core/types'

const ORDER: Quality[] = ['minima', 'baja', 'media', 'alta']
const SLOW = 1.29
const EASY = 1.22
const GOAL = 16.7
const MIN = 0.62
const HITCH = 250
const WINDOW = 45
const SUSTAINED = 1500
const AWFUL = { times: 2, sustained: 500 }
const HEADROOM = 20_000

export class Adaptive {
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

  hold(now: number, ms = 2000) { this.quietUntil = Math.max(this.quietUntil, now + ms); this.forget() }
  private forget() { this.gaps = []; this.slowFor = this.easyFor = 0 }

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
    if (goal > GOAL && ms < goal * 0.8) this.goal = Math.max(GOAL, ms)
    if (this.slowFor > (ms > goal * AWFUL.times ? AWFUL.sustained : SUSTAINED)) return this.lower(now, quality, ms)
    if (this.easyFor > 2500) this.start = null
    return this.raise(now, quality)
  }
  private lower(now: number, quality: Quality, ms: number): Quality | null {
    this.forget()
    this.start ??= { ms, quality, scale: this.scale }
    if (now - this.raisedAt < 6000) this.patience = Math.min(120_000, this.patience * 2)
    const next = ORDER[ORDER.indexOf(quality) - 1]
    if (this.scale > MIN && (!next || ms < this.goal * AWFUL.times)) { this.scale = Math.max(MIN, this.scale - 0.19); return null }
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

  below(quality: Quality, ms: number): Quality | null {
    if (ms <= GOAL * SLOW) return null
    const i = ORDER.indexOf(quality)
    return ORDER[i - (ms > GOAL * 3 ? 2 : 1)] ?? (i ? ORDER[0] : null)
  }
  reset(top: Quality) { this.top = top; this.scale = 1; this.start = null; this.forget() }
}
