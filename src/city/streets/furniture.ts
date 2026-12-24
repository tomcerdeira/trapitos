import type * as THREE from 'three'
import { type Finish, GLOW, ball, box, join, lathe, pipe, plate, post } from './shape'
import { DETAILS } from './details'
import { newsstand, shelter } from './stops'

const GALVA: Finish = { color: '#8b9092', rough: 0.5, metal: 0.55 }
const DARK: Finish = { color: '#24282a', rough: 0.5, metal: 0.3 }
const IRON: Finish = { color: '#17211d', rough: 0.42, metal: 0.35 }
const WOOD: Finish = { color: '#5b4632', rough: 0.9 }
const STONE: Finish = { color: '#a8a296', rough: 0.85 }
const RUBBER: Finish = { color: '#15171a', rough: 0.7 }

type Levels = THREE.BufferGeometry[]
/** The origin of each prop is on the ground; +z faces the roadway. */
type Maker = () => Levels

const LAMP_ARM = 2.1
export const LAMP_HEAD = { x: 0, z: LAMP_ARM }

function lamp(warm: boolean): Levels {
  const h = 8.4
  const glow = warm ? GLOW.warm : GLOW.white
  const head = (cheap: boolean) => [
    box([0.3, 0.09, 0.72], [0, h + 0.62, LAMP_ARM + 0.1], GALVA, [0.1, 0, 0]),
    ...(cheap ? [] : [box([0.2, 0.1, 0.3], [0, h + 0.7, LAMP_ARM - 0.05], GALVA, [0.1, 0, 0])]),
    box([0.24, 0.05, 0.54], [0, h + 0.56, LAMP_ARM + 0.13], { color: warm ? '#ffd9a0' : '#eef3ff', rough: 0.3, glow }, [0.1, 0, 0]),
  ]
  const full = join([
    post(0.17, 0.15, 0.9, [0, 0, 0], GALVA, 10), post(0.105, 0.06, h - 0.8, [0, 0.8, 0], GALVA, 10), box([0.4, 0.03, 0.4], [0, 0.015, 0], GALVA),
    pipe([[0, h - 0.1, 0], [0, h + 0.4, 0.35], [0, h + 0.6, 1.2], [0, h + 0.62, LAMP_ARM]], 0.045, GALVA, 6, 10), box([0.09, 0.22, 0.012], [0, 0.55, -0.155], DARK), ...head(false),
  ])
  const cheap = join([post(0.13, 0.06, h, [0, 0, 0], GALVA, 4), box([0.07, 0.07, LAMP_ARM], [0, h + 0.42, LAMP_ARM / 2], GALVA, [-0.18, 0, 0]), ...head(true)])
  return [full, cheap]
}
function farola(): Levels {
  const glass: Finish = { color: '#ffe2b0', rough: 0.2, glow: GLOW.warm }
  const full = join([
    lathe([[0.24, 0], [0.24, 0.12], [0.17, 0.2], [0.19, 0.42], [0.12, 0.62], [0.075, 0.8], [0.06, 1.6], [0.085, 1.68], [0.055, 1.76], [0.045, 2.95], [0.09, 3.02], [0.05, 3.1], [0.13, 3.24]], [0, 0, 0], IRON, 12),
    pipe([[-0.34, 2.84, 0], [0, 2.8, 0], [0.34, 2.84, 0]], 0.018, IRON, 5, 6),
    lathe([[0.12, 3.24], [0.21, 3.78]], [0, 0, 0], glass, 6), lathe([[0.25, 3.78], [0.2, 3.86], [0.09, 4.02], [0.045, 4.05], [0.05, 4.13], [0, 4.2]], [0, 0, 0], IRON, 6),
    ...[0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * Math.PI * 2; return pipe([[Math.sin(a) * 0.125, 3.23, Math.cos(a) * 0.125], [Math.sin(a) * 0.215, 3.79, Math.cos(a) * 0.215]], 0.011, IRON, 4, 1) }),
  ])
  const cheap = join([post(0.12, 0.05, 3.24, [0, 0, 0], IRON, 5), lathe([[0.12, 3.24], [0.21, 3.78]], [0, 0, 0], glass, 4), lathe([[0.25, 3.78], [0, 4.2]], [0, 0, 0], IRON, 4)])
  return [full, cheap]
}

function head(x: number, y: number, z: number): THREE.BufferGeometry[] {
  const lens = [[0.3, GLOW.red, '#3a0d0b'], [0, GLOW.amber, '#3d2a08'], [-0.3, GLOW.green, '#08301c']] as const
  return [
    box([0.2, 0.98, 0.3], [x, y, z], RUBBER), box([0.02, 1.16, 0.46], [x - 0.08, y, z], DARK),
    ...lens.flatMap(([dy, glow, color]) => [
      post(0.105, 0.105, 0.02, [x + 0.1, y + dy, z], { color, rough: 0.25, glow }, 12, [0, 0, -Math.PI / 2]),
      box([0.17, 0.02, 0.25], [x + 0.18, y + dy + 0.13, z], RUBBER),
    ]),
  ]
}
/** Traffic light, with or without arm. Faces +x, where that sidewalk's traffic comes from; the color comes from `tint` (see lightTint). */
function light(arm: boolean): Levels {
  const heads = arm ? [...head(0, 5.35, 3.8), ...head(0.05, 2.75, 0.02)] : head(0.05, 3, 0.02)
  const tall = arm ? 5.6 : 3.5
  const full = join([
    post(0.1, 0.075, tall, [0, 0, 0], DARK, 10), post(0.17, 0.15, 0.35, [0, 0, 0], DARK, 10), box([0.24, 0.42, 0.18], [0.1, 1.25, -0.12], DARK), ...heads,
    ...(arm ? [pipe([[0, 5.3, 0], [0, 5.75, 0.7], [0, 5.9, 2], [0, 5.95, 3.9]], 0.055, DARK, 6, 10)] : []),
  ])
  return [full, join([post(0.1, 0.07, tall, [0, 0, 0], DARK, 4), ...(arm ? [box([0.1, 0.1, 3.9], [0, 5.85, 1.95], DARK), ...head(0, 5.35, 3.8)] : heads)])]
}
const nameplate = (): Levels => [join([post(0.032, 0.032, 2.95, [0, 0, 0], GALVA, 8), ball(0.045, [0, 2.97, 0], GALVA, 6)])]

function bin(): Levels {
  return [join([
    post(0.035, 0.035, 1.12, [0, 0, 0], DARK, 6),
    lathe([[0.001, 0.36], [0.15, 0.37], [0.2, 0.95], [0.215, 0.95], [0.215, 0.99], [0.19, 0.99], [0.17, 0.7], [0.001, 0.68]], [0, 0, 0.22], { color: '#2c3a34', rough: 0.55 }, 12),
    plate(0.2, 0.2, [0, 0.72, 0.41], { color: '#ffffff', art: 'tapa', rough: 0.6 }, [-0.09, 0, 0]),
  ]), join([post(0.19, 0.21, 0.62, [0, 0.36, 0.22], { color: '#2c3a34', rough: 0.55 }, 6)])]
}
function dumpster(): Levels {
  const body: Finish = { color: '#1d5c3c', rough: 0.5, metal: 0.05 }
  const lid: Finish = { color: '#23272a', rough: 0.45 }
  const ribs = [-0.72, -0.36, 0, 0.36, 0.72].map((x) => box([0.05, 0.78, 0.04], [x, 0.7, -0.63], body))
  const full = join([
    box([1.86, 0.92, 1.16], [0, 0.72, 0], body), box([1.96, 0.08, 1.28], [0, 1.16, 0], body), ...ribs, ...ribs.map((r) => r.clone().translate(0, 0, 1.26)),
    post(0.62, 0.62, 1.9, [0.95, 1.18, 0], lid, 14, [0, 0, Math.PI / 2]), box([0.12, 0.12, 0.7], [1, 0.95, 0], lid), box([0.12, 0.12, 0.7], [-1, 0.95, 0], lid),
    ...[[-0.75, -0.42], [0.75, -0.42], [-0.75, 0.42], [0.75, 0.42]].map(([x, z]) => post(0.1, 0.1, 0.09, [x + 0.045, 0.1, z], RUBBER, 8, [0, 0, Math.PI / 2])),
    plate(0.62, 0.62, [0, 0.74, -0.672], { color: '#ffffff', art: 'tapa', rough: 0.6 }, [0, Math.PI, 0]),
  ])
  return [full, join([box([1.9, 1.02, 1.24], [0, 0.68, 0], body), post(0.62, 0.62, 1.86, [0.93, 1.16, 0], lid, 6, [0, 0, Math.PI / 2])])]
}

const stopPole = (): Levels => [join([
  post(0.03, 0.03, 2.75, [0, 0, 0], DARK, 8), box([0.03, 0.88, 0.46], [0, 2.3, 0.23], DARK),
  plate(0.42, 0.84, [0.018, 2.3, 0.23], { color: '#ffffff', art: 'parada', rough: 0.5 }, [0, Math.PI / 2, 0]), plate(0.42, 0.84, [-0.018, 2.3, 0.23], { color: '#ffffff', art: 'parada', rough: 0.5 }, [0, -Math.PI / 2, 0]),
])]
const bollard = (): Levels => [lathe([[0.1, 0], [0.1, 0.05], [0.065, 0.1], [0.055, 0.62], [0.08, 0.66], [0.05, 0.7], [0.085, 0.79], [0.06, 0.88], [0, 0.9]], [0, 0, 0], IRON, 10)]
function woodPole(): Levels {
  const full = join([
    post(0.15, 0.1, 8.6, [0, 0, 0], WOOD, 9), box([1.5, 0.1, 0.1], [0, 8, 0], WOOD), ...[-0.65, -0.3, 0.3, 0.65].map((x) => post(0.035, 0.05, 0.14, [x, 8.05, 0], { color: '#8d948f', rough: 0.25 }, 6)),
    box([0.34, 0.5, 0.24], [0, 6.4, 0.2], GALVA), pipe([[0.12, 3, 0.05], [0.12, 5, 0.06], [0.08, 6.3, 0.14]], 0.018, RUBBER, 4, 3), plate(0.36, 0.36, [0, 2.5, 0.16], { color: '#ffffff', art: 'chapa', rough: 0.5 }),
  ])
  return [full, join([post(0.15, 0.1, 8.6, [0, 0, 0], WOOD, 4), box([1.5, 0.1, 0.1], [0, 8, 0], WOOD)])]
}
const bikeRack = (): Levels => [join([-1.1, -0.37, 0.37, 1.1].map((x) => pipe([[x, 0, -0.32], [x, 0.62, -0.32], [x, 0.8, 0], [x, 0.62, 0.32], [x, 0, 0.32]], 0.026, GALVA, 6, 12)))]
function bench(): Levels {
  const slat: Finish = { color: '#2d5a3c', rough: 0.6 }
  const seat = [-0.18, -0.06, 0.06, 0.18].map((z) => box([1.75, 0.035, 0.095], [0, 0.44, z], slat))
  const back = [0.6, 0.73, 0.86].map((y, i) => box([1.75, 0.1, 0.03], [0, y, -0.27 - i * 0.03], slat, [-0.2, 0, 0]))
  const legs = [-0.72, 0.72].map((x) => pipe([[x, 0, 0.24], [x, 0.4, 0.22], [x, 0.41, -0.2], [x, 0.9, -0.36]], 0.024, IRON, 5, 8))
  const rear = [-0.72, 0.72].map((x) => pipe([[x, 0, -0.3], [x, 0.42, -0.2]], 0.024, IRON, 5, 2))
  return [join([...seat, ...back, ...legs, ...rear])]
}
const mailbox = (): Levels => [lathe([[0.27, 0], [0.27, 0.12], [0.22, 0.16], [0.22, 1.18], [0.27, 1.22], [0.27, 1.28], [0.2, 1.38], [0.08, 1.46], [0, 1.48]], [0, 0, 0], { color: '#a4161a', rough: 0.35 }, 16)]
const cabinet = (): Levels => [join([box([0.9, 1.25, 0.42], [0, 0.68, 0], { color: '#8f9790', rough: 0.6 }), box([0.96, 0.05, 0.48], [0, 1.32, 0], GALVA), box([0.015, 1.1, 0.43], [0, 0.68, 0.003], DARK), box([0.94, 0.08, 0.46], [0, 0.04, 0], STONE)])]
/** Tree pit edge: flush brick. */
const pit = (): Levels => [join([[0, 0.55, 1.2, 0.1], [0, -0.55, 1.2, 0.1], [0.55, 0, 0.1, 1], [-0.55, 0, 0.1, 1]].map(([x, z, w, d]) => box([w, 0.07, d], [x, -0.005, z], { color: '#8d8378', rough: 0.9 })))]
function fountain(): Levels {
  const water: Finish = { color: '#29413f', rough: 0.04, metal: 0.1 }
  return [join([
    lathe([[3.4, 0], [3.4, 0.34], [3.55, 0.42], [3.5, 0.52], [3.1, 0.52], [3.05, 0.1]], [0, 0, 0], STONE, 32), lathe([[3.06, 0.36], [0, 0.36]], [0, 0, 0], water, 24),
    lathe([[0.62, 0.1], [0.62, 0.5], [0.4, 0.62], [0.24, 1.05], [0.34, 1.3], [1.35, 1.52], [1.42, 1.62], [1.3, 1.62], [0.3, 1.5]], [0, 0, 0], IRON, 24), lathe([[1.32, 1.58], [0, 1.58]], [0, 0, 0], water, 20),
    lathe([[0.22, 1.5], [0.16, 2], [0.24, 2.2], [0.72, 2.34], [0.76, 2.42], [0.66, 2.42], [0.16, 2.34], [0.12, 2.7], [0.17, 2.85], [0.1, 3.1], [0.13, 3.25], [0, 3.4]], [0, 0, 0], IRON, 18),
  ])]
}

export const MAKERS = {
  led: () => lamp(false), sodio: () => lamp(true), farola, semaforoA: () => light(true), semaforoB: () => light(false), chapa: nameplate, tacho: bin, contenedor: dumpster, kiosco: newsstand,
  refugio: shelter, parada: stopPole, bolardo: bollard, poste: woodPole, bicis: bikeRack, banco: bench, buzon: mailbox, caja: cabinet, cazuela: pit, fuente: fountain, ...DETAILS,
} satisfies Record<string, Maker>
export type Furniture = keyof typeof MAKERS
/** Meters at which it changes level and at which it disappears. */
export const RANGE: Record<Furniture, [number, number]> = {
  led: [70, 400], sodio: [70, 400], farola: [45, 260], semaforoA: [60, 300], semaforoB: [60, 300], chapa: [90, 90], tacho: [40, 120], contenedor: [55, 260], kiosco: [70, 300],
  refugio: [70, 300], parada: [120, 120], bolardo: [80, 80], poste: [60, 400], bicis: [90, 90], banco: [110, 110], buzon: [140, 140], caja: [140, 140], cazuela: [70, 70], fuente: [300, 300],
  mesa: [80, 80], sombrilla: [130, 130], toldito: [130, 130], maceton: [90, 90], pizarra: [70, 70], parrilla: [80, 80], cajones: [16, 80], florista: [22, 130], bici: [80, 80], mateada: [80, 80], bolsas: [70, 70],
}
