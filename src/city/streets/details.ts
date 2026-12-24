import type * as THREE from 'three'
import type { BarrioId } from '../../rules'
import { seeded } from '../../rules'
import type { Furniture } from './furniture'
import { type Finish, ball, box, join, lathe, pipe, plate, post } from './shape'

// What each barrio leaves on its sidewalk. The origin is on the ground; +z faces the roadway.

type Levels = THREE.BufferGeometry[]
type Part = THREE.BufferGeometry
const f = (color: string, rough = 0.7, metal = 0): Finish => ({ color, rough, metal })
const IRON = f('#1d2321', 0.45, 0.4)
const STEEL = f('#8b9092', 0.4, 0.6)
const LEAVES = ['#4c6b2c', '#5f7d36', '#3d5a2a', '#6f8c3c']

const cafeChair = (x: number, face: number): Part[] => {
  const cane = f('#a9743f')
  return [
    post(0.19, 0.19, 0.03, [x, 0.44, 0], cane, 10),
    ...[-0.13, 0.13].flatMap((z) => [pipe([[x + face * 0.14, 0, z], [x + face * 0.12, 0.45, z]], 0.013, IRON, 4, 1), pipe([[x - face * 0.2, 0, z], [x - face * 0.16, 0.45, z], [x - face * 0.24, 0.9, z]], 0.013, IRON, 4, 4)]),
    box([0.025, 0.24, 0.3], [x - face * 0.22, 0.76, 0], cane, [0, 0, face * 0.12]),
  ]
}
const table = (): Part[] => [
  post(0.22, 0.2, 0.03, [0, 0, 0], IRON, 12), post(0.03, 0.03, 0.7, [0, 0.02, 0], IRON, 8), post(0.34, 0.34, 0.035, [0, 0.71, 0], f('#d9d2c4', 0.35), 16),
  post(0.03, 0.04, 0.07, [0.13, 0.745, 0.05], f('#f4f1ea', 0.3), 8), post(0.03, 0.04, 0.07, [-0.14, 0.745, -0.04], f('#f4f1ea', 0.3), 8), box([0.1, 0.09, 0.05], [0, 0.79, 0.12], IRON),
]
const cafe = (): Levels => [join([...table(), ...cafeChair(0.62, -1), ...cafeChair(-0.62, 1)])]
function parasol(color: string): Levels {
  const [cloth, pale] = [f(color, 0.85), f('#efe8d8', 0.85)]
  const slices = Array.from({ length: 8 }, (_, i) => {
    const g = lathe([[1.12, 2.02], [1.12, 2.16], [0.6, 2.38], [0.02, 2.52]], [0, 0, 0], i % 2 ? pale : cloth, 24)
    g.setIndex(Array.from(g.getIndex()!.array).slice(i * 54, i * 54 + 54))
    return g
  })
  return [join([...cafe(), post(0.022, 0.022, 2.5, [0, 0, 0], STEEL, 8), ...slices])]
}

/** Round clump of leaves on a pot. */
function bush(x: number, y: number, r: number, seed: number, tones: readonly string[], n = 46): Part[] {
  const rng = seeded(seed)
  return [ball(r * 0.82, [x, y, 0], f('#34502a', 0.95), 8), ...Array.from({ length: n }, (_, i) => {
    const [a, b] = [rng() * 6.283, Math.acos(1 - rng() * 1.5)]
    return plate(r * 0.42, r * 0.42, [x + Math.sin(b) * Math.cos(a) * r, y + Math.cos(b) * r, Math.sin(b) * Math.sin(a) * r], f(tones[i % tones.length], 0.9), [b * 0.6 - 1.2 + rng(), Math.PI / 2 - a, rng() * 3])
  })]
}
const planterBox = (): Levels => [join([
  box([1.3, 0.52, 0.5], [0, 0.26, 0], f('#4b4f50', 0.6)), box([1.36, 0.05, 0.56], [0, 0.53, 0], f('#3a3e3f', 0.6)), ...[-0.42, 0, 0.42].flatMap((x, i) => bush(x, 0.76, 0.27, 5 + i, LEAVES)),
])]
const sandwichBoard = (): Levels => [join([-1, 1].flatMap((k) => {
  const on = (x: number, y: number, out: number, size: readonly [number, number, number], c: string) => box(size, [x, y, k * (0.27 - y * 0.2 + out)], f(c, 0.9), [-k * 0.2, 0, 0])
  return [on(0, 0.48, 0, [0.56, 0.95, 0.03], '#7a4e2c'), on(0, 0.5, 0.012, [0.46, 0.78, 0.02], '#1c2320'), on(0, 0.78, 0.024, [0.3, 0.05, 0.008], '#f0c04a'), ...[0.62, 0.5, 0.38, 0.27].map((y, i) => on((i % 2) * 0.04 - 0.03, y, 0.024, [0.22 + ((i * 7) % 4) * 0.04, 0.018, 0.008], '#e9e4d6'))]
}))]
/** Oil drum turned into a grill, with the bag of coal. */
function grill(): Levels {
  const drum = f('#4a3a30', 0.8, 0.2)
  const meat = ['#7a3a22', '#8d4a2a', '#65301d', '#9a5a30']
  return [join([
    post(0.25, 0.25, 1.05, [0.525, 0.78, 0], drum, 14, [0, 0, Math.PI / 2]), box([1.05, 0.22, 0.5], [0, 0.89, 0], drum), box([0.98, 0.01, 0.44], [0, 1.002, 0], f('#1a1411', 1)),
    ...Array.from({ length: 14 }, (_, i) => box([0.012, 0.012, 0.5], [-0.48 + i * 0.074, 1.03, 0], STEEL)),
    ...Array.from({ length: 7 }, (_, i) => box([0.1, 0.05, i % 2 ? 0.3 : 0.2], [-0.4 + i * 0.135, 1.06, (i % 3) * 0.05 - 0.05], f(meat[i % 4], 0.6))),
    ...[-0.42, 0.42].flatMap((x) => [-0.24, 0.24].map((z) => pipe([[x, 0.62, z * 0.6], [x * 1.05, 0, z]], 0.02, IRON, 5, 1))),
    box([0.36, 0.52, 0.22], [0.86, 0.26, 0.02], f('#b9a47c', 0.95), [0, 0.3, 0.06]), box([0.2, 0.16, 0.012], [0.89, 0.3, 0.135], f('#a3261f', 0.9), [0, 0.3, 0.06]),
  ])]
}
/** Slatted crate full of balls: fruit or the heads of flowers. */
function crate(x: number, y: number, z: number, color: string, seed: number, far: boolean): Part[] {
  const rng = seeded(seed)
  const wood = f('#b08a58', 0.9)
  return [
    ...[0.05, 0.14].flatMap((k) => [box([0.5, 0.07, 0.015], [x, y + k, z + 0.17], wood), box([0.5, 0.07, 0.015], [x, y + k, z - 0.17], wood)]), ...[-0.25, 0.25].map((k) => box([0.015, 0.18, 0.35], [x + k, y + 0.09, z], wood)), box([0.48, 0.1, 0.33], [x, y + 0.08, z], f('#5a452c', 0.95)),
    ...(far ? [box([0.46, 0.06, 0.31], [x, y + 0.17, z], f(color, 0.6))] : Array.from({ length: 24 }, (_, i) => ball(0.055, [x - 0.2 + (i % 6) * 0.08, y + 0.16 + rng() * 0.03, z - 0.12 + Math.floor(i / 6) * 0.08], f(color, 0.6), 5))),
  ]
}
const greengrocer = (): Levels => [false, true].map((far) => join([
  ...crate(-0.56, 0.42, 0.05, '#c8321f', 1, far), ...crate(0, 0.42, 0.05, '#e8861c', 2, far), ...crate(0.56, 0.42, 0.05, '#6f9a2e', 3, far), ...crate(-0.56, 0.02, 0.1, '#e8c52a', 4, far), ...crate(0, 0.02, 0.1, '#5a2a4a', 5, far), ...crate(0.56, 0.02, 0.1, '#b9743a', 6, far),
  box([1.75, 0.04, 0.42], [0, 0.4, 0.03], f('#7c5a38', 0.9)), ...[-0.84, 0.84].map((x) => box([0.05, 0.4, 0.38], [x, 0.2, 0.03], f('#7c5a38', 0.9))),
]))
/** Green flower stand: buckets on three steps under a sheet metal roof. */
function flowerStand(): Levels {
  const paint = f('#1f5a3c', 0.5, 0.1)
  const rng = seeded(21)
  const tones = ['#d8355e', '#f0a62e', '#f5ecd8', '#8e4fb0', '#e8512f', '#f2d13a', '#e88fb0']
  return [false, true].map((far) => join([
    ...[[0.35, 0.3], [0.7, 0], [1.05, -0.3]].map(([y, z]) => box([1.9, 0.04, 0.32], [0, y - 0.02, z], paint)), box([1.96, 2, 0.05], [0, 1, -0.48], paint), ...[-0.95, 0.95].flatMap((x) => [box([0.05, 2.1, 0.05], [x, 1.05, 0.46], paint), box([0.04, 1.05, 0.95], [x, 0.53, -0.02], paint)]), box([2.2, 0.05, 1.35], [0, 2.16, 0.05], paint, [0.14, 0, 0]),
    ...Array.from({ length: 18 }, (_, i) => {
      const [x, y, z] = [-0.78 + (i % 6) * 0.312, 0.35 + Math.floor(i / 6) * 0.35, 0.3 - Math.floor(i / 6) * 0.3]
      const c = f(tones[(i * 3 + Math.floor(i / 6)) % tones.length], 0.8)
      return [post(0.08, 0.11, 0.2, [x, y, z], f('#2b2f31', 0.5), 7), ball(0.13, [x, y + 0.24, z], f('#3f6a2c', 0.9), far ? 3 : 5), ...(far ? [ball(0.13, [x, y + 0.34, z], c, 4)] : Array.from({ length: 7 }, (_, k) => ball(0.045 + rng() * 0.02, [x + Math.sin(k * 0.9) * 0.1 * Math.min(1, k), y + 0.33 + rng() * 0.07, z + Math.cos(k * 0.9) * 0.1 * Math.min(1, k)], c, 5)))]
    }).flat(),
  ]))
}
function bicycle(): Levels {
  const [frame, tire] = [f('#2f7d7a', 0.35, 0.3), f('#16181a', 0.8)]
  const wheel = (x: number): Part[] => [
    pipe(Array.from({ length: 19 }, (_, i) => [x + Math.cos((i / 18) * 6.2832) * 0.33, 0.35 + Math.sin((i / 18) * 6.2832) * 0.33, 0] as const), 0.018, tire, 5, 24),
    ...[0, 1, 2, 3].map((i) => box([0.64, 0.005, 0.005], [x, 0.35, 0], STEEL, [0, 0, (i * Math.PI) / 4])),
  ]
  const tube = (...p: (readonly [number, number, number])[]) => pipe(p, 0.016, frame, 6, 2)
  return [join([
    ...wheel(-0.52), ...wheel(0.52), tube([-0.1, 0.32, 0], [-0.24, 0.82, 0]), tube([-0.1, 0.32, 0], [0.36, 0.72, 0]), tube([-0.2, 0.7, 0], [0.34, 0.8, 0]), tube([-0.52, 0.35, 0], [-0.1, 0.32, 0]), tube([-0.52, 0.35, 0], [-0.21, 0.72, 0]), tube([0.52, 0.35, 0], [0.33, 0.92, 0]),
    box([0.24, 0.05, 0.13], [-0.26, 0.86, 0], f('#5a3420')), pipe([[0.28, 0.98, -0.27], [0.36, 0.95, -0.12], [0.34, 0.94, 0], [0.36, 0.95, 0.12], [0.28, 0.98, 0.27]], 0.013, STEEL, 5, 8), post(0.09, 0.09, 0.02, [-0.1, 0.32, 0.03], IRON, 10, [Math.PI / 2, 0, 0]),
    box([0.34, 0.2, 0.26], [0.56, 0.85, 0], f('#a9743f', 0.9)),
  ])]
}
/** Two chairs out on the sidewalk and a crate with the mate and the thermos. */
const mateada = (): Levels => {
  const chair = (x: number, k: number): Part[] => { const c = f(k > 0 ? '#2f6fa5' : '#b8392c', 0.6); return [box([0.42, 0.035, 0.4], [x, 0.44, 0], c), ...[-0.18, 0.18].flatMap((z) => [box([0.035, 0.44, 0.035], [x + k * 0.18, 0.22, z], c), box([0.035, 0.92, 0.035], [x - k * 0.18, 0.46, z], c)]), ...[0.62, 0.8].map((y) => box([0.02, 0.09, 0.36], [x - k * 0.18, y, 0], c))] }
  return [join([...chair(-0.6, 1), ...chair(0.6, -1), box([0.4, 0.34, 0.34], [0, 0.17, 0], f('#a98656', 0.9)), post(0.035, 0.045, 0.09, [-0.08, 0.34, 0.04], f('#6b3f22'), 8), post(0.05, 0.05, 0.27, [0.08, 0.34, -0.03], f('#2c6a8f', 0.4), 10)])]
}
const trash = (): Levels => [join([[0, 0.2, 0, 0.24], [0.36, 0.16, 0.05, 0.2], [0.14, 0.14, 0.2, 0.17]].flatMap(([x, y, z, r]) => [ball(r, [x, y, z], f('#1b1d20', 0.35), 7), post(0.05, 0.02, 0.1, [x, y + r * 0.9, z], f('#1b1d20', 0.35), 5)]).concat(box([0.5, 0.36, 0.34], [-0.42, 0.18, 0], f('#a98a5e', 0.95), [0, 0.2, 0])))]

export const DETAILS = { mesa: cafe, sombrilla: () => parasol('#b33a2b'), toldito: () => parasol('#24614a'), maceton: planterBox, pizarra: sandwichBoard, parrilla: grill, cajones: greengrocer, florista: flowerStand, bici: bicycle, mateada, bolsas: trash } satisfies Record<string, () => Levels>
export type Detail = keyof typeof DETAILS

/** Per barrio: how often a free gap is used, and with what. `park` is the side of a plaza. */
interface Mix { fill: number; street: readonly Furniture[]; park: readonly Furniture[] }
const mix = (fill: number, street: string, park = 'banco bici maceton'): Mix => ({ fill, street: street.split(' ') as Furniture[], park: park.split(' ') as Furniture[] })
const MIXES: Record<BarrioId, Mix> = {
  boca: mix(0.4, 'mateada parrilla cajones bolsas mateada bici', 'mateada parrilla banco bici'),
  mataderos: mix(0.55, 'mateada parrilla cajones bolsas mateada maceton bici', 'parrilla mateada banco'),
  santelmo: mix(0.5, 'mesa pizarra cajones maceton mesa bici florista', 'banco mesa florista'),
  obelisco: mix(0.6, 'florista pizarra maceton bolsas banco maceton bici', 'banco florista maceton bici'),
  palermo: mix(0.75, 'sombrilla mesa pizarra bici maceton toldito florista bici', 'bici banco florista sombrilla'),
  recoleta: mix(0.6, 'maceton toldito florista maceton pizarra banco', 'banco florista maceton toldito'),
  nunez: mix(0.6, 'maceton bici banco mesa maceton cajones pizarra', 'banco bici maceton'),
  madero: mix(0.65, 'maceton sombrilla banco bici toldito maceton', 'banco maceton bici sombrilla'),
}
const ELSEWHERE = mix(0.25, 'maceton bici cajones banco pizarra')
export const mixAt = (zone: BarrioId | null): Mix => (zone ? MIXES[zone] : ELSEWHERE)
