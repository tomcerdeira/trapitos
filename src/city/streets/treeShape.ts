import * as THREE from 'three'
import { type Rng, seeded } from '../../rules'
import { type Art, artUv } from './treeAtlas'
import type { Species } from './zone'

interface Habit {
  bark: Art
  leaves: [Art, Art]
  fork: number
  radius: number
  crown: [number, number, number]
  arms: number
  open: number
  cards: number
  size: number
  belly: number
  litter: Art
  /** Multiplies the leaf color of the atlas. */
  green?: readonly [number, number, number]
}
const HABITS: Record<Species, Habit> = {
  platano: { bark: 'cortezaPlatano', leaves: ['platanoA', 'platanoB'], fork: 4.1, radius: 0.27, crown: [4.5, 4.3, 9.6], arms: 5, open: 0.5, cards: 1150, size: 1.12, belly: 0, litter: 'secas' },
  jacaranda: { bark: 'cortezaOscura', leaves: ['jacaA', 'jacaB'], fork: 2.7, radius: 0.2, crown: [4.7, 2.9, 7.1], arms: 4, open: 0.8, cards: 860, size: 1.05, belly: 0, litter: 'petalosVioleta' },
  tipa: { bark: 'cortezaOscura', leaves: ['tipaA', 'tipaB'], fork: 3.7, radius: 0.32, crown: [6.4, 3.3, 9.8], arms: 5, open: 0.86, cards: 1300, size: 1.3, belly: 0, litter: 'secas' },
  borracho: { bark: 'cortezaVerde', leaves: ['borrachoA', 'borrachoB'], fork: 3.4, radius: 0.27, crown: [3.7, 3.1, 7.6], arms: 6, open: 0.95, cards: 640, size: 1.1, belly: 0.34, litter: 'petalosRosa' },
  fresno: { bark: 'cortezaOscura', leaves: ['tipaA', 'tipaB'], fork: 2.9, radius: 0.2, crown: [3.7, 3.7, 7.2], arms: 5, open: 0.58, cards: 900, size: 1.1, belly: 0, litter: 'secas', green: [0.88, 1.03, 0.92] },
  ficus: { bark: 'cortezaPlatano', leaves: ['tipaA', 'tipaA'], fork: 2.3, radius: 0.15, crown: [2.7, 2.3, 4.6], arms: 5, open: 0.7, cards: 800, size: 0.9, belly: 0, litter: 'secas', green: [0.52, 0.72, 0.78] },
}
const WALL = 1.5

interface Tip { p: THREE.Vector3; r: number }
interface Limb { path: THREE.Vector3[]; radii: number[]; level: number }
interface Skeleton { limbs: Limb[]; tips: Tip[] }

const UP = new THREE.Vector3(0, 1, 0)
function limb(rng: Rng, from: THREE.Vector3, dir: THREE.Vector3, len: number, r0: number, r1: number, level: number, lift: number): Limb {
  const n = level === 0 ? 7 : level === 1 ? 6 : 4
  const path = [from.clone()]
  const radii = [r0]
  const d = dir.clone().normalize()
  for (let i = 1; i <= n; i++) {
    d.x += (rng() - 0.5) * 0.3
    d.z += (rng() - 0.5) * 0.3
    d.y += lift * 0.12
    d.normalize()
    path.push(path[i - 1].clone().addScaledVector(d, len / n))
    radii.push(r0 + (r1 - r0) * (i / n))
  }
  return { path, radii, level }
}
const around = (d: THREE.Vector3, tilt: number, turn: number) => {
  const side = new THREE.Vector3(1, 0, 0).cross(d).normalize()
  return d.clone().applyAxisAngle(side, tilt).applyAxisAngle(d, turn)
}

function grow(h: Habit, rng: Rng): Skeleton {
  const limbs: Limb[] = []
  const tips: Tip[] = []
  const trunk = limb(rng, new THREE.Vector3(0, -0.1, 0), UP.clone().add(new THREE.Vector3((rng() - 0.5) * 0.1, 0, (rng() - 0.5) * 0.1)), h.fork, h.radius, h.radius * 0.74, 0, 0.6)
  trunk.radii = trunk.radii.map((r, i) => r * (1 + 0.42 * Math.exp(-i * 1.9)) + h.belly * Math.sin(Math.min(1, i / (trunk.radii.length - 1)) * Math.PI * 0.92) * 0.9)
  limbs.push(trunk)
  const top = trunk.path[trunk.path.length - 1]
  const reach = h.crown[2] + h.crown[1] * 0.55 - h.fork
  for (let a = 0; a < h.arms; a++) {
    const lead = a === 0
    const turn = (a / h.arms) * Math.PI * 2 + rng() * 0.7
    const start = lead ? top : trunk.path[trunk.path.length - 1 - (a % 2)]
    const dir = new THREE.Vector3(Math.cos(turn) * Math.sin(h.open), Math.cos(h.open), Math.sin(turn) * Math.sin(h.open))
    const arm = limb(rng, start, lead ? UP : dir, (lead ? 0.95 : Math.max(0.95, h.crown[0] / (Math.sin(h.open) * reach) * 0.8)) * reach * (0.8 + rng() * 0.2), h.radius * 0.5, 0.05, 1, lead ? 0.4 : 0.55)
    limbs.push(arm)
    for (let k = 2; k < arm.path.length; k++) for (let j = 0; j < 2; j++) {
      const back = arm.path[k].clone().sub(arm.path[k - 1]).normalize()
      const twig = limb(rng, arm.path[k], around(back, 0.55 + rng() * 0.55, rng() * 6.28), h.crown[0] * (0.34 + rng() * 0.24), arm.radii[k] * 0.55, 0.014, 2, 0.35)
      limbs.push(twig)
      for (const p of twig.path.slice(1)) tips.push({ p, r: 0.75 })
    }
    tips.push({ p: arm.path[arm.path.length - 1], r: 0.9 })
  }
  return { limbs, tips }
}

class Builder {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = []; hoja: number[] = []; idx: number[] = []
  add(p: THREE.Vector3, n: THREE.Vector3, uv: [number, number], shade: number, leaf: number, sway: number, green: Habit['green'] = [1, 1, 1]): number {
    this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.uv.push(...uv); this.col.push(shade * green[0], shade * green[1], shade * green[2]); this.hoja.push(leaf, sway)
    return this.pos.length / 3 - 1
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    g.setAttribute('aHoja', new THREE.Float32BufferAttribute(this.hoja, 2))
    g.setIndex(this.idx)
    return g
  }
}

function tube(b: Builder, l: Limb, sides: number, art: Art, step: number, squeeze: (p: THREE.Vector3) => THREE.Vector3) {
  const keep = l.path.map((_, i) => i).filter((i) => i % step === 0 || i === l.path.length - 1)
  const pts = keep.map((i) => squeeze(l.path[i].clone()))
  const wrap = l.level === 0 ? 1 : 0.4
  let side = new THREE.Vector3(1, 0, 0.01)
  pts.forEach((p, k) => {
    const dir = pts[Math.min(k + 1, pts.length - 1)].clone().sub(pts[Math.max(k - 1, 0)]).normalize()
    side = side.clone().addScaledVector(dir, -side.dot(dir)).normalize()
    const other = dir.clone().cross(side)
    const r = l.radii[keep[k]]
    for (let s = 0; s <= sides; s++) {
      const a = (s / sides) * Math.PI * 2
      const n = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(other, Math.sin(a))
      b.add(p.clone().addScaledVector(n, r), n, artUv(art, wrap * (0.5 - 0.5 * Math.cos(a)), k % 2), 0.92 - l.level * 0.13, 0, Math.max(0, p.y - 3) * 0.05)
    }
    if (!k) return
    const base = b.pos.length / 3 - (sides + 1) * 2
    for (let s = 0; s < sides; s++) { const [i, j] = [base + s, base + sides + 1 + s]; b.idx.push(i, i + 1, j, j, i + 1, j + 1) }
  })
}

interface Card { p: THREE.Vector3; n: THREE.Vector3; spin: number; size: number; art: Art; order: number }
function foliage(h: Habit, k: Skeleton, rng: Rng, c: THREE.Vector3): Card[] {
  return Array.from({ length: h.cards }, (_, i) => {
    const t = k.tips[Math.floor(rng() * k.tips.length)]
    const p = t.p.clone().add(new THREE.Vector3(rng() - 0.5, (rng() - 0.5) * 0.8, rng() - 0.5).multiplyScalar(t.r * 1.9))
    const out = p.clone().sub(c).normalize()
    const n = out.add(new THREE.Vector3(rng() - 0.5, (rng() - 0.4) * 0.6, rng() - 0.5).multiplyScalar(1.7)).normalize()
    return { p, n, spin: rng() * 6.28, size: h.size * (0.72 + rng() * 0.55), art: h.leaves[rng() < 0.6 ? 0 : 1], order: i }
  })
}

function leafCard(b: Builder, q: Card, scale: number, h: Habit, c: THREE.Vector3, fold: boolean, squeeze: (p: THREE.Vector3) => THREE.Vector3) {
  const x = new THREE.Vector3(0.31, 0.9, 0.2).cross(q.n).normalize().applyAxisAngle(q.n, q.spin)
  const y = q.n.clone().cross(x)
  const s = (q.size * scale) / 2
  const rows = fold ? 2 : 1
  const base = b.pos.length / 3
  for (let j = 0; j <= rows; j++) for (const i of [-1, 1]) {
    const v = (j / rows) * 2 - 1
    const p = squeeze(q.p.clone()).addScaledVector(x, i * s).addScaledVector(y, v * s).addScaledVector(q.n, fold && j === 1 ? s * 0.32 : 0)
    const rel = p.clone().sub(c).divide(new THREE.Vector3(h.crown[0], h.crown[1], h.crown[0]))
    const depth = Math.min(1, rel.length())
    const shade = (0.42 + 0.58 * depth * depth) * (0.72 + 0.28 * THREE.MathUtils.clamp(rel.y * 0.7 + 0.6, 0, 1))
    b.add(p, rel.clone().normalize().addScaledVector(UP, 0.28).addScaledVector(q.n, 0.3).normalize(), artUv(q.art, (i + 1) / 2, j / rows), shade, 1, 0.12 + Math.max(0, p.y - 3) * 0.05, h.green)
  }
  for (let j = 0; j < rows; j++) { const a = base + j * 2; b.idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3) }
}

function litterPatch(b: Builder, art: Art, rng: Rng, kerb: number) {
  for (const [cx, cz, s] of [[0, 0, 4.4], [1.4 - rng(), -0.3, 3.2], [-2.2, 0.2, 3.4]]) {
    for (const [z0, z1, y] of [[cz - s / 2, Math.min(kerb - 0.03, cz + s / 2), 0.012], [kerb + 0.05, cz + s / 2, -0.138]]) {
      if (z1 <= z0) continue
      const id = [[-1, z0], [1, z0], [-1, z1], [1, z1]].map(([i, z]) => b.add(new THREE.Vector3(cx + (i * s) / 2, y + s * 0.001, z), UP, artUv(art, (i + 1) / 2, (z - cz) / s + 0.5), 1, 0, 0))
      b.idx.push(id[0], id[2], id[1], id[1], id[2], id[3])
    }
  }
}

const PIT = 0.5
function soilPatch(b: Builder) {
  const id = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => b.add(new THREE.Vector3(x * PIT, 0.008, z * PIT), UP, artUv('tierra', (x + 1) / 2, (z + 1) / 2), 0.9, 0, 0))
  b.idx.push(id[0], id[2], id[1], id[1], id[2], id[3])
}

interface TreeModel { near: THREE.BufferGeometry; mid: THREE.BufferGeometry; far: THREE.BufferGeometry }
export function buildTree(species: Species, variant: number, kerb: number | null): TreeModel {
  const h = HABITS[species]
  const k = grow(h, seeded(900 + variant * 31 + species.length * 7))
  const shift = kerb === null ? 0 : h.crown[0] * 0.28
  const c = new THREE.Vector3(0, h.crown[2], shift)
  const squeeze = (p: THREE.Vector3) => {
    if (kerb === null) return p
    const high = THREE.MathUtils.smoothstep(p.y, h.fork * 0.8, h.fork + 2)
    p.z += shift * high
    if (p.z < 0) p.z = -WALL * (1 - Math.exp(p.z / WALL))
    return p
  }
  const cards = foliage(h, k, seeded(77 + variant * 13), new THREE.Vector3(0, h.crown[2], 0))
  const make = (sides: [number, number, number], step: number, level: number, every: number, grown: number, fold: boolean, litter: boolean) => {
    const b = new Builder()
    for (const l of k.limbs) if (l.level <= level) tube(b, l, sides[l.level], h.bark, l.level === 0 ? 1 : step, squeeze)
    for (const q of cards) if (q.order % every === 0) leafCard(b, q, grown, h, c, fold, squeeze)
    if (litter && kerb !== null) soilPatch(b)
    if (litter) litterPatch(b, h.litter, seeded(5 + variant), kerb ?? 50)
    return b.geometry()
  }
  return {
    near: make([12, 7, 4], 1, 2, 1, 1, true, true),
    mid: make([8, 4, 3], 2, 1, 3, 1.55, false, true),
    far: make([4, 3, 3], 6, 0, 14, 2.7, false, false),
  }
}

export function buildTuft(): THREE.BufferGeometry {
  const b = new Builder()
  const rng = seeded(61)
  for (let i = 0; i < 15; i++) {
    const [x, z, a] = [(rng() - 0.5) * 2.2, (rng() - 0.5) * 2.2, rng() * Math.PI]
    const [w, h] = [0.16 + rng() * 0.14, 0.09 + rng() * 0.12]
    const id = [[-1, 0], [1, 0], [-1, 1], [1, 1]].map(([u, v]) => b.add(new THREE.Vector3(x + Math.cos(a) * u * w, v * h, z + Math.sin(a) * u * w), UP, artUv('mata', (u + 1) / 2, v), 0.8 + v * 0.35, 1, v * 0.1))
    b.idx.push(id[0], id[1], id[2], id[2], id[1], id[3])
  }
  return b.geometry()
}

const HEDGE = [1, 0.36, 0.3] as const
function hedgeCore(b: Builder) {
  const g = new THREE.BoxGeometry(HEDGE[0] * 1.8, HEDGE[1] * 1.86, HEDGE[2] * 1.7).translate(0, HEDGE[1] * 0.93, 0)
  const [p, n] = [g.getAttribute('position'), g.getAttribute('normal')]
  const base = b.pos.length / 3
  for (let i = 0; i < p.count; i++) b.add(new THREE.Vector3().fromBufferAttribute(p, i), new THREE.Vector3().fromBufferAttribute(n, i), artUv('tierra', 0.5, 0.5), 0.3, 0, 0)
  b.idx.push(...[...g.getIndex()!.array].map((i) => i + base))
  g.dispose()
}
export function buildHedge(cards: number, size: number): THREE.BufferGeometry {
  const b = new Builder()
  const rng = seeded(43)
  const c = new THREE.Vector3(0, HEDGE[1], 0)
  const h: Habit = { ...HABITS.tipa, crown: [1.4, 0.75, 0] }
  hedgeCore(b)
  for (let i = 0; i < cards; i++) {
    const p = new THREE.Vector3((rng() - 0.5) * 2 * HEDGE[0], HEDGE[1] + (rng() - 0.5) * 2 * HEDGE[1], (rng() - 0.5) * 2 * HEDGE[2])
    const face = rng()
    const n = face < 0.36 ? new THREE.Vector3(0, 1, 0) : face < 0.84 ? new THREE.Vector3(0, 0, face < 0.6 ? 1 : -1) : new THREE.Vector3(face < 0.92 ? 1 : -1, 0, 0)
    if (n.y) p.y = HEDGE[1] * 2
    else if (n.z) p.z = n.z * HEDGE[2]
    else p.x = n.x * HEDGE[0] * 0.97
    n.add(new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(0.7)).normalize()
    leafCard(b, { p, n, spin: rng() * 6.28, size: size * (0.8 + rng() * 0.4), art: rng() < 0.5 ? 'tipaA' : 'tipaB', order: i }, 1, h, c, false, (v) => v)
  }
  return b.geometry()
}

const SOIL_Y = 0.55
const SHRUBS: readonly { x: number; tall: number; art: readonly [Art, Art] }[] = [{ x: -0.42, tall: 0.44, art: ['tipaA', 'tipaB'] }, { x: 0.03, tall: 0.6, art: ['tipaB', 'borrachoB'] }, { x: 0.45, tall: 0.4, art: ['tipaA', 'tipaA'] }]
function spray(b: Builder, from: THREE.Vector3, dir: THREE.Vector3, len: number, art: Art, shade: number) {
  const side = dir.clone().cross(UP).normalize()
  const up = side.clone().cross(dir)
  const base = b.pos.length / 3
  for (const [k, wide, drop] of [[0, 0.1, 0], [0.55, 0.32, 0], [1, 0.46, 0.2]]) for (const i of [-1, 1]) {
    const p = from.clone().addScaledVector(dir, k * len).addScaledVector(side, i * wide * len).addScaledVector(UP, -drop * len)
    const n = up.clone().multiplyScalar(0.6).addScaledVector(dir, 0.7).addScaledVector(UP, 0.4).normalize()
    b.add(p, n, artUv(art, 0.5 + i * wide * 0.92, 0.5 + k * 0.48), shade * (0.4 + 0.6 * k), 1, 0.12 * k)
  }
  for (const a of [base, base + 2]) b.idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3)
}
export function buildPotted(): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const make = (each: number, grown: number) => {
    const b = new Builder()
    const rng = seeded(71)
    for (const { x, tall, art } of SHRUBS) for (let i = 0; i < each; i++) {
      const high = i / each
      const [turn, rise] = [i * 2.4 + rng() * 0.6, 0.15 + high * 1.15 + rng() * 0.25]
      const dir = new THREE.Vector3(Math.cos(turn) * Math.cos(rise), Math.sin(rise), Math.sin(turn) * Math.cos(rise))
      const from = new THREE.Vector3(x + dir.x * 0.03, SOIL_Y + high * tall * 0.5, dir.z * 0.03)
      spray(b, from, dir, (0.33 + rng() * 0.12) * grown * (0.8 + tall * 0.4), art[i % 3 ? 0 : 1], 0.78 + high * 0.3)
    }
    return b.geometry()
  }
  return [make(30, 1), make(8, 1.45)]
}
