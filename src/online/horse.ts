import * as THREE from 'three'
import type { Vec2 } from '../core/types'

const TAU = Math.PI * 2
const STRIDES_PER_SECOND = 2.3
const STANCE = 0.28
const HOP = 0.14
const LEG = { knee: 0.55, fetlock: 0.17, top: 1.1 }
const BACK_HOCK = -0.09
const BODY: readonly [y: number, z: number] = [1.2, 0]

/** The back feet land first, then the front ones. After that all four are in the air. */
const LEGS = [
  { x: -0.15, z: -0.6, lands: 0 }, { x: 0.15, z: -0.6, lands: 0.1 },
  { x: -0.14, z: 0.55, lands: 0.38 }, { x: 0.14, z: 0.55, lands: 0.5 },
] as const
const NECK = 1, TAIL = 2, TAIL_TIP = 3, FIRST_LEG = 4

const { smoothstep, lerp } = THREE.MathUtils
const wrap = (x: number) => x - Math.floor(x)

/** Which bones move a point of the standing horse. */
function weigh(x: number, y: number, z: number): [bone: number, weight: number][] {
  const tail = smoothstep(-z, 0.86, 0.96)
  if (tail) {
    const tip = smoothstep(1.1 - y, 0, 0.3)
    return [[0, 1 - tail], [TAIL, tail * (1 - tip)], [TAIL_TIP, tail * tip]]
  }
  const neck = smoothstep(y, 1.28, 1.58) * smoothstep(z, 0.2, 0.5)
  if (neck) return [[0, 1 - neck], [NECK, neck]]
  const leg = smoothstep(LEG.top - y, 0, 0.3) * smoothstep(0.36 - Math.abs(z - (z > 0 ? 0.55 : -0.63)), 0, 0.14)
  if (!leg) return [[0, 1]]
  const bone = FIRST_LEG + ((z > 0 ? 2 : 0) + (x > 0 ? 1 : 0)) * 3
  const low = smoothstep(LEG.knee + 0.06 - y, 0, 0.12), foot = smoothstep(LEG.fetlock + 0.03 - y, 0, 0.06)
  return [[0, 1 - leg], [bone, leg * (1 - low)], [bone + 1, leg * low * (1 - foot)], [bone + 2, leg * low * foot]]
}

function skin(standing: THREE.BufferGeometry) {
  const shape = standing.clone(), at = shape.getAttribute('position')
  const bones = new Uint16Array(at.count * 4), weights = new Float32Array(at.count * 4)
  for (let i = 0; i < at.count; i++) weigh(at.getX(i), at.getY(i), at.getZ(i)).forEach(([bone, weight], k) => {
    bones[i * 4 + k] = bone
    weights[i * 4 + k] = weight
  })
  shape.setAttribute('skinIndex', new THREE.BufferAttribute(bones, 4))
  shape.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4))
  return shape
}

/** The angles of one leg. A bigger `hip` is more to the front, and `fold` lifts the foot behind. */
function step(phase: number, front: boolean) {
  const [ahead, behind] = front ? [0.72, 0.62] : [0.66, 0.72]
  if (phase < STANCE) {
    const k = phase / STANCE
    return { hip: lerp(ahead, -behind, k), fold: 0, foot: -0.4 * Math.sin(k * Math.PI) }
  }
  const k = (phase - STANCE) / (1 - STANCE)
  return { hip: lerp(-behind, ahead, smoothstep(k, 0.05, 0.92)), fold: (front ? 1.7 : 1.25) * Math.sin(Math.PI * k ** 0.8), foot: 0.9 * Math.sin(Math.PI * Math.min(1, k * 1.25)) }
}

/** A horse that gallops. `standing` is the model with its four legs straight. */
export function makeHorse(standing: THREE.Group) {
  const { geometry, material } = standing.children[0] as THREE.Mesh
  const bone = (parent: THREE.Bone | null, y: number, z: number, x = 0) => {
    const made = new THREE.Bone()
    made.position.set(x, y, z)
    parent?.add(made)
    return made
  }
  const body = bone(null, ...BODY)
  const neck = bone(body, 0.1, 0.5), tail = bone(body, 0.17, -0.87), tip = bone(tail, -0.36, -0.12)
  const legs = LEGS.map(({ x, z }) => {
    const hock = z < 0 ? BACK_HOCK : 0
    const hip = bone(body, LEG.top - BODY[0], z, x), knee = bone(hip, LEG.knee - LEG.top, hock)
    return { hip, knee, foot: bone(knee, LEG.fetlock - LEG.knee, -hock * 0.35) }
  })
  const root = new THREE.SkinnedMesh(skin(geometry), material)
  root.add(body)
  root.updateMatrixWorld(true)
  root.bind(new THREE.Skeleton([body, neck, tail, tip, ...legs.flatMap(({ hip, knee, foot }) => [hip, knee, foot])]))
  root.castShadow = root.receiveShadow = true
  root.frustumCulled = false
  root.visible = false
  let landed = 0

  return {
    root,
    /** Returns the feet that hit the ground since the last call, as places on the road. */
    gallop(at: Vec2 & { y: number; heading: number }, seconds: number): Vec2[] {
      const phase = wrap(seconds * STRIDES_PER_SECOND)
      const pitch = -0.1 * Math.cos(TAU * (phase - 0.1))
      let lowest = Infinity
      legs.forEach(({ hip, knee, foot }, i) => {
        const { hip: a, fold, foot: b } = step(wrap(phase - LEGS[i].lands), i > 1)
        hip.rotation.x = -a
        knee.rotation.x = fold
        foot.rotation.x = b
        // Where the hoof is, to keep the lowest one on the road.
        const hock = knee.position.z
        let [y, z] = [-0.17 * Math.cos(b), -0.17 * Math.sin(b)]
        for (const [joint, turn] of [[foot.position, fold], [knee.position, -a], [hip.position, pitch]] as const) {
          const [py, pz] = [joint.y + y, (joint === knee.position ? hock : joint.z) + z]
          y = py * Math.cos(turn) - pz * Math.sin(turn)
          z = py * Math.sin(turn) + pz * Math.cos(turn)
        }
        lowest = Math.min(lowest, y)
      })
      const flying = LEGS[3].lands + STANCE
      body.position.y = -lowest + HOP * Math.sin(Math.PI * Math.max(0, (phase - flying) / (1 - flying)))
      body.rotation.x = pitch
      neck.rotation.x = 0.34 + 0.15 * Math.cos(TAU * (phase - 0.5))
      tail.rotation.x = 0.95 + 0.16 * Math.sin(TAU * phase)
      tail.rotation.y = 0.12 * Math.sin(seconds * 5)
      tip.rotation.x = 0.25 + 0.2 * Math.sin(TAU * (phase - 0.2))
      root.visible = true
      root.position.set(at.x, at.y, at.z)
      root.rotation.y = at.heading
      const before = landed
      landed = phase
      const [s, c] = [Math.sin(at.heading), Math.cos(at.heading)]
      return LEGS.filter(({ lands }) => before <= phase ? lands > before && lands <= phase : lands > before || lands <= phase)
        .map(({ x, z }) => ({ x: at.x + c * x + s * (z + 0.6), z: at.z - s * x + c * (z + 0.6) }))
    },
  }
}
