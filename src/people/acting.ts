import { GESTURES, type GestureDef, HURT } from './gestures'
import { CH, type Pose, PoseSprings, writePose } from './pose'
import type { Gesture } from './types'

/** Working pose between signals. */
const READY: Pose = {
  spine: [7, 0, 0], head: [-4, 0, 0], hip: [0, -0.05, 0], footL: [0.08, 0, 0.07], footR: [-0.08, 0, -0.05],
  R: { at: [0.34, -0.12, 0.62], elbow: 34, fingers: [0.05, 0.75, 0.7], palm: [-0.8, 0, 0.3] },
  L: { at: [0.3, -0.22, 0.6], elbow: 30, fingers: [0, 0.35, 1], palm: [-0.4, -0.8, 0.3] },
}

/** Decides which signal is in charge and passes it through the springs. */
export class Acting {
  readonly springs = new PoseSprings()
  private goal = new Float32Array(CH.size)
  private def: GestureDef | null = null
  private name: Gesture | null = null
  private t = 0
  private idleFor = 0
  private asked = false
  ready = false
  onStart: (d: GestureDef | null) => void = () => {}

  get current(): Gesture | null { return this.name }
  get whip(): number { return this.def?.whip?.(this.t) ?? 0 }
  get spin(): number { return this.def?.spin?.(this.t) ?? 0 }
  get prop(): GestureDef['prop'] { return this.def?.prop }

  play(g: Gesture) {
    if ((this.def === HURT && this.t < 0.45) || (this.name === 'tumba' && this.t < this.def!.dur)) return
    const d = GESTURES[g]
    if (d.hold) this.asked = true
    if (g === this.name) return
    if (d.hold && this.def && !this.def.hold && this.t < this.def.dur * 0.8) return
    this.begin(g, d)
  }
  hurt(down = false) { this.begin(down ? 'tumba' : null, down ? GESTURES.tumba : HURT) }
  private begin(g: Gesture | null, d: GestureDef | null) {
    this.name = g
    this.def = d
    this.t = 0
    this.idleFor = 0
    this.onStart(d)
  }

  update(dt: number) {
    if (this.def) {
      this.t += dt
      this.idleFor = this.asked ? 0 : this.idleFor + dt
      if (this.def.hold ? this.idleFor > 0.08 : this.t >= this.def.dur) this.begin(null, null)
    }
    this.asked = false
    writePose(this.def?.pose(this.t) ?? (this.ready ? READY : {}), this.goal)
    this.springs.step(this.goal, dt, this.def?.snap?.(this.t) ?? 1)
  }
}
