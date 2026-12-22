import * as THREE from 'three'
import { Rig } from './rig'

// Fase única para caminar y correr: el pie que apoya va a la velocidad del suelo.

export interface Gait { clip: THREE.AnimationClip; /** Metros por ciclo. */ stride: number; /** Fase en que el pie izquierdo llega adelante. */ offset: number }

/** El clip sin las pistas de huesos que este esqueleto no tiene. */
export function fitClip(rig: Rig, clip: THREE.AnimationClip): THREE.AnimationClip {
  const known = new Set(rig.bones.map((b) => b.name))
  return new THREE.AnimationClip(clip.name, clip.duration, clip.tracks.filter((t) => known.has(t.name.slice(0, t.name.lastIndexOf('.')))))
}

/** Mide zancada y fase de un clip sobre un esqueleto real. */
export function measureGait(rig: Rig, clip: THREE.AnimationClip): Gait {
  const mixer = new THREE.AnimationMixer(rig.skeletonRoot)
  const action = mixer.clipAction(clip).play()
  const N = 48
  const foot = [rig.id('L_Foot'), rig.id('R_Foot')]
  const track: { z: number[]; y: number[] }[] = [{ z: [], y: [] }, { z: [], y: [] }]
  for (let i = 0; i < N; i++) {
    action.time = (i / N) * clip.duration
    mixer.update(0)
    rig.fk()
    foot.forEach((f, k) => { track[k].z.push(rig.pos[f].z); track[k].y.push(rig.pos[f].y) })
  }
  mixer.stopAllAction()
  mixer.uncacheRoot(rig.skeletonRoot)
  const speeds: number[] = []
  for (const { z, y } of track) {
    const low = Math.min(...y)
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N
      const v = ((z[i] - z[j]) * N) / clip.duration
      if (y[i] < low + 0.03 && y[j] < low + 0.03 && v > 0.2) speeds.push(v)
    }
  }
  speeds.sort((a, b) => a - b)
  const native = speeds[speeds.length >> 1] ?? 1
  const front = track[0].z.indexOf(Math.max(...track[0].z))
  rig.reset()
  rig.fk()
  return { clip, stride: native * clip.duration, offset: front / N }
}

const smooth = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k) }

export class Locomotion {
  private mixer: THREE.AnimationMixer
  private idle: THREE.AnimationAction
  private walk: THREE.AnimationAction
  private run: THREE.AnimationAction
  private extra: THREE.AnimationAction | null = null
  private extraWeight = 0
  private gaits: { walk: Gait; run: Gait }
  phase = 0
  /** 0 quieto, 1 en marcha. */
  moving = 0
  running = 0
  /** Cuánto se alarga el paso del clip para no patalear a alta velocidad. */
  warp = 1

  constructor(private rig: Rig, clips: ReadonlyMap<string, THREE.AnimationClip>) {
    this.mixer = new THREE.AnimationMixer(rig.skeletonRoot)
    this.gaits = { walk: measureGait(rig, fitClip(rig, clips.get('walk')!)), run: measureGait(rig, fitClip(rig, clips.get('run')!)) }
    const play = (clip: THREE.AnimationClip) => this.mixer.clipAction(clip).setEffectiveWeight(0).play()
    this.idle = play(fitClip(rig, clips.get('idle')!))
    this.walk = play(this.gaits.walk.clip)
    this.run = play(this.gaits.run.clip)
  }

  /** Clip de cuerpo entero para un gesto; null lo suelta. */
  overlay(clip: THREE.AnimationClip | null) {
    if (!clip) { this.extraWeight = 0; return }
    const next = this.mixer.clipAction(clip)
    if (next !== this.extra) { this.extra?.stop(); this.extra = next.setEffectiveWeight(0) }
    next.reset().play()
    this.extraWeight = 1
  }

  update(dt: number, speed: number, turning: number) {
    const step = Math.max(speed, Math.min(0.75, Math.abs(turning) * 0.22))
    this.moving += (smooth(0.05, 0.7, step) - this.moving) * (1 - Math.exp(-dt * 16))
    this.running += (smooth(2.3, 3.5, speed) - this.running) * (1 - Math.exp(-dt * 9))
    const { walk, run } = this.gaits
    const native = THREE.MathUtils.lerp(walk.stride / walk.clip.duration, run.stride / run.clip.duration, this.running)
    this.warp = THREE.MathUtils.clamp((step / native) ** 0.45, 0.8, 1.45)
    const stride = THREE.MathUtils.lerp(walk.stride, run.stride, this.running) * this.warp
    this.phase = (this.phase + (step / stride) * dt) % 1
    const cheer = this.extra ? this.extra.getEffectiveWeight() + (this.extraWeight - this.extra.getEffectiveWeight()) * (1 - Math.exp(-dt * 9)) : 0
    this.extra?.setEffectiveWeight(cheer)
    if (this.extra && cheer < 0.004 && !this.extraWeight) { this.extra.stop(); this.extra = null }
    const base = 1 - cheer
    this.idle.setEffectiveWeight((1 - this.moving) * base)
    this.set(this.walk, this.gaits.walk, this.moving * (1 - this.running) * base)
    this.set(this.run, this.gaits.run, this.moving * this.running * base)
    this.idle.time = (this.idle.time + dt) % this.idle.getClip().duration
    if (this.extra) this.extra.time = (this.extra.time + dt) % this.extra.getClip().duration
    this.rig.restore()
    this.mixer.update(0)
    this.rig.save()
  }
  private set(a: THREE.AnimationAction, g: Gait, weight: number) {
    a.setEffectiveWeight(weight)
    a.time = ((this.phase + g.offset) % 1) * g.clip.duration
  }
}
