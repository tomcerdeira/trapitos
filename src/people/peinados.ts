import * as THREE from 'three'
import type { HAIRS } from '../persona'
import { seeded } from '../rules'
import { merged } from './malla'
import { CENTER, DEG, edge, locks, quiff, scalp, shell, volume } from './pelo'

type Style = (typeof HAIRS)[number]
const { lerp, smoothstep } = THREE.MathUtils

/** Small balls of hair over the scalp. Every ball shows a full piece of the strands picture. */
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

const FALL = 7
/** Hair that leaves the scalp and hangs to the shoulders. */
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
      const over = (up + 4) / 120 // share of the hair that lies on the head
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
    const g = new THREE.BufferGeometry()
    for (const [name, list, size] of [['position', at, 3], ['uv', uv, 2], ['color', color, 3], ['normal', normal, 3]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size))
    return g.setIndex(index)
  })
}

function bun(): THREE.BufferGeometry {
  const ball = new THREE.SphereGeometry(0.036, 16, 12).scale(1, 0.9, 0.92)
  const n = ball.attributes.position.count, uv = ball.attributes.uv
  for (let i = 0; i < n; i++) uv.setXY(i, uv.getX(i), 0.62 + uv.getY(i) * 0.3)
  ball.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(0.95), 3))
  const at = scalp(180, 52, 0.02)
  return ball.translate(at.x, at.y, at.z)
}

/** Blades that stand on the middle line of the head, from the forehead to the nape. */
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
    const g = new THREE.BufferGeometry()
    for (const [name, list, size] of [['position', at, 3], ['uv', uv, 2], ['color', color, 3], ['normal', normal, 3]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size))
    return g.setIndex(index)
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
}
const made = new Map<Style, THREE.BufferGeometry>()
/** The shape of a style, made the first time that a player picks it. */
export function hairstyle(style: Style): THREE.BufferGeometry | null {
  const parts = STYLES[style]
  if (!parts) return null
  if (!made.has(style)) made.set(style, merged(parts()))
  return made.get(style)!
}
