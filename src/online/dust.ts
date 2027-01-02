import * as THREE from 'three'
import { Sprites } from '../cars/sprites'

const LIMIT = 260

interface Puff {
  x: number; y: number; z: number
  vx?: number; vy?: number; vz?: number
  size: readonly [number, number]
  color: readonly [number, number, number]
  alpha?: number
  seconds: number
  falls?: number
}

export const DUST = [0.78, 0.72, 0.62] as const
export const SMOKE = [0.72, 0.72, 0.74] as const
const SPARK = [1.5, 1.05, 0.35] as const

export type Dust = ReturnType<typeof createDust>

export function createDust() {
  const layers = [false, true].map(glow => ({ sprites: new Sprites(LIMIT, glow), live: [] as (Puff & { age: number })[] }))
  const puff = (one: Puff, glow = false) => {
    const { live } = layers[Number(glow)]
    if (live.length < LIMIT) live.push({ ...one, age: 0 })
  }
  return {
    points: layers.map(({ sprites }) => sprites.points as THREE.Object3D),
    puff,
    ring(at: { x: number; y: number; z: number }, amount: number, speed: number) {
      for (let i = 0; i < amount; i++) {
        const a = (i + Math.random()) / amount * Math.PI * 2, v = speed * (0.7 + Math.random() * 0.6)
        puff({ x: at.x, y: at.y + 0.08, z: at.z, vx: Math.cos(a) * v, vy: 0.3 + Math.random() * 0.5, vz: Math.sin(a) * v, size: [0.16, 0.8], color: DUST, alpha: 0.6, seconds: 0.7 })
      }
    },
    sparks(at: { x: number; y: number; z: number }, amount: number) {
      for (let i = 0; i < amount; i++) {
        const a = Math.random() * Math.PI * 2, v = 0.8 + Math.random() * 2
        puff({ ...at, vx: Math.cos(a) * v, vy: 0.6 + Math.random() * 2.4, vz: Math.sin(a) * v, size: [0.3, 0.05], color: SPARK, seconds: 0.45 + Math.random() * 0.3, falls: 4 }, true)
      }
    },
    update(dt: number) {
      for (const layer of layers) {
        layer.live = layer.live.filter(p => (p.age += dt) < p.seconds)
        layer.sprites.begin()
        for (const p of layer.live) {
          const k = p.age / p.seconds, slow = Math.exp(-2.5 * p.age), [r, g, b] = p.color
          p.vy = (p.vy ?? 0) - (p.falls ?? 0) * dt
          p.x += (p.vx ?? 0) * slow * dt
          p.y += p.vy * slow * dt
          p.z += (p.vz ?? 0) * slow * dt
          const alpha = (p.alpha ?? 1) * (1 - k) ** 1.4, glow = layer === layers[1] ? 1 - k : 1
          layer.sprites.add(p.x, p.y, p.z, p.size[0] + (p.size[1] - p.size[0]) * k, r * glow, g * glow, b * glow, alpha)
        }
        layer.sprites.end()
      }
    },
  }
}

export function throwPapers(dust: Dust, { x, y, z }: { x: number; y: number; z: number }, paint: string) {
  const { r, g, b } = new THREE.Color(paint).offsetHSL(0, 1, -0.1)
  const spread = () => (Math.random() - 0.5) * 1.8
  dust.puff({ x: x + spread(), y: y + 2.35 + Math.random(), z: z + spread(), vx: spread() / 2, vz: spread() / 2, size: [0.09, 0.07], color: Math.random() < 0.7 ? [r * 3, g * 3, b * 3] : [2, 2, 2], seconds: 1.8, falls: 4.5 })
}

/** Papers that go up like from a cannon and come down slowly. */
export function shootPapers(dust: Dust, { x, y, z }: { x: number; y: number; z: number }, paint: string, amount: number) {
  const { r, g, b } = new THREE.Color(paint).offsetHSL(0, 1, -0.1)
  for (let i = 0; i < amount; i++) {
    const a = Math.random() * Math.PI * 2, v = Math.random() * 3.4
    dust.puff({ x, y: y + 0.4, z, vx: Math.cos(a) * v, vy: 7 + Math.random() * 6, vz: Math.sin(a) * v, size: [0.1, 0.08], color: Math.random() < 0.7 ? [r * 3, g * 3, b * 3] : [2, 2, 2], seconds: 1.8 + Math.random(), falls: 4.5 })
  }
}
