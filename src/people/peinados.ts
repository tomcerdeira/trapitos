import * as THREE from 'three'
import type { HAIRS } from '../persona'
import { seeded } from '../rules'
import { merged } from './malla'
import { CENTER, DEG, edge, locks, quiff, scalp, shell, volume } from './pelo'

type Style = (typeof HAIRS)[number]
const { lerp, smoothstep } = THREE.MathUtils

function curls(count: number, size: number, lift: number, from = 0): THREE.BufferGeometry[] {
  const r = seeded(9)
  return Array.from({ length: count }, (_, i) => {
    const turn = i * 137.508 % 360 - 180
    const up = lerp(edge(turn) + from, 90, 1 - Math.sqrt(1 - (i + 0.5) / count))
    const full = smoothstep(up - edge(turn), 0, 30)
    const ball = new THREE.IcosahedronGeometry(size * (0.75 + r() * 0.5) * lerp(0.6, 1, full), 1)
    const p = ball.attributes.position, n = ball.attributes.normal, uv = ball.attributes.uv
    const at = scalp(turn, up, lift * full * (0.8 + r() * 0.35))
    const out = at.clone().sub(CENTER).normalize(), v = new THREE.Vector3(), kind = r()
    const color: number[] = []
    for (let k = 0; k < p.count; k++) {
      v.fromBufferAttribute(p, k)
      const deep = v.dot(out) / size
      const wave = 1 + 0.2 * Math.sin(v.x * 380 + kind * 9) * Math.sin(v.y * 410 + v.z * 350)
      v.multiplyScalar(wave).add(at)
      p.setXYZ(k, v.x, v.y, v.z)
      v.sub(at).normalize().addScaledVector(out, 0.7).normalize()
      n.setXYZ(k, v.x, v.y, v.z)
      uv.setXY(k, kind + uv.getX(k) * 0.12, 0.62 + uv.getY(k) * 0.3)
      const c = lerp(0.35, 1.25, smoothstep(deep, -0.6, 1))
      color.push(c, c, c)
    }
    ball.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
    return ball
  })
}

function blade(at: number[], uv: number[], color: number[], normal: number[], index: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry()
  for (const [name, list, size] of [['position', at, 3], ['uv', uv, 2], ['color', color, 3], ['normal', normal, 3]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size))
  return g.setIndex(index)
}

const FALL = 7
function hanging(): THREE.BufferGeometry[] {
  const r = seeded(21)
  return Array.from({ length: 96 }, (_, i) => {
    const layer = i % 3
    const side = ((i + 0.5) / 96) * 2 - 1, turn = Math.sign(side) * lerp(180, 62, Math.abs(side) ** 0.9)
    const up = lerp(18, 62, layer / 2) + r() * 8, long = 0.27 + r() * 0.05 - 0.05 * smoothstep(Math.abs(side), 0.7, 1) - 0.09 * (1 - smoothstep(Math.abs(side), 0.1, 0.6))
    const at: number[] = [], uv: number[] = [], normal: number[] = [], color: number[] = [], index: number[] = []
    const kind = Math.floor(r() * 8), wide = 0.03 + r() * 0.012, wave = r() * 6
    for (let s = 0; s <= FALL; s++) {
      const k = s / FALL, down = up - k * 120
      const roll = Math.max(down, -4)
      const p = scalp(turn, roll, volume(turn, Math.max(roll, edge(turn) + 20)) + 0.004 + layer * 0.0025 + 0.012 * smoothstep(20 - roll, 0, 20) * (1 - smoothstep(Math.abs(turn), 120, 150)))
      const over = (up + 4) / 120
      if (k > over) {
        p.y -= (k - over) * long
        const back = Math.abs(turn) / 180
        p.multiply(new THREE.Vector3(1 - 0.1 * (k - over) * (1 - back), 1, 1)).add(new THREE.Vector3(0, 0, -0.04 * (k - over)))
      }
      p.x += 0.004 * Math.sin(k * 9 + wave)
      const a = turn * DEG, out = new THREE.Vector3(Math.sin(a), 0.15, Math.cos(a)).normalize(), across = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a))
      for (const e of [-1, 1]) {
        at.push(...p.clone().addScaledVector(across, e * wide * (1 - 0.35 * k) * 0.5).addScaledVector(out, -0.003).toArray())
        normal.push(...out.clone().setY(0.35).addScaledVector(across, e * 0.4).normalize().toArray())
        uv.push((kind + 0.5 + e * 0.46) / 8, 0.5 * k)
        const c = lerp(0.85, 1.3, k) * (0.85 + layer * 0.12)
        color.push(c, c, c)
      }
      if (s) { const b = s * 2; index.push(b - 2, b, b - 1, b - 1, b, b + 1) }
    }
    return blade(at, uv, color, normal, index)
  })
}

const SWEEP = 5
/** Loose hair on the forehead and next to the cheeks. */
function fringe(): THREE.BufferGeometry[] {
  const r = seeded(41)
  const strand = (points: THREE.Vector3[], wide: number, shade: number) => {
    const at: number[] = [], uv: number[] = [], normal: number[] = [], color: number[] = [], index: number[] = [], kind = Math.floor(r() * 8)
    points.forEach((p, s) => {
      const k = s / (points.length - 1), out = p.clone().sub(CENTER).setY(0.02).normalize()
      const along = points[Math.min(s + 1, points.length - 1)].clone().sub(points[Math.max(s - 1, 0)]).normalize(), across = new THREE.Vector3().crossVectors(out, along).normalize()
      for (const e of [-1, 1]) {
        at.push(...p.clone().addScaledVector(across, e * wide * 0.5 * (1 - 0.4 * k)).toArray())
        normal.push(...out.clone().addScaledVector(across, e * 0.4).setY(0.4).normalize().toArray())
        uv.push((kind + 0.5 + e * 0.46) / 8, 0.46 * k)
        const c = shade * lerp(0.75, 1.2, k)
        color.push(c, c, c)
      }
      if (s) { const b = s * 2; index.push(b - 2, b, b - 1, b - 1, b, b + 1) }
    })
    return blade(at, uv, color, normal, index)
  }
  const steps = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n)
  const PART = -20
  const front = Array.from({ length: 64 }, (_, i) => {
    const side = i % 3 ? 1 : -1, share = r(), low = lerp(27, 12, share) + r() * 4, end = PART + side * lerp(16, side > 0 ? 86 : 48, share)
    return strand(steps(SWEEP).map((k) => scalp(lerp(PART + side * share * 22, end, k ** 0.8), lerp(56 - share * 6, low, k ** 1.3), 0.014 + 0.007 * Math.sin(k * Math.PI) - 0.005 * k)), 0.017 + r() * 0.006, 0.8 + r() * 0.35)
  })
  const cheeks = [-1, 1].flatMap((side) => Array.from({ length: 5 }, (_, i) => {
    const turn = side * (66 + i * 3), long = 0.075 + r() * 0.05
    return strand(steps(8).map((k) => {
      const p = scalp(turn, lerp(48, 4, Math.min(1, k * 2.4)), 0.009)
      const drop = Math.max(0, k - 0.4) / 0.6
      p.y -= long * drop
      p.x += side * (0.008 * Math.sin(drop * Math.PI) - 0.012 * drop)
      return p
    }), 0.009 + r() * 0.003, 0.8 + r() * 0.3)
  }))
  return [...front, ...cheeks]
}

const solid = (g: THREE.BufferGeometry, shade: number): THREE.BufferGeometry => {
  const n = g.attributes.position.count, uv = g.attributes.uv
  for (let i = 0; i < n; i++) uv.setXY(i, uv.getX(i), 0.62 + uv.getY(i) * 0.3)
  return g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(shade), 3))
}

function bun(): THREE.BufferGeometry {
  const at = scalp(180, 52, 0.02)
  return solid(new THREE.SphereGeometry(0.036, 16, 12).scale(1, 0.9, 0.92), 0.95).translate(at.x, at.y, at.z)
}

const TAIL = 8
function tail(): THREE.BufferGeometry[] {
  const r = seeded(31), root = scalp(180, 50, -0.004)
  const blades = Array.from({ length: 44 }, (_, i) => {
    const turn = i * 137.508 * DEG, ring = 0.35 + 0.65 * Math.sqrt(r()), long = 0.21 + r() * 0.05, kind = Math.floor(r() * 8), shade = 0.7 + r() * 0.35 * ring
    const radial = new THREE.Vector3(Math.sin(turn), 0, Math.cos(turn)), across = new THREE.Vector3(Math.cos(turn), 0, -Math.sin(turn))
    const at: number[] = [], uv: number[] = [], normal: number[] = [], color: number[] = [], index: number[] = []
    for (let s = 0; s <= TAIL; s++) {
      const k = s / TAIL, full = ring * (0.007 + 0.019 * Math.sin(Math.min(1, k * 1.5) * Math.PI * 0.5) * (1 - 0.45 * k * k))
      const p = new THREE.Vector3(0, 0.016 * Math.sin(Math.min(1, k * 4) * Math.PI) - long * smoothstep(k, 0.02, 0.3) * k, -0.05 * Math.sin(Math.min(1, k * 2.4) * Math.PI * 0.5) + 0.012 * k).add(root).addScaledVector(radial, full)
      for (const e of [-1, 1]) {
        at.push(...p.clone().addScaledVector(across, e * 0.0085 * (1 - 0.3 * k)).toArray())
        normal.push(...radial.clone().addScaledVector(across, e * 0.4).setY(0.3).normalize().toArray())
        uv.push((kind + 0.5 + e * 0.46) / 8, 0.5 * k)
        const c = shade * lerp(0.75, 1.2, k)
        color.push(c, c, c)
      }
      if (s) { const b = s * 2; index.push(b - 2, b, b - 1, b - 1, b, b + 1) }
    }
    return blade(at, uv, color, normal, index)
  })
  const tie = solid(new THREE.TorusGeometry(0.011, 0.006, 8, 14), 0.4).translate(root.x, root.y + 0.004, root.z - 0.012)
  return [...blades, tie]
}

const KNOTS = 13
function braids(): THREE.BufferGeometry[] {
  return [-1, 1].flatMap((side) => {
    const root = scalp(side * 118, -4, 0.004)
    return Array.from({ length: KNOTS * 2 }, (_, i) => {
      const k = i / (KNOTS * 2 - 1), way = i % 2 ? 1 : -1, size = 0.0125 * (1 - 0.35 * k)
      return solid(new THREE.SphereGeometry(size, 10, 8).scale(0.8, 1.35, 0.85).rotateZ(way * 0.6), 0.8 + 0.25 * k)
        .translate(root.x + way * size * 0.42 + side * 0.008 * Math.sin(k * 3), root.y - 0.2 * k, root.z + 0.035 * smoothstep(k, 0.1, 0.8))
    })
  })
}

function crest(): THREE.BufferGeometry[] {
  const r = seeded(13)
  return Array.from({ length: 150 }, (_, i) => {
    const along = lerp(40, 178, i / 149), high = 0.062 * Math.sin(lerp(0.22, 0.86, i / 149) * Math.PI) ** 0.6 * (0.85 + r() * 0.3)
    const a = along * DEG, out = new THREE.Vector3((r() - 0.5) * 0.25, Math.sin(a), Math.cos(a)), back = new THREE.Vector3(0, Math.cos(a), -Math.sin(a))
    const root = scalp(along > 90 ? 180 : 0, along > 90 ? 180 - along : along, -0.004 - 0.016 * Math.sin(smoothstep(along, 40, 140) * Math.PI)).add(new THREE.Vector3((r() - 0.5) * 0.026, 0, 0))
    const across = new THREE.Vector3().copy(back).applyAxisAngle(out.clone().normalize(), (r() - 0.5) * 2.2)
    const at: number[] = [], uv: number[] = [], normal: number[] = [], color: number[] = [], index: number[] = []
    const kind = Math.floor(r() * 8), shade = 0.75 + r() * 0.35
    for (let s = 0; s <= 2; s++) for (const e of [-1, 1]) {
      const k = s / 2
      at.push(...root.clone().addScaledVector(out, high * k).addScaledVector(back, 0.016 * k * k).addScaledVector(across, e * 0.011 * (1 - 0.35 * k)).toArray())
      uv.push((kind + 0.5 + e * 0.46) / 8, 0.48 * k)
      normal.push(...out.clone().multiplyScalar(0.6).add(new THREE.Vector3(Math.sign(root.x) * 0.8, 0, 0)).normalize().toArray())
      const c = shade * lerp(0.55, 1.15, k)
      color.push(c, c, c)
      if (s && e > 0) { const b = s * 2; index.push(b - 2, b - 1, b, b - 1, b + 1, b) }
    }
    return blade(at, uv, color, normal, index)
  })
}

const STYLES: Record<Style, (() => THREE.BufferGeometry[]) | null> = {
  bald: null, buzz: null,
  short: () => [shell(), ...locks()],
  quiff: () => [shell(), ...locks(), ...quiff()],
  curly: () => [shell(), ...curls(240, 0.0135, 0.014)],
  afro: () => [shell(2.4), ...curls(300, 0.021, 0.045, -2)],
  long: () => [shell(1.3), ...locks(), ...hanging()],
  bun: () => [shell(0.75), bun()],
  mohawk: crest,
  ponytail: () => [shell(0.75), ...tail()],
  braids: () => [shell(0.9), ...braids()],
  halfbald: null,
}
const WITH_FRINGE: readonly Style[] = ['long', 'bun', 'ponytail', 'braids']
const made = new Map<string, THREE.BufferGeometry>()
export function hairstyle(style: Style, woman: boolean): THREE.BufferGeometry | null {
  const parts = STYLES[style], soft = woman && WITH_FRINGE.includes(style), key = `${style}${soft}`
  if (!parts) return null
  if (!made.has(key)) made.set(key, merged(soft ? [...parts(), ...fringe()] : parts()))
  return made.get(key)!
}
