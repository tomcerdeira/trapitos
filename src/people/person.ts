import * as THREE from 'three'
import type { FolkClip } from './bake'
import type { Batch, Dress, Playing } from './batch'
import type { FolkName } from './clips'
import type { Vec2 } from '../core/types'
import { angleTo } from './solid'

const FADE_CLIP = 0.28
const damp = (from: number, to: number, rate: number, dt: number) => from + (to - from) * (1 - Math.exp(-rate * dt))

export class Person {
  x = 0
  z = 0
  y = 0.15
  floor = 0.15
  heading = 0
  speed = 0
  fade = 0
  model: FolkName = 'm01'
  dress!: Dress
  tall = 1
  wide = 1
  clip: FolkClip = 'camina'
  readonly playing: Playing = { track: null!, at: Math.random(), prev: null, prevAt: 0, mix: 0 }
  private shown: FolkClip | null = null

  set(clip: FolkClip) { this.clip = clip }
  replay() { if (this.playing.track?.once) this.playing.at = 0 }

  animate(batch: Batch, dt: number) {
    const p = this.playing
    if (this.shown !== this.clip || !p.track) {
      const next = batch.baked.tracks.get(this.clip)!
      if (p.track) { p.prev = p.track; p.prevAt = p.at; p.mix = 1 }
      if (next.once) p.at = 0
      else if (!p.track?.stride || !next.stride) p.at = Math.random()
      p.track = next
      this.shown = this.clip
    }
    const step = (stride: number, seconds: number) => (stride ? (this.speed * dt) / (stride * this.tall) : dt / seconds)
    p.at = p.track.once ? Math.min(1, p.at + step(0, p.track.seconds)) : (p.at + step(p.track.stride, p.track.seconds)) % 1
    if (p.prev) {
      p.prevAt = p.prev.once ? p.prevAt : (p.prevAt + step(p.prev.stride, p.prev.seconds)) % 1
      p.mix -= dt / FADE_CLIP
      if (p.mix <= 0) { p.prev = null; p.mix = 0 }
    }
    this.y = damp(this.y, this.floor, 12, dt)
  }
  forget() { this.shown = null; this.playing.track = null!; this.playing.prev = null; this.playing.mix = 0 }

  glance(at: Vec2, dt: number) {
    let yaw = 0
    if (this.clip === 'camina' || this.clip === 'canchero' || this.clip === 'mayor' || this.clip === 'apurado' || this.clip === 'saludoMano') {
      const dx = at.x - this.x, dz = at.z - this.z
      if (dx * dx + dz * dz < 25) {
        const angle = angleTo(this.heading, Math.atan2(dx, dz))
        if (Math.abs(angle) < 1.55) yaw = THREE.MathUtils.clamp(angle, -0.72, 0.72)
      }
    }
    this.playing.gaze = damp(this.playing.gaze ?? 0, yaw, 8, dt)
  }

  turnTo(goal: number, rate: number, dt: number) { this.heading = angleTo(0, this.heading + angleTo(this.heading, goal) * (1 - Math.exp(-rate * dt))) }

  matrix(origin: THREE.Vector3, out: THREE.Matrix4): THREE.Matrix4 {
    const [s, c] = [Math.sin(this.heading), Math.cos(this.heading)]
    const [w, h] = [this.tall * this.wide, this.tall]
    return out.set(c * w, 0, s * w, this.x - origin.x, 0, h, 0, this.y, -s * w, 0, c * w, this.z - origin.z, 0, 0, 0, 1)
  }
}
