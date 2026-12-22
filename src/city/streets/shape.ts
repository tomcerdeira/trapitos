import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { type Sheet, sheetUv } from './signAtlas'

/** Finish of a part. `glow` chooses what turns it on (see GLOW). */
export interface Finish { color: string; rough?: number; metal?: number; glow?: number; phase?: number; art?: Sheet }
export const GLOW = { none: 0, warm: 1, white: 2, red: 3, amber: 4, green: 5, backlit: 6, text: 7, cable: 9 } as const

const color = new THREE.Color()
export function finish(g: THREE.BufferGeometry, f: Finish): THREE.BufferGeometry {
  const n = g.getAttribute('position').count
  const uv = g.getAttribute('uv')
  const [col, mat, tex] = [new Float32Array(n * 3), new Float32Array(n * 4), new Float32Array(n * 2)]
  color.set(f.color)
  for (let i = 0; i < n; i++) {
    col.set([color.r, color.g, color.b], i * 3)
    mat.set([f.rough ?? 0.55, f.metal ?? 0, f.glow ?? 0, f.phase ?? 0], i * 4)
    tex.set(f.art && uv ? sheetUv(f.art, uv.getX(i), uv.getY(i)) : sheetUv('blanco', 0.5, 0.5), i * 2)
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', g.getAttribute('position'))
  out.setAttribute('normal', g.getAttribute('normal'))
  out.setAttribute('uv', new THREE.BufferAttribute(tex, 2))
  out.setAttribute('color', new THREE.BufferAttribute(col, 3))
  out.setAttribute('aMat', new THREE.BufferAttribute(mat, 4))
  out.setIndex(g.getIndex() ?? [...Array(n).keys()])
  return out
}

type At = readonly [number, number, number]
type Turn = readonly [number, number, number]
const put = (g: THREE.BufferGeometry, at: At, turn: Turn = [0, 0, 0]) => g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(...at))

/** Box resting with its center at `at`. */
export const box = (size: At, at: At, f: Finish, turn?: Turn) => finish(put(new THREE.BoxGeometry(...size), at, turn), f)
/** Conical cylinder: `r0` bottom, `r1` top, resting on `at`. */
export const post = (r0: number, r1: number, h: number, at: At, f: Finish, sides = 8, turn?: Turn) => finish(put(new THREE.CylinderGeometry(r1, r0, h, sides, 1).translate(0, h / 2, 0), at, turn), f)
export const ball = (r: number, at: At, f: Finish, sides = 8) => finish(put(new THREE.SphereGeometry(r, sides, Math.ceil(sides * 0.7)), at), f)
export const lathe = (profile: readonly (readonly [number, number])[], at: At, f: Finish, sides = 12) => finish(put(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides), at), f)
/** Sheet with a drawing, visible from the front (+z before rotating). */
export const plate = (w: number, h: number, at: At, f: Finish, turn?: Turn) => finish(put(new THREE.PlaneGeometry(w, h), at, turn), f)
export const pipe = (points: readonly At[], r: number, f: Finish, sides = 6, steps = 8) =>
  finish(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), steps, r, sides), f)

export function join(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(parts)
  parts.forEach((p) => p.dispose())
  return g
}
