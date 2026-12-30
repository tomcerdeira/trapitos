import * as THREE from 'three'
import { Cloth } from '../people/cloth'
import { mateModel } from '../people/props'
import { cono } from '../puesto/muebles'
import type { Puesto } from '../puesto/puesto'
import type { Dust } from './dust'
import type { DropKind } from './socket'

const FALL_FROM = 9
const FALL_SECONDS = 1
const FLOATS_AT = 0.9
const TAKE_SECONDS = 0.32
const VANISH_SECONDS = 0.25
const LIFT = 0.05
const GOLD = '#ffc944'
const RAY_HEIGHT = 5
const WET_CLOTH = 2
const CONES = 4
const CONE_SCALE = 1.25

/** Hangs from its middle, like a rag on a hook. */
function wetRag() {
  const cloth = new Cloth()
  cloth.setLevel(WET_CLOTH)
  const shape = new THREE.PlaneGeometry(0.62, 0.95, 12, 12)
  const at = shape.getAttribute('position')
  for (let i = 0; i < at.count; i++) {
    const [x, y] = [at.getX(i), at.getY(i)]
    const gather = 0.35 + 0.65 * THREE.MathUtils.smoothstep(0.475 - y, 0, 0.7)
    at.setXYZ(i, x * gather, y, 0.09 * Math.sin(x * 17 + y * 2) * (1.2 - gather * 0.5))
  }
  shape.computeVertexNormals()
  const mesh = new THREE.Mesh(shape, cloth.mesh.material)
  mesh.castShadow = true
  return new THREE.Group().add(mesh)
}

export function dropModels(puesto: Puesto) {
  const cone = (scale: number) => {
    const made = puesto.make('cono de la sala', o => cono(o, 0, 0, 0))
    made.scale.setScalar(scale)
    return made
  }
  const make: Record<DropKind, () => THREE.Group> = {
    trapo: wetRag,
    mate() {
      const mate = mateModel().group(new THREE.Group())
      mate.scale.setScalar(6)
      return new THREE.Group().add(mate)
    },
    conos() {
      const small = cone(1.4)
      small.position.y = -0.4
      return new THREE.Group().add(small)
    },
  }
  return {
    make: (kind: DropKind) => make[kind](),
    /** Two lines of cones, one at each end of a corner. */
    fence(length: number, width: number) {
      const root = new THREE.Group()
      for (const end of [-1, 1]) for (let i = 0; i < CONES; i++) {
        const one = cone(CONE_SCALE)
        one.position.set(((i + 0.5) / CONES - 0.5) * width, 0, end * length / 2)
        root.add(one)
      }
      return root
    },
  }
}

const { clamp, smoothstep } = THREE.MathUtils

/** Grows from nothing, a bit too much, and settles. */
export const pop = (seconds: number, length = 0.35) => {
  const k = clamp(seconds / length, 0, 1) - 1
  return 1 + 2.7 * k ** 3 + 1.7 * k ** 2
}

/** Cones fall one after another, and shrink when they go away. Returns false when nothing is left to see. */
export function moveFence(fence: THREE.Group, isOn: boolean, seconds: number) {
  fence.children.forEach((cone, i) => {
    const k = seconds - i * 0.05, fall = clamp(k / 0.28, 0, 1), after = clamp((k - 0.28) / 0.22, 0, 1)
    cone.visible = !isOn || k > 0
    cone.position.y = isOn ? 3 * (1 - fall ** 2) + 0.22 * Math.sin(after * Math.PI) : 0
    cone.scale.setScalar(CONE_SCALE * (isOn ? 1 : Math.max(0.001, 1 - k / 0.25)))
  })
  return isOn || seconds < 0.25 + fence.children.length * 0.05
}

interface Falling { kind: DropKind; model: THREE.Group; seen: number; hasLanded: boolean }
interface Leaving { model: THREE.Group; since: number; from: THREE.Vector3; to: (() => THREE.Vector3 | null) | null }

/** The object in the street: a target on the road, the fall, the landing, and the way to the player who takes it. */
export function createDrops(models: ReturnType<typeof dropModels>, dust: Dust) {
  const root = new THREE.Group()
  const flat = (shape: THREE.BufferGeometry, opacity: number) => {
    const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }))
    root.add(mesh)
    return mesh
  }
  const target = flat(new THREE.RingGeometry(0.78, 0.9, 40).rotateX(-Math.PI / 2), 0.9)
  const spot = flat(new THREE.CircleGeometry(0.78, 40).rotateX(-Math.PI / 2), 0.2)
  const rayShape = new THREE.CylinderGeometry(0.5, 0.62, RAY_HEIGHT, 24, 1, true).translate(0, RAY_HEIGHT / 2, 0)
  const height = rayShape.getAttribute('position')
  rayShape.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: height.count }, (_, i) => [1, 1, 1, 1 - height.getY(i) / RAY_HEIGHT]).flat(), 4))
  const ray = flat(rayShape, 0)
  ray.material.vertexColors = true
  ray.material.side = THREE.DoubleSide
  ray.material.blending = THREE.AdditiveBlending
  let falling: Falling | null = null
  let leaving: Leaving[] = []
  const show = (on: boolean) => { target.visible = spot.visible = ray.visible = on }
  show(false)

  function drop(to: Leaving['to'] = null) {
    if (!falling) return
    leaving = [...leaving, { model: falling.model, since: performance.now(), from: falling.model.position.clone(), to }]
    if (to) dust.sparks(falling.model.position, 30)
    falling = null
    show(false)
  }

  return {
    root,
    get kind() { return falling?.kind },
    get at() { return falling?.model.position },
    put(kind: DropKind, at: THREE.Vector3) {
      drop()
      const model = models.make(kind)
      model.position.copy(at)
      root.add(model)
      for (const mark of [target, spot, ray]) mark.position.set(at.x, at.y + LIFT, at.z)
      falling = { kind, model, seen: performance.now(), hasLanded: false }
      show(true)
    },
    /** With no `to`, it only gets small. */
    drop,
    clear() {
      for (const { model } of leaving) model.removeFromParent()
      falling?.model.removeFromParent()
      falling = null
      leaving = []
      show(false)
    },
    update(t: number) {
      const now = performance.now()
      leaving = leaving.filter(({ model, since, from, to }) => {
        const k = (now - since) / 1000 / (to ? TAKE_SECONDS : VANISH_SECONDS), end = to?.()
        if (k >= 1) { model.removeFromParent(); return false }
        if (end) {
          model.position.lerpVectors(from, end, k * k)
          model.position.y += 0.7 * Math.sin(k * Math.PI)
        }
        model.scale.setScalar(to ? 1 - 0.4 * k : 1 - k)
        model.rotation.y += 0.3
        return true
      })
      if (!falling) return
      const { model, seen } = falling, seconds = (now - seen) / 1000, fall = clamp(seconds / FALL_SECONDS, 0, 1)
      const ground = target.position.y - LIFT, since = seconds - FALL_SECONDS
      // It squeezes when it lands and swings back.
      const squeeze = since < 0 ? -0.14 * fall : 0.42 * Math.exp(-since * 6) * Math.cos(since * 17)
      model.position.y = ground + fallAt(seconds, t)
      model.scale.set(1 + squeeze * 0.5, 1 - squeeze, 1 + squeeze * 0.5)
      model.rotation.set((1 - fall) * 3.2, t * 1.6 + (1 - fall) * 5, (1 - fall) * 1.4)
      const beat = since > 0 ? (since * 0.8) % 1 : 0
      target.scale.setScalar(since < 0 ? 2.4 - 1.4 * fall : 1 + 0.55 * beat)
      target.material.opacity = since < 0 ? 0.35 + 0.55 * fall : 0.9 * (1 - beat)
      spot.material.opacity = 0.24 * fall
      ray.material.opacity = 0.13 * smoothstep(since, 0, 0.5) * (0.85 + 0.15 * Math.sin(t * 3))
      if (since < 0 || falling.hasLanded) return
      falling.hasLanded = true
      dust.ring({ x: model.position.x, y: ground, z: model.position.z }, 18, 2.6)
    },
  }
}

/** The height of a thing that falls, bounces once and then floats. */
function fallAt(seconds: number, t: number) {
  if (seconds < FALL_SECONDS) return FLOATS_AT + FALL_FROM * (1 - (seconds / FALL_SECONDS) ** 2)
  const bounce = Math.max(0, 1 - (seconds - FALL_SECONDS) / 0.5)
  return FLOATS_AT + 0.7 * Math.sin(bounce * Math.PI) + 0.08 * Math.sin(t * 2.6)
}
