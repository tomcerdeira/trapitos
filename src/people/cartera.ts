import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { seeded } from '../rules'
import type { Playing } from './batch'
import { mesh, sheet, tinted } from './malla'
import { makeRamo } from './props'
import { hair } from './style'

const { lerp } = THREE.MathUtils
/** From the front ring of the bag, over the right shoulder, to the back ring. */
const STRAP: readonly [number, number, number][] = [[0.204, -0.218, 0.108], [0.178, -0.165, 0.122], [0.06, 0.01, 0.138], [-0.045, 0.175, 0.117], [-0.1, 0.272, -0.01], [-0.07, 0.195, -0.097], [0.03, 0.03, -0.133], [0.165, -0.15, -0.108], [0.204, -0.218, -0.088]]

const SIZE = { wide: 0.115, tall: 0.082, deep: 0.036 }
const superellipse = (a: number, power: number) => { const [c, s] = [Math.cos(a), Math.sin(a)]; return [Math.sign(c) * Math.abs(c) ** power, Math.sign(s) * Math.abs(s) ** power] as const }

/** Columns of the leather texture: plain leather, stitched strap and the flap with its seam. */
function leatherPaint() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const g = c.getContext('2d')!
  const r = seeded(17)
  g.fillStyle = '#5a3322'
  g.fillRect(0, 0, 512, 256)
  for (let i = 0; i < 5200; i++) { g.fillStyle = r() < 0.5 ? 'rgba(20,8,4,.13)' : 'rgba(190,130,95,.08)'; g.beginPath(); g.ellipse(r() * 512, r() * 256, 1 + r() * 3, 1 + r() * 2, r() * 3, 0, 7); g.fill() }
  g.strokeStyle = '#c9a57c'
  g.lineWidth = 2
  g.setLineDash([8, 5])
  for (const x of [148, 236]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke() }
  g.beginPath(); g.moveTo(270, -4); g.lineTo(270, 130); g.quadraticCurveTo(272, 240, 384, 242); g.quadraticCurveTo(496, 240, 498, 130); g.lineTo(498, -4); g.stroke()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 4
  return t
}

function strapBand(): THREE.BufferGeometry {
  const path = new THREE.CatmullRomCurve3(STRAP.map((p) => new THREE.Vector3(...p)))
  const long = 72
  const spot = path.getSpacedPoints(long)
  return sheet(long, 6, (i, j) => {
    const p = spot[i]
    const along = spot[Math.min(long, i + 1)].clone().sub(spot[Math.max(0, i - 1)]).normalize()
    const out = new THREE.Vector3(p.x * 0.6, 0, p.z).normalize()
    out.addScaledVector(along, -out.dot(along)).normalize()
    const [w, h] = superellipse(j / 6 * Math.PI * 2 + 0.3, 0.5)
    return { at: p.clone().addScaledVector(out.clone().cross(along), w * 0.0105).addScaledVector(out, h * 0.002), uv: [0.375 + w * 0.115, i / 6] }
  })
}

function purse(): THREE.BufferGeometry[] {
  const body = sheet(32, 9, (i, j) => {
    const [z, y] = superellipse(i / 32 * Math.PI * 2, 0.5)
    const k = j / 9 * 2 - 1
    const round = (1 - Math.abs(k) ** 5) ** 0.4
    const wide = lerp(0.9, 1, (1 - y) / 2)
    return { at: new THREE.Vector3(k * SIZE.deep * (1 + 0.1 * (1 - y)), y * SIZE.tall * lerp(0.9, 1, round), z * SIZE.wide * wide * lerp(0.92, 1, round)).multiplyScalar(j === 0 || j === 9 ? 0.86 : 1).setX(k * SIZE.deep * (1 + 0.1 * (1 - y))), uv: [0.02 + 0.2 * (j / 9), i / 10] }
  }, true)
  const cap = (side: number) => sheet(12, 6, (i, j) => {
    const [z, y] = [i / 6 - 1, j / 3 - 1]
    const [w, h] = [z * Math.sqrt(1 - y * y * 0.32), y * Math.sqrt(1 - z * z * 0.32)]
    return { at: new THREE.Vector3(side * SIZE.deep * (1.03 + 0.1 * (1 - z * z) * (1 - y * y) + 0.06 * (1 - y)), h * SIZE.tall * 0.88, w * SIZE.wide * 0.88), uv: [0.02 + 0.2 * (i / 12), j / 6] }
  })
  const flap = (lift: number) => sheet(16, 12, (i, j) => {
    const s = i / 8 - 1, k = j / 12
    const down = lerp(1, 0.68, Math.abs(s) ** 3)
    const over = Math.min(1, k / 0.3), fall = Math.max(0, (k - 0.3) / 0.7) * down
    const angle = over * Math.PI / 2
    return { at: new THREE.Vector3(fall ? SIZE.deep * (1.13 + 0.12 * Math.sin(fall * 2.4)) + lift : lerp(-SIZE.deep * 0.9, SIZE.deep * 1.13, over ** 1.2) + lift * Math.sin(angle), SIZE.tall * (1.03 - 0.12 * over ** 3) + lift * Math.cos(angle) - fall * SIZE.tall * 1.12, s * SIZE.wide * 0.93), uv: [0.52 + 0.46 * i / 16, 1 - k] }
  })
  return [body, cap(1), cap(-1), flap(0.0025), flap(0.0055)]
}

function brass(): THREE.BufferGeometry[] {
  const x = SIZE.deep * 1.25 + 0.007
  return [
    new RoundedBoxGeometry(0.004, 0.02, 0.03, 2, 0.0018).translate(x, -0.012, 0),
    new RoundedBoxGeometry(0.008, 0.006, 0.02, 2, 0.0025).translate(x + 0.004, -0.012, 0),
    ...[1, -1].map((s) => new THREE.TorusGeometry(0.012, 0.0018, 7, 20).rotateY(Math.PI / 2 + s * 0.2).translate(0, SIZE.tall + 0.008, s * SIZE.wide * 0.86)),
  ]
}

function makeCartera(): THREE.Group {
  const leather = new THREE.MeshStandardMaterial({ map: leatherPaint(), roughness: 0.5, side: THREE.DoubleSide })
  const gold = new THREE.MeshStandardMaterial({ color: '#bf9a52', roughness: 0.3, metalness: 0.9 })
  const bag = new THREE.Group().add(mesh(purse(), leather), mesh(brass().map((g) => tinted(g, '#ffffff')), gold))
  bag.position.set(0.215, -0.31, 0.01)
  bag.rotation.z = 0.12
  return new THREE.Group().add(mesh([strapBand()], leather), bag)
}

export class Cartera {
  readonly root = new THREE.Group()
  private bag = makeCartera()
  private ramo = makeRamo()
  private hair = hair()

  constructor() {
    this.root.visible = false
    this.root.add(this.bag, this.ramo, this.hair)
    this.ramo.visible = true
    this.ramo.scale.setScalar(1)
    for (const o of this.root.children) o.matrixAutoUpdate = false
  }
  wear(person: THREE.Matrix4, origin: THREE.Vector3, p: Playing, flowers: boolean): void {
    this.root.visible = true
    this.root.position.copy(origin)
    this.bag.matrix.multiplyMatrices(person, attachment(p, 'chest'))
    this.hair.matrix.multiplyMatrices(person, attachment(p, 'head'))
    this.ramo.visible = flowers && p.mix < 0.5
    if (this.ramo.visible) this.ramo.matrix.multiplyMatrices(person, attachment(p, 'hands'))
  }
}

const a = new THREE.Matrix4()
const b = new THREE.Matrix4()
export function attachment(p: Playing, part: 'head' | 'chest' | 'hands'): THREE.Matrix4 {
  const now = frame(a, p.track[part]!, p.at, p.track.once)
  return p.prev && p.prev[part]?.length ? blend(now, frame(b, p.prev[part], p.prevAt, p.prev.once), p.mix) : now
}
function frame(out: THREE.Matrix4, list: THREE.Matrix4[], at: number, once: boolean) {
  const k = once ? at * (list.length - 1) : (((at % 1) + 1) % 1) * list.length
  const i = Math.floor(k) % list.length
  return blend(out.copy(list[i]), list[(i + 1) % list.length], k - Math.floor(k))
}
function blend(a: THREE.Matrix4, b: THREE.Matrix4, k: number) {
  for (let i = 0; i < 16; i++) a.elements[i] += (b.elements[i] - a.elements[i]) * k
  return a
}
