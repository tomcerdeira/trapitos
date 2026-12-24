import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { type Cell, Soup } from '../cars/soup'
import { shareUniforms } from '../core/uniforms'

export type P2 = readonly [number, number]
export type P3 = readonly [number, number, number]
type Geo = THREE.BufferGeometry
export type Pen = CanvasRenderingContext2D

export interface Look { color: string; rough?: number; metal?: number; tint?: number; both?: boolean; print?: () => THREE.Texture; glow?: boolean }

export const STEEL: Look = { color: '#b4b8bb', rough: 0.3, metal: 0.92 }
export const CHROME: Look = { color: '#d5d8da', rough: 0.16, metal: 1 }
export const RUBBER: Look = { color: '#1b1c1e', rough: 0.82 }
export const BLACK: Look = { color: '#232427', rough: 0.5 }

export const once = <T>(make: () => T) => { let made: T | undefined; return () => made ??= make() }

export function print(w: number, h: number, draw: (g: Pen) => void): () => THREE.Texture {
  return once(() => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    draw(c.getContext('2d')!)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 4
    return t
  })
}

export const box = (w: number, h: number, d: number, r = 0.004, steps = 1): Geo => new RoundedBoxGeometry(w, h, d, steps, r)
export const slat = (w: number, h: number, d: number): Geo => new THREE.BoxGeometry(w, h, d)
export const rod = (r: number, h: number, sides = 16, top = r): Geo => new THREE.CylinderGeometry(top, r, h, sides)
export const ball = (r: number, sides = 14): Geo => new THREE.SphereGeometry(r, sides, Math.ceil(sides * 0.6))
export const lathe = (pts: readonly P2[], sides = 28): Geo => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(Math.max(x, 0.0001), y)), sides)
export const curve = (pts: readonly P3[], closed = false) => new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed)
export const tube = (pts: readonly P3[], r: number, steps = 20, sides = 6, closed = false): Geo => new THREE.TubeGeometry(curve(pts, closed), steps, r, sides, closed)
export const ring = (r: number, thick: number, sides = 24, arc = Math.PI * 2): Geo => new THREE.TorusGeometry(r, thick, 6, sides, arc)
export const plate = (shape: THREE.Shape, depth: number, bevel = 0.003, curveSegments = 10, bevelSegments = 2): Geo =>
  toCreasedNormals(new THREE.ExtrudeGeometry(shape, { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments, curveSegments }).translate(0, 0, -depth / 2), 0.7)

export function outline(pts: readonly P2[]): THREE.Shape { return new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))) }

/** A grid bent by `at`. With `closed` the two edges in u share vertices, so no seam shows. */
export function sheet(nu: number, nv: number, at: (u: number, v: number) => P3, closed = false): Geo {
  const cols = closed ? nu : nu + 1
  const pos: number[] = [], uv: number[] = [], index: number[] = []
  for (let j = 0; j <= nv; j++) for (let i = 0; i < cols; i++) { pos.push(...at(i / nu, j / nv)); uv.push(i / nu, j / nv) }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const [a, b] = [j * cols + i, j * cols + (i + 1) % cols]
    index.push(a, b, b + cols, a, b + cols, a + cols)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

/** Point of a rounded rectangle: k = 2 is an ellipse, more is squarer. */
export function squircle(u: number, rx: number, rz: number, k = 4): P2 {
  const a = u * Math.PI * 2
  const [c, s] = [Math.cos(a), Math.sin(a)]
  const r = (Math.abs(c) ** k + Math.abs(s) ** k) ** (-1 / k)
  return [-c * r * rx, s * r * rz]
}

export function bend(g: Geo, at: (x: number, y: number, z: number) => P3): Geo {
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...at(p.getX(i), p.getY(i), p.getZ(i)))
  g.computeVertexNormals()
  return g
}

export const noise = (x: number, y: number, z: number) => { const n = Math.sin(x * 91.7 + y * 153.1 + z * 71.3) * 43758.5; return n - Math.floor(n) - 0.5 }

const FULL: Cell = [0, 0, 1, 1]
const o = new THREE.Object3D()

interface Piece { look: Look; geometry: Geo }

export class Model {
  private parts = new Map<Look, Soup>()
  private whole: { plain: Geo; prints: Piece[] } | null = null
  private apart: Piece[] | null = null

  add(look: Look, g: Geo, at: P3 = [0, 0, 0], turn: P3 = [0, 0, 0], size: number | P3 = 1): this {
    o.position.set(...at)
    o.rotation.set(...turn)
    if (typeof size === 'number') o.scale.setScalar(size)
    else o.scale.set(...size)
    o.updateMatrix()
    return this.set(look, g, o.matrix)
  }
  set(look: Look, g: Geo, m: THREE.Matrix4): this {
    const soup = this.parts.get(look) ?? new Soup()
    this.parts.set(look, soup)
    soup.add(g, { color: look.color, rough: look.rough ?? 0.6, metal: look.metal ?? 0, paint: look.tint ?? 0 }, m, look.print && FULL)
    return this
  }

  soup(only: (k: Look) => boolean = () => true): Soup {
    const all = new Soup()
    for (const [look, s] of this.parts) if (only(look)) all.append(s)
    return all
  }

  /** One mesh for every plain part and one for each print. */
  group<T extends THREE.Group>(into: T): T {
    this.whole ??= { plain: coloured(this.soup((k) => !k.print)), prints: this.split((k) => !!k.print) }
    show(into, this.whole.plain, painted())
    for (const { look, geometry } of this.whole.prints) show(into, geometry, paint(look))
    return into
  }
  /** One mesh for each material, for objects that others read back by `material.color`. */
  pieces<T extends THREE.Group>(into: T): T {
    this.apart ??= this.split(() => true)
    for (const { look, geometry } of this.apart) show(into, geometry, paint(look))
    return into
  }
  private split(only: (k: Look) => boolean): Piece[] {
    return [...this.parts].filter(([look]) => only(look)).map(([look, soup]) => {
      const geometry = soup.build()
      geometry.deleteAttribute('aCol')
      geometry.deleteAttribute('aMat')
      return { look, geometry }
    })
  }
}

function show(into: THREE.Group, geometry: Geo, material: THREE.Material) {
  const mesh = new THREE.Mesh(geometry, material)
  mesh.castShadow = true
  into.add(mesh)
}
export function coloured(soup: Soup): Geo {
  const g = soup.build()
  return g.setAttribute('color', g.getAttribute('aCol'))
}

/** Vertex colour, roughness and metalness from the Soup. The instance colour only dyes the parts marked with `tint`. */
export function painted(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide })
  m.onBeforeCompile = (shader) => {
    shareUniforms(shader)
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aMat;\nvarying vec2 vFinish;')
      .replace('#include <color_vertex>', `#include <color_vertex>
vFinish = aMat.yz;
#ifdef USE_INSTANCING_COLOR
vColor.rgb = color * mix(vec3(1.0), instanceColor.rgb, aMat.x);
#endif`)
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFinish;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFinish.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;')
  }
  m.customProgramCacheKey = () => 'cosas'
  return m
}

function paint(k: Look): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: k.color, roughness: k.rough ?? 0.6, metalness: k.metal ?? 0, side: k.both ? THREE.DoubleSide : THREE.FrontSide })
  if (k.glow) Object.assign(m, { emissive: new THREE.Color('#fff'), emissiveIntensity: 0.8, emissiveMap: k.print!() })
  else if (k.print) m.map = k.print()
  return m
}

/** J handle and thin shaft along y, with the fist at the origin. */
export function crook(model: Model, look: Look, r: number, drop: number, hook: number) {
  model.add(look, tube([[0, 0.05, 0], [0, 0, 0], [0, -drop * 0.6, 0], [0, -drop, 0], [0, -drop - hook * 0.75, hook * 0.35], [0, -drop - hook, hook], [0, -drop - hook * 0.75, hook * 1.65], [0, -drop - hook * 0.15, hook * 1.95]], r, 18, 8))
  model.add(look, ball(r, 8), [0, -drop - hook * 0.15, hook * 1.95])
}
