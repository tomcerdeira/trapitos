import * as THREE from 'three'
import { Cloth } from '../people/cloth'
import { mateModel } from '../people/props'
import { cono } from '../puesto/muebles'
import type { Puesto } from '../puesto/puesto'
import type { DropKind } from './socket'

const FALL_FROM = 9
const FALL_SECONDS = 1
const FLOATS_AT = 0.9
const WET_CLOTH = 2
const CONES = 4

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
      return mate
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
        const one = cone(1.25)
        one.position.set(((i + 0.5) / CONES - 0.5) * width, 0, end * length / 2)
        root.add(one)
      }
      return root
    },
  }
}

/** The height of a thing that falls, bounces once and then floats. */
export function fallAt(seconds: number, t: number) {
  if (seconds < FALL_SECONDS) return FLOATS_AT + FALL_FROM * (1 - (seconds / FALL_SECONDS) ** 2)
  const bounce = Math.max(0, 1 - (seconds - FALL_SECONDS) / 0.5)
  return FLOATS_AT + 0.7 * Math.sin(bounce * Math.PI) + 0.08 * Math.sin(t * 2.6)
}
