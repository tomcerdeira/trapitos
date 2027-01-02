import { GESTURES, type GestureDef, HURT } from './gestures'
import { inAir } from './fieldGestures'
import { CH, type Pose, PoseSprings, writePose } from './pose'
import type { Gesture } from './types'

const READY: Pose = {
  spine: [7, 0, 0], head: [-4, 0, 0], hip: [0, -0.05, 0], footL: [0.08, 0, 0.07], footR: [-0.08, 0, -0.05],
  R: { at: [0.34, -0.12, 0.62], elbow: 34, fingers: [0.05, 0.75, 0.7], palm: [-0.8, 0, 0.3] },
  L: { at: [0.3, -0.22, 0.6], elbow: 30, fingers: [0, 0.35, 1], palm: [-0.4, -0.8, 0.3] },
}

const POLE: Pose = {
  spine: [3, -6, 0],
  R: { at: [0.34, -0.16, 0.5], elbow: 42, fingers: [-0.15, 0.1, 1], palm: [-1, 0, 0.1], curl: [0.7, 0.9, 0.9, 0.9, 0.9] },
}

export class Acting {
  readonly springs = new PoseSprings()
  private goal = new Float32Array(CH.size)
  private def: GestureDef | null = null
  private name: Gesture | null = null
  private t = 0
  private idleFor = 0
  private asked = false
  private waiting = 0
  private idleIndex = 0
  private resting = false
  private wiped = false
  ready = false
  carrying = false
  /** From 0 to 1 while the player flies over a trampoline. */
  flight: number | null = null

  get current(): Gesture | null { return this.name }
  get raisingRag() { return this.name === 'selfieTrapo' && this.t < 0.26 }
  get whip(): number { return this.def?.whip?.(this.t) ?? 0 }
  get spin(): number { return this.def?.spin?.(this.t) ?? 0 }
  get lift(): number { return this.def?.lift?.(this.t) ?? 0 }
  get timedProp() { return this.def?.showProp ? this.def.prop : undefined }
  get prop() { return this.def?.showProp && !this.def.showProp(this.t) ? undefined : this.def?.prop }

  play(g: Gesture) {
    if ((this.def === HURT && this.t < 0.45) || (this.name === 'tumba' && this.t < this.def!.dur)) return
    const d = GESTURES[g]
    if (d.hold) this.asked = true
    if (g === this.name) return
    if (d.hold && g !== 'sentado' && !this.resting && this.def && !this.def.hold && this.t < this.def.dur * 0.8) return
    this.begin(g, d)
  }
  hurt(down = false) { this.begin(down ? 'tumba' : null, down ? GESTURES.tumba : HURT) }
  private begin(g: Gesture | null, d: GestureDef | null) {
    this.resting = false
    this.waiting = 0
    this.name = g
    this.def = d
    this.t = 0
    this.idleFor = 0
  }

  update(dt: number, free = false, hat = false, sweaty = false) {
    if (!sweaty) this.wiped = false
    if (!free || this.ready || this.carrying) {
      if (this.resting) this.begin(null, null)
      this.waiting = 0
    } else if (!this.def && (this.waiting += dt) > 5.5) {
      const list: Gesture[] = ['mira', 'celular', 'truco', hat ? 'acomoda' : 'rasca', 'estira', 'apoya', 'mate', 'rasca']
      const next = sweaty && !this.wiped ? 'sudor' : list[this.idleIndex++ % list.length]
      if (next === 'sudor') this.wiped = true
      this.begin(next, GESTURES[next])
      this.resting = true
    }
    if (this.def) {
      this.t += dt
      this.idleFor = this.asked ? 0 : this.idleFor + dt
      if (this.def.hold ? this.idleFor > 0.08 : this.t >= this.def.dur) this.begin(null, null)
    }
    this.asked = false
    const base = this.flight === null ? this.ready ? READY : {} : inAir(this.flight)
    writePose({ ...base, ...(this.carrying && POLE), ...this.def?.pose(this.t) }, this.goal)
    this.springs.step(this.goal, dt, this.def?.snap?.(this.t) ?? 1)
  }
}
