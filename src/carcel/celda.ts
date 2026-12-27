import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Box } from '../cars/types'
import type { Glow, Vec2 } from '../core/types'

// The police station: a cell, its corridor and the wall for the booking photo. It stands on the river, far from
// the city, because the player always walks at street level and the city must not show through.

export const TABLE = { x: -0.1, y: 0.865, z: 0.83 }
const AT: Vec2 = { x: 12_000, z: -6000 }
const HIGH = 2.95
const FLOOR = 0.012
const CELL = { x0: -2.6, x1: 2.6, z0: -2.4, z1: 2.2 }
const HALL = { x0: -7, x1: 7, z1: 5.2 }
const GATE = { x0: 0.7, x1: 1.85 }
const BAR = { gap: 0.13, r: 0.017 }
const PHOTO = { x0: -14.4, x1: -9.6, z0: -1.4, z1: 3.6 }

export const at = (x: number, z: number): Vec2 => ({ x: AT.x + x, z: AT.z + z })
export const point = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(AT.x + x, y, AT.z + z)
export const SPOTS = {
  photo: at(-12, -0.85), door: at(1.28, 3.3), outside: at(1.28, 4.1), inside: at(1.28, 0.9),
  bed: at(-1.55, -0.6), mate: at(1.85, -0.35), guard: at(2.75, 3.4), visit: at(0.2, 3.5),
} as const

type Paint = (g: CanvasRenderingContext2D, w: number, h: number) => void
function texture(w: number, h: number, paint: Paint): THREE.CanvasTexture {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  paint(cv.getContext('2d')!, w, h)
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
function dirt(g: CanvasRenderingContext2D, w: number, h: number, n: number) {
  for (let i = 0; i < n; i++) {
    const [x, y, r] = [Math.random() * w, Math.random() * h, 8 + Math.random() * 60]
    const spot = g.createRadialGradient(x, y, 0, x, y, r)
    spot.addColorStop(0, `rgba(38, 30, 20, ${0.05 + Math.random() * 0.1})`)
    spot.addColorStop(1, 'rgba(38, 30, 20, 0)')
    g.fillStyle = spot
    g.fillRect(x - r, y - r, r * 2, r * 2)
  }
}
const wall: Paint = (g, w, h) => {
  g.fillStyle = '#b9b394'
  g.fillRect(0, 0, w, h)
  g.fillStyle = '#4f6a5c'
  g.fillRect(0, h * 0.52, w, h * 0.48)
  g.fillStyle = '#2e3d36'
  g.fillRect(0, h * 0.52, w, 5)
  dirt(g, w, h, 70)
  for (let i = 0; i < 16; i++) { g.fillStyle = '#8d8a78'; g.fillRect(Math.random() * w, h * (0.55 + Math.random() * 0.4), 4 + Math.random() * 16, 3 + Math.random() * 9) }
}
const scribbles: Paint = (g, w, h) => {
  wall(g, w, h)
  g.strokeStyle = g.fillStyle = 'rgba(34, 28, 24, 0.82)'
  g.lineWidth = 3
  for (let k = 0; k < 7; k++) {
    const [x, y] = [70 + (k % 4) * 62, 120 + Math.floor(k / 4) * 62]
    g.beginPath()
    for (let i = 0; i < 4; i++) { g.moveTo(x + i * 10, y); g.lineTo(x + i * 10 + 2, y + 36) }
    if (k < 6) { g.moveTo(x - 7, y + 30); g.lineTo(x + 40, y + 5) }
    g.stroke()
  }
  const write = (text: string, x: number, y: number, size: number, turn: number, color = 'rgba(34, 28, 24, 0.82)') => { g.save(); g.translate(x, y); g.rotate(turn); g.fillStyle = color; g.font = `700 ${size}px "Comic Sans MS", cursive`; g.fillText(text, 0, 0); g.restore() }
  write('ACÁ ESTUVO TITO', 640, 130, 34, -0.05)
  write('la vereda es del pueblo', 560, 226, 30, 0.03, 'rgba(120, 28, 22, 0.8)')
  write('MAMÁ PERDÓN', 90, 330, 30, 0.06, 'rgba(210, 205, 180, 0.7)')
  write('prohibido estacionar', 640, 350, 27, -0.04, 'rgba(210, 205, 180, 0.7)')
}
const floor: Paint = (g, w, h) => {
  const n = 8
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = (i + j) % 2 ? '#6d655a' : '#48443f'; g.fillRect((i * w) / n, (j * h) / n, w / n - 1.5, h / n - 1.5) }
  dirt(g, w, h, 60)
}
const heights: Paint = (g, w, h) => {
  g.fillStyle = '#cfcab8'
  g.fillRect(0, 0, w, h)
  g.fillStyle = '#25262a'
  g.font = '800 34px "Archivo Variable", sans-serif'
  for (let cm = 100; cm <= 220; cm += 5) {
    const y = h * (1 - cm / 100 / HIGH)
    const big = cm % 10 === 0
    g.fillRect(0, y, w, big ? 4 : 1.5)
    if (big) for (const x of [26, w - 92]) g.fillText(String(cm), x, y - 7)
  }
  dirt(g, w, h, 24)
}
const sign: Paint = (g, w, h) => {
  g.fillStyle = '#17181c'
  g.fillRect(0, 0, w, h)
  g.strokeStyle = '#e9e4d2'
  g.lineWidth = 7
  g.strokeRect(12, 12, w - 24, h - 24)
  g.fillStyle = '#f1ecda'
  g.textAlign = 'center'
  for (const [text, y, size] of [['POLICÍA', 78, 44], ['TRAPITO', 176, 92], ['Nº 0024-B', 246, 46], ['OCUPAR LA VEREDA', 306, 36]] as const) { g.font = `900 ${size}px "Archivo Variable", sans-serif`; g.fillText(text, w / 2, y) }
}

const planks: Paint = (g, w, h) => {
  const n = 5
  for (let i = 0; i < n; i++) {
    const y = (i * h) / n
    g.fillStyle = ['#8a5f38', '#7b5230', '#946a41', '#80572f', '#8c6340'][i]
    g.fillRect(0, y, w, h / n)
    for (let k = 0; k < 26; k++) {
      const [at, bend] = [y + Math.random() * (h / n), (Math.random() - 0.5) * 12]
      g.strokeStyle = `rgba(48, 28, 12, ${0.08 + Math.random() * 0.2})`
      g.lineWidth = 0.6 + Math.random() * 1.6
      g.beginPath()
      g.moveTo(0, at)
      g.bezierCurveTo(w * 0.3, at + bend, w * 0.7, at - bend, w, at)
      g.stroke()
    }
    g.fillStyle = 'rgba(20, 11, 5, 0.85)'
    g.fillRect(0, y, w, 4)
  }
  dirt(g, w, h, 30)
}

/** Rain does not get in here. */
function dry(p: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial(p)
  m.defines = { ...m.defines, LOOK_SECO: '' }
  return m
}
const solid = (color: string, roughness = 0.85, metalness = 0) => dry({ color, roughness, metalness })
const painted = (map: THREE.Texture, roughness = 0.9) => dry({ map, roughness })
const shining = (color: string, power: number) => dry({ color: '#000', emissive: color, emissiveIntensity: power })

function block(w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry { return new THREE.BoxGeometry(w, h, d).translate(x, y, z) }
/** A wall slab whose picture repeats every `every` meters. */
function slab(w: number, h: number, d: number, x: number, y: number, z: number, every: number): THREE.BufferGeometry {
  const g = block(w, h, d, x, y, z)
  const uv = g.attributes.uv
  const long = Math.max(w, d) / every
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * long)
  return g
}
function bars(x0: number, x1: number, z: number, y1 = HIGH): THREE.BufferGeometry[] {
  const n = Math.max(1, Math.round((x1 - x0) / BAR.gap))
  const rods = Array.from({ length: n + 1 }, (_, i) => new THREE.CylinderGeometry(BAR.r, BAR.r, y1, 7).translate(x0 + ((x1 - x0) * i) / n, y1 / 2, z))
  return [...rods, ...[0.1, 1.05, y1 - 0.12].map((y) => block(x1 - x0, 0.055, 0.03, (x0 + x1) / 2, y, z))]
}

export class Celda {
  readonly root = new THREE.Group()
  readonly sign: THREE.Mesh
  readonly table: THREE.Mesh
  /** 0 closed, 1 open. */
  gate = 1
  private door = new THREE.Group()
  private lamp: THREE.MeshStandardMaterial
  private t = 0
  private flicker = 1

  constructor() {
    const add = (parts: THREE.BufferGeometry[], material: THREE.Material, to: THREE.Object3D = this.root) => {
      const m = new THREE.Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), material)
      m.castShadow = m.receiveShadow = true
      to.add(m)
      return m
    }
    const mid = (a: number, b: number) => (a + b) / 2
    const paint = texture(1024, 512, wall)
    paint.wrapS = THREE.RepeatWrapping
    const tiles = texture(512, 512, floor)
    tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping
    const iron = solid('#3b4046', 0.42, 0.7)
    const y = HIGH / 2
    const deep = CELL.z1 - CELL.z0
    const back = CELL.z0 - 0.1

    add([
      slab(0.2, HIGH, deep, CELL.x0 - 0.1, y, mid(CELL.z0, CELL.z1), 4), slab(0.2, HIGH, deep, CELL.x1 + 0.1, y, mid(CELL.z0, CELL.z1), 4),
      slab(0.2, HIGH, 8, HALL.x0 - 0.1, y, 1.4, 4), slab(0.2, HIGH, 8, HALL.x1 + 0.1, y, 1.4, 4),
      slab(HALL.x1 - HALL.x0, HIGH, 0.2, 0, y, HALL.z1 + 1.9, 4), slab(4.3, HIGH, 0.2, -4.85, y, back, 4), slab(4.3, HIGH, 0.2, 4.85, y, back, 4),
      slab(0.2, HIGH, PHOTO.z1 - PHOTO.z0, PHOTO.x0, y, mid(PHOTO.z0, PHOTO.z1), 4), slab(0.2, HIGH, PHOTO.z1 - PHOTO.z0, PHOTO.x1, y, mid(PHOTO.z0, PHOTO.z1), 4), slab(PHOTO.x1 - PHOTO.x0, HIGH, 0.2, mid(PHOTO.x0, PHOTO.x1), y, PHOTO.z1, 4),
    ], painted(paint))
    add([block(CELL.x1 - CELL.x0 + 0.2, HIGH, 0.2, 0, y, back)], painted(texture(1024, 580, scribbles)))
    add([block(PHOTO.x1 - PHOTO.x0, HIGH, 0.2, mid(PHOTO.x0, PHOTO.x1), y, PHOTO.z0 - 0.1)], painted(texture(1024, 630, heights)))
    const ground = new THREE.PlaneGeometry(24, 12, 1, 1).rotateX(-Math.PI / 2).translate(-3.6, FLOOR, 1.6)
    const uv = ground.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 7.5, uv.getY(i) * 3.75)
    add([ground], painted(tiles, 0.5))
    add([block(24, 0.2, 12, -3.6, HIGH + 0.1, 1.6)], solid('#8d8a7c'))

    add([...bars(CELL.x0, GATE.x0, CELL.z1), ...bars(GATE.x1, CELL.x1, CELL.z1), ...bars(HALL.x0, CELL.x0, CELL.z1), ...bars(CELL.x1, HALL.x1, CELL.z1), ...bars(HALL.x0, HALL.x1, HALL.z1),
      ...[GATE.x0, GATE.x1, CELL.x0, CELL.x1].map((x) => block(0.07, HIGH, 0.07, x, y, CELL.z1))], iron)
    add([...bars(GATE.x0, GATE.x1, CELL.z1 + 0.07, 2.3), block(0.12, 0.2, 0.09, GATE.x0 + 0.08, 1.08, CELL.z1 + 0.07)], iron, this.door)
    this.root.add(this.door)

    // Two bunks, a toilet, a sink and a bench.
    const [bx, bz] = [CELL.x0 + 0.48, CELL.z0 + 1.05]
    add([...[0.42, 1.55].map((h) => block(0.9, 0.05, 2, bx, h, bz)), ...[-0.42, 0.42].flatMap((dx) => [-0.98, 0.98].map((dz) => block(0.05, 1.95, 0.05, bx + dx, 0.975, bz + dz)))], iron)
    add([0.42, 1.55].map((h) => block(0.82, 0.13, 1.9, bx, h + 0.09, bz)), solid('#7c8a96', 1))
    add([0.42, 1.55].map((h) => block(0.6, 0.1, 0.34, bx, h + 0.2, bz - 0.72)), solid('#c9c3b2', 1))
    add([block(0.36, 0.4, 0.44, 0.55, 0.2, CELL.z0 + 0.3), block(0.38, 0.42, 0.16, 0.55, 0.6, CELL.z0 + 0.12), block(0.46, 0.14, 0.36, -0.35, 0.82, CELL.z0 + 0.2)], solid('#c8ccc8', 0.25))
    add([block(0.42, 0.06, 1.8, CELL.x1 - 0.26, 0.45, -0.7), block(0.36, 0.42, 0.08, CELL.x1 - 0.26, 0.21, -1.4), block(0.36, 0.42, 0.08, CELL.x1 - 0.26, 0.21, 0)], solid('#6a4a30', 0.8))

    // The window with the moon behind it.
    add([block(0.9, 0.55, 0.04, -0.2, 2.3, CELL.z0 + 0.005)], shining('#6f8fd0', 1.1))
    add([-0.52, -0.31, -0.1, 0.11].map((x) => block(0.03, 0.6, 0.05, x, 2.3, CELL.z0 + 0.04)), iron)
    this.lamp = shining('#ffd9a0', 7)
    add([block(1.3, 0.05, 0.16, 1.1, HIGH - 0.04, 3.7), block(1.3, 0.05, 0.16, -4.4, HIGH - 0.04, 3.7), block(1.3, 0.05, 0.16, -12, HIGH - 0.04, 1.2)], this.lamp)

    this.table = add([block(1.7, 0.05, 1.4, 0, 0.84, 0.15), ...[-0.6, 0.6].flatMap((dx) => [0.16, 0.42, 0.68].flatMap((h) => [-0.42, 0.42].map((dz) => block(0.42, 0.15, 0.03, dx, h, dz)))), ...[-0.79, -0.41, 0.41, 0.79].flatMap((dx) => [-0.39, 0.39].map((dz) => block(0.04, 0.82, 0.04, dx, 0.41, dz)))], painted(texture(1024, 512, planks), 0.75))
    this.table.position.set(SPOTS.mate.x - AT.x + TABLE.x, 0, SPOTS.mate.z - AT.z + TABLE.z)
    this.table.visible = false
    this.sign = add([block(0.5, 0.33, 0.012, 0, 0, 0)], solid('#17181c'))
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.49, 0.32).translate(0, 0, 0.008), painted(texture(512, 334, sign), 0.6))
    this.sign.add(face)
    this.sign.visible = false
    this.root.position.set(AT.x, 0, AT.z)
    this.root.updateMatrixWorld(true)
  }

  update(dt: number) {
    this.t += dt
    this.door.position.x = -this.gate * (GATE.x1 - GATE.x0 - 0.06)
    const blink = Math.sin(this.t * 2.1) > 0.93 && Math.sin(this.t * 47) > 0
    this.flicker = blink ? 0.45 : 1
    this.lamp.emissiveIntensity = 7 * this.flicker
  }
  glows(): Glow[] {
    const warm = (x: number, z: number, radius: number, power: number): Glow => ({ ...at(x, z), radius, color: '#ffc889', power: power * this.flicker })
    return [warm(1.1, 3.6, 7, 0.75), warm(-4.4, 3.6, 6, 0.4), warm(-12, 0.7, 5, 2.4), { ...at(-0.2, -1.4), radius: 4, color: '#9fb4e8', power: 0.7 }]
  }
  boxes(x: number, z: number, r: number): Box[] {
    if (Math.abs(x - AT.x) > 40 || Math.abs(z - AT.z) > 40) return []
    const all: [number, number, number, number][] = [
      [CELL.x0 - 0.1, -0.1, 0.1, 2.3], [CELL.x1 + 0.1, -0.1, 0.1, 2.3], [0, CELL.z0 - 0.1, 8, 0.1], [0, HALL.z1, 8, 0.06],
      [(CELL.x0 + GATE.x0) / 2, CELL.z1, (GATE.x0 - CELL.x0) / 2, 0.06], [(GATE.x1 + CELL.x1) / 2, CELL.z1, (CELL.x1 - GATE.x1) / 2, 0.06],
      ...(this.gate < 0.5 ? [[(GATE.x0 + GATE.x1) / 2, CELL.z1, (GATE.x1 - GATE.x0) / 2, 0.08] as [number, number, number, number]] : []),
      [CELL.x0 + 0.48, CELL.z0 + 1.05, 0.46, 1], [0.55, CELL.z0 + 0.26, 0.2, 0.26], [-0.35, CELL.z0 + 0.2, 0.23, 0.18], [CELL.x1 - 0.26, -0.7, 0.21, 0.9],
    ]
    return all.map(([bx, bz, halfWidth, halfLen]) => ({ x: AT.x + bx, z: AT.z + bz, heading: 0, halfLen, halfWidth }))
      .filter((b) => Math.abs(b.x - x) < b.halfWidth + r && Math.abs(b.z - z) < b.halfLen + r)
  }
}
