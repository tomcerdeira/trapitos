import { type Rng, pick, seeded } from '../../rules'
import type { Block, City } from '../city'
import { columnsOf } from '../streets/kerb'
import { outlineOf } from '../streets/outline'
import { contorno, manzanaEn } from '../terrain/lugares'
import { CASAS, casasFamosas, farola } from './caminitoCasas'
import { encoger, lados } from './fachada'
import { PELOS, PIEL, TELAS, figura } from './figuras'
import { deUna, type Kit, type P2, type P3, type Pintura, V, pintura } from './kit'
import { GRANITO, HIERRO, MADERA, vidrio } from './paleta'
import { arboleda, copasLejos, dentro } from './parque'
import type { Hito } from './sitios'

const VIVOS = ['#1e63a8', '#e9ab22', '#bf3527', '#2d8354', '#df6f24', '#2a9b96', '#cf5f86', '#7fb0cc', '#e6d9b0', '#7fae3c'].map((c) => pintura(c, 0.85))
const CLARO = pintura('#f3ead2', 0.8)
const CINC = pintura('#b9b6ae', 0.7, 0.3)
const TECHOS = ['#b9b6ae', '#a3a29c', '#9a6a52', '#8a5644', '#c4c1b8', '#7f8a86'].map((c) => pintura(c, 0.75, 0.2))
const FONDOS = ['#b7ab97', '#a08f7c', '#8f9a94', '#c2b7a0', '#9b7560'].map((c) => pintura(c, 0.9))
const PATIO = pintura('#9c8f7a', 1)
const PIEDRA = pintura('#b9b0a2', 1)
const PIEDRA_L = pintura('#8b857b', 1)
const GUIRNALDA = pintura('#fff1cf', 0.4, 0, '#ffbf66', 7)
const TIESTO = pintura('#9a4f33', 0.9)
const HOJA = pintura('#3b5d27', 0.9)
const otro = (rng: Rng, no: Pintura): Pintura => { const p = pick(rng, VIVOS); return p === no ? VIVOS[(VIVOS.indexOf(p) + 3) % VIVOS.length] : p }

interface Casa { w: number; h: number; fondo: number; muro: Pintura; alto: Pintura; marco: Pintura; galeria: boolean; escalera: boolean; techo: Pintura; fondoP: Pintura }

function conventillo(k: Kit, x: number, c: Casa, rng: Rng) {
  const [a, b, piso] = [x - c.w / 2, x + c.w / 2, 3.1]
  k.tramo('chapa', a, b, 0.1, piso, -c.fondo, 0, c.muro, 'XxZ').tramo('chapa', a, b, piso, c.h, -c.fondo, 0, c.alto, 'XxZ').tramo('chapa', a, b, 0.1, c.h, -c.fondo, 0, c.fondoP, 'z')
  for (let i = 0; i < 2; i++) k.caja('liso', x + (i - 0.5) * c.w * 0.5, 1.5 + i * 3, -c.fondo - 0.02, 0.9, 1.3, 0.06, c.marco, 'z')
  k.quad('chapa', [a - 0.15, c.h + 0.55, 0.45], [b + 0.15, c.h + 0.55, 0.45], [b + 0.15, c.h + 0.1, -c.fondo], [a - 0.15, c.h + 0.1, -c.fondo], c.techo)
  k.tramo('chapa', a, b, c.h - 0.02, c.h + 0.5, -0.12, 0, c.alto, 'XxZz').tramo('liso', a - 0.15, b + 0.15, c.h + 0.42, c.h + 0.56, 0.3, 0.5, c.marco)
  k.tramo('liso', a, b, piso - 0.1, piso + 0.1, 0, 0.09, c.marco).tramo('concrete', a, b, 0.1, 0.42, 0, 0.05, GRANITO)
  for (const e of [a + 0.06, b - 0.06]) k.caja('liso', e, c.h / 2, 0.05, 0.14, c.h, 0.12, c.marco)
  const n = Math.max(2, Math.round(c.w / 2.3))
  const puerta = Math.floor(rng() * n)
  for (let i = 0; i < n; i++) {
    const cx = a + (c.w * (i + 0.5)) / n
    if (i === puerta) puertaChapa(k, cx, 0.12, 1.05, 2.35, otro(rng, c.muro), c.marco)
    else ventanaChapa(k, cx, 0.95, 1, 1.45, otro(rng, c.muro), c.marco, rng)
    if (c.galeria) puertaChapa(k, cx, piso + 0.12, 0.95, 2.2, otro(rng, c.alto), c.marco)
    else ventanaChapa(k, cx, piso + 0.8, 0.95, 1.4, otro(rng, c.alto), c.marco, rng)
  }
  if (c.galeria) galeria(k, a, b, piso, c, rng)
  if (c.escalera) escalera(k, a + 0.5, piso, c.marco)
  if (rng() < 0.7) ropaTendida(k, a, b, c.h - 0.5, rng)
}
function puertaChapa(k: Kit, x: number, y: number, w: number, h: number, p: Pintura, m: Pintura) {
  k.caja('liso', x, y + h / 2, 0.05, w, h, 0.06, p, 'XxZY')
  for (const s of [-1, 1]) k.caja('liso', x + s * (w / 2 + 0.06), y + h / 2, 0.07, 0.12, h + 0.12, 0.14, m, 'XxZ')
  k.caja('liso', x, y + h + 0.06, 0.07, w + 0.24, 0.12, 0.14, m)
  for (const q of [0.28, 0.72]) for (const s of [-1, 1]) k.caja('liso', x + s * w * 0.22, y + h * q, 0.09, w * 0.32, h * 0.34, 0.03, m, 'XxZYy')
}
function ventanaChapa(k: Kit, x: number, y: number, w: number, h: number, p: Pintura, m: Pintura, rng: Rng) {
  k.caja('liso', x, y + h / 2, 0.04, w, h, 0.04, vidrio(rng, 0.7), 'Z').caja('liso', x, y + h / 2, 0.07, 0.06, h, 0.05, m, 'XxZ').caja('liso', x, y + h / 2, 0.07, w, 0.05, 0.05, m, 'YyZ')
  for (const s of [-1, 1]) {
    k.caja('liso', x + s * (w / 2 + 0.05), y + h / 2, 0.07, 0.1, h + 0.1, 0.12, m, 'XxZ')
    k.caja('liso', x + s * (w / 2 + 0.36), y + h / 2, 0.06, 0.5, h, 0.06, p, 'XxZY')
    for (let i = 0; i < 6; i++) k.caja('liso', x + s * (w / 2 + 0.36), y + h * ((i + 0.6) / 6.2), 0.1, 0.4, 0.05, 0.03, p, 'ZY')
  }
  k.caja('liso', x, y + h + 0.05, 0.08, w + 0.2, 0.1, 0.14, m).caja('liso', x, y - 0.05, 0.1, w + 0.3, 0.1, 0.2, m)
  if (rng() < 0.5) maceta(k, x, y + 0.02, 0.24, w * 0.8, rng)
}
function maceta(k: Kit, x: number, y: number, z: number, w: number, rng: Rng) {
  k.caja('liso', x, y + 0.1, z, w, 0.2, 0.2, TIESTO)
  const flor = pick(rng, VIVOS)
  for (let i = 0; i < 10; i++) k.con(k.giro(x + (rng() - 0.5) * w, y + 0.26 + rng() * 0.14, z + (rng() - 0.5) * 0.2, rng() * 3, rng() * 3), () => k.caja('liso', 0, 0, 0, 0.14, 0.07, 0.1, i % 3 ? HOJA : flor, 'XZY'))
}
function galeria(k: Kit, a: number, b: number, y: number, c: Casa, rng: Rng) {
  const f = 1.15
  k.tramo('liso', a, b, y - 0.1, y, 0, f, MADERA).tramo('chapa', a, b, c.h - 0.12, c.h - 0.06, 0, f + 0.15, CINC)
  const n = Math.max(2, Math.round((b - a) / 2.2))
  for (let i = 0; i <= n; i++) {
    const x = a + 0.06 + ((b - a - 0.12) * i) / n
    k.caja('liso', x, (y + c.h) / 2, f - 0.05, 0.1, c.h - y, 0.1, c.marco)
    k.barra('liso', V(x, y - 0.7, 0.04), V(x, y - 0.05, f - 0.1), 0.08, c.marco)
  }
  k.tramo('liso', a, b, y + 0.95, y + 1.02, f - 0.1, f, c.marco).tramo('liso', a, b, y + 0.12, y + 0.17, f - 0.08, f - 0.02, c.marco)
  for (let i = 0; i < (b - a) / 0.22; i++) k.caja('liso', a + 0.08 + i * 0.22, y + 0.55, f - 0.05, 0.06, 0.82, 0.03, i % 2 ? c.marco : c.alto, 'XxZ')
  if (rng() < 0.75) personaje(k, a + (b - a) * (0.25 + rng() * 0.5), y, f - 0.42, rng)
}
function personaje(k: Kit, x: number, y: number, z: number, rng: Rng) {
  const mujer = rng() < 0.5
  figura(k, x, y, z, (rng() - 0.5) * 0.8, { torso: pick(rng, TELAS), piernas: TELAS[7], piel: pick(rng, PIEL), pelo: pick(rng, PELOS), pollera: mujer ? pick(rng, VIVOS) : undefined, sombrero: !mujer && rng() < 0.7 ? TELAS[7] : undefined }, { der: rng() < 0.6 ? [0.22, 0.42, 0.18] : [0.02, -0.34, 0.34], izq: [-0.02, -0.36, 0.32] })
}
function escalera(k: Kit, x: number, alto: number, p: Pintura) {
  const n = 15
  for (let i = 0; i < n; i++) k.caja('liso', x + i * 0.25, 0.12 + ((i + 1) * (alto - 0.1)) / n, 1.72, 0.28, 0.05, 0.95, MADERA)
  for (const z of [1.25, 2.19]) k.barra('liso', V(x - 0.1, 0.1, z), V(x + n * 0.25, alto, z), 0.06, p, 0.24).barra('liso', V(x - 0.1, 1.1, z), V(x + n * 0.25, alto + 1, z), 0.06, p)
  for (let i = 0; i <= n; i += 2) k.caja('liso', x + i * 0.25, 0.65 + (i * alto) / n, 2.19, 0.05, 1, 0.05, p, 'XxZz')
  k.tramo('liso', x + n * 0.25 - 0.1, x + n * 0.25 + 1.1, alto - 0.1, alto, 1.1, 2.25, MADERA)
  k.barra('liso', V(x + n * 0.25 + 1, 0.1, 2.15), V(x + n * 0.25 + 1, alto + 1, 2.15), 0.1, p)
}
function ropaTendida(k: Kit, a: number, b: number, y: number, rng: Rng) {
  k.barra('liso', V(a + 0.3, y, 1.5), V(b - 0.3, y, 1.5), 0.02, HIERRO)
  for (let x = a + 0.7; x < b - 0.8; x += 0.75) { const p = pick(rng, TELAS); const h = 0.5 + rng() * 0.4; k.quad('liso', [x, y - h, 1.54], [x + 0.5, y - h, 1.5], [x + 0.5, y, 1.5], [x, y, 1.5], p).quad('liso', [x + 0.5, y - h, 1.49], [x, y - h, 1.53], [x, y, 1.49], [x + 0.5, y, 1.49], p) }
}

const casaDe = (rng: Rng, w: number, fondo: number): Casa => {
  const muro = pick(rng, VIVOS)
  return { w, h: 5.7 + rng() * 1.5, fondo, muro, alto: otro(rng, muro), marco: rng() < 0.5 ? CLARO : otro(rng, muro), galeria: rng() < 0.55, escalera: w > 6.4 && rng() < 0.5, techo: pick(rng, TECHOS), fondoP: pick(rng, FONDOS) }
}
const O = { x: 6523, z: 2703 }
/** The famous corner houses, a little bigger: no tin house goes there. */
const TOMADO = [...CASAS, [[6547, 2719], [6581, 2722], [6573, 2725.7]] as const].map((c) => encoger(c.map(([x, z]): P2 => [x - O.x, z - O.z]), -1.2))
/** Stone floor over the sidewalk, from the walls to the real kerb. It goes down with the kerb at the ramps. */
function empedrado(k: Kit, city: City, b: Block, fino: boolean) {
  const o = outlineOf(city, b)
  const [dx, dz] = [b.cx - O.x, b.cz - O.z]
  const linea = o.sides.flatMap((_, i) => columnsOf(o, i))
  linea.forEach((p, i) => {
    const q = linea[(i + 1) % linea.length]
    const borde = (c: typeof p): P3 => [dx + c.x + c.nx * (c.walk - 0.22), 0.165 - c.low * 0.13, dz + c.z + c.nz * (c.walk - 0.22)]
    k.quad(fino ? 'cobble' : 'liso', borde(q), borde(p), [dx + p.x, 0.165, dz + p.z], [dx + q.x, 0.165, dz + q.z], fino ? PIEDRA : PIEDRA_L)
  })
}
const FAROLAS: readonly P2[] = [[-22, -1.5], [-3, 6], [13, 10.5], [28, 13.5], [45, 10.3], [58, 12.5]]
/** The lamp posts stop the player and the cars. */
export const solidosDeCaminito = () => FAROLAS.map(([x, z]) => ({ x: O.x + x, z: O.z + z, heading: 0, halfLen: 0.18, halfWidth: 0.18 }))

function* borde(k: Kit, pts: readonly P2[], fondo: number, semilla: number, dibujar: (k: Kit, x: number, c: Casa, rng: Rng) => void): Generator<void> {
  const rng = seeded(semilla)
  for (const l of lados(pts)) {
    if (l.largo < 4.5) continue
    const n = Math.max(1, Math.round(l.largo / 7))
    for (let i = 0; i < n; i++) {
      const c = casaDe(rng, l.largo / n - 0.04, Math.min(fondo, 9))
      const x = -l.largo / 2 + (l.largo * (i + 0.5)) / n
      const [mx, mz] = [l.x + Math.cos(l.giro) * x - Math.sin(l.giro) * 2, l.z - Math.sin(l.giro) * x - Math.cos(l.giro) * 2]
      if (TOMADO.some((t) => dentro(mx, mz, t))) continue
      k.en(l.x, 0, l.z, l.giro, () => dibujar(k, x, c, rng))
      yield
    }
  }
}

function tablado(k: Kit) {
  k.caja('liso', 0, 0.36, 0, 5, 0.12, 3.6, MADERA)
  for (let i = 0; i < 25; i++) k.caja('liso', -2.45 + i * 0.204, 0.425, 0, 0.19, 0.01, 3.56, i % 2 ? pintura('#5d3c24', 0.6) : MADERA, 'Y')
  k.caja('liso', 0, 0.2, 1.8, 5, 0.3, 0.05, VIVOS[2]).caja('chapa', 0, 1.7, -1.8, 5, 2.6, 0.08, VIVOS[0])
  k.caja('liso', 0, 3.05, -1.75, 5.3, 0.2, 0.2, VIVOS[1])
  const negro = TELAS[7]
  figura(k, -0.2, 0.43, 0.15, 1.35, { torso: negro, piernas: negro, piel: PIEL[2], pelo: PELOS[0], sombrero: negro }, { izq: [0.05, -0.1, 0.5], der: [0.02, -0.28, 0.42], paso: 0.24 })
  figura(k, 0.32, 0.43, 0.24, -1.85, { torso: VIVOS[2], piernas: negro, piel: PIEL[0], pelo: PELOS[1], pollera: VIVOS[2] }, { izq: [0.02, 0.02, 0.4], der: [0.04, -0.1, 0.46], paso: -0.3, inclina: 0.08 })
  k.caja('liso', 1.7, 0.68, -0.9, 0.44, 0.06, 0.44, MADERA)
  figura(k, 1.7, 0.43, -1.2, 0, { torso: TELAS[5], piernas: negro, piel: PIEL[1], pelo: PELOS[3] }, { izq: [0.05, -0.34, 0.36], der: [-0.05, -0.34, 0.36] })
  k.caja('liso', 1.7, 1.45, -0.8, 0.5, 0.26, 0.22, VIVOS[2])
}
function guirnalda(k: Kit, a: P2, b: P2, y: number) {
  const n = 22
  const at = (i: number) => V(a[0] + ((b[0] - a[0]) * i) / n, y - Math.sin((i / n) * Math.PI) * 0.8, a[1] + ((b[1] - a[1]) * i) / n)
  for (let i = 0; i < n; i++) { k.barra('liso', at(i), at(i + 1), 0.015, HIERRO); const p = at(i + 0.5); k.caja('liso', p.x, p.y - 0.08, p.z, 0.075, 0.1, 0.075, GUIRNALDA) }
}

function fondos(k: Kit, p: P2[], semilla: number, fino: boolean) {
  const rng = seeded(semilla)
  const centro = encoger(p, 12)
  const [xs, zs] = [centro.map((q) => q[0]), centro.map((q) => q[1])]
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]
  const puestos: [number, number, number][] = []
  for (let i = 0; i < 400 && puestos.length < 26; i++) {
    const [x, z] = [x0 + rng() * (x1 - x0), z0 + rng() * (z1 - z0)]
    if (!dentro(x, z, centro) || puestos.some(([a, b]) => Math.hypot(a - x, b - z) < 8.5)) continue
    puestos.push([x, z, 5])
    const [w, d, h] = [4 + rng() * 3.5, 3.4 + rng() * 2.6, rng() < 0.25 ? 5.4 : 2.7]
    k.en(x, 0.18, z, rng() < 0.5 ? 0.4 : 0.4 + Math.PI / 2, () => {
      if (rng() < 0.3) { for (const s of [-3, 3]) k.barra('liso', V(s, 0, 0), V(s, 2.1, 0), 0.08, HIERRO); for (let j = -2; j < 3; j++) k.caja('liso', j * 1.1, 1.65, 0, 0.8, 0.8, 0.03, pick(rng, VIVOS)); return }
      k.caja('liso', 0, h / 2, 0, w, h, d, pick(rng, [...FONDOS, ...VIVOS]), 'XxZz').caja('liso', 0, h + 0.06, 0, w + 0.4, 0.12, d + 0.4, pick(rng, TECHOS))
    })
  }
  if (fino) arboleda(k, centro, 9, puestos, ['tipa', 'platano'], rng, [6, 9])
  else copasLejos(k, centro, 9, puestos, rng)
}

export function caminito(city: City): Hito {
  const [sur, norte] = [manzanaEn(city, -58.36288, -34.63942), manzanaEn(city, -58.36257, -34.63921)]
  const o = O
  const local = (b: typeof sur): P2[] => contorno(b).map(([x, z]) => [x - o.x, z - o.z])
  const [ps, pn] = [local(sur), local(norte)]
  return {
    id: 'caminito', x: o.x, z: o.z, giro: 0, radio: 70, cercania: 0.35, manzanas: [sur, norte],
    luces: [[-28, -7], [-8, 2], [14, 12], [38, 14], [62, 14]].map(([x, z]) => ({ x: o.x + x, z: o.z + z, radius: 15, color: '#ffb861', power: 0.9 })),
    lejos(k) {
      empedrado(k, city, sur, false)
      empedrado(k, city, norte, false)
      deUna(casasFamosas(k, o, false))
      for (const [x, z] of FAROLAS) farola(k, x, z, false)
      for (const [p, s] of [[ps, 1880], [pn, 1959]] as const) {
        k.piso('liso', encoger(p, 4), 0.18, PATIO)
        fondos(k, p, s, false)
        deUna(borde(k, p, 9, s, (q, x, c) => q.tramo('liso', x - c.w / 2, x + c.w / 2, 0.1, 3.1, -c.fondo, 0, c.muro, 'XxZ').tramo('liso', x - c.w / 2, x + c.w / 2, 3.1, c.h, -c.fondo, 0, c.alto, 'XxZ').tramo('liso', x - c.w / 2, x + c.w / 2, 0.1, c.h, -c.fondo, 0, c.fondoP, 'z').quad('liso', [x - c.w / 2, c.h + 0.5, 0.4], [x + c.w / 2, c.h + 0.5, 0.4], [x + c.w / 2, c.h, -c.fondo], [x - c.w / 2, c.h, -c.fondo], c.techo)))
      }
    },
    *cerca(k) {
      empedrado(k, city, sur, true)
      empedrado(k, city, norte, true)
      yield* casasFamosas(k, o, true)
      for (const [x, z] of FAROLAS) farola(k, x, z, true)
      for (const [p, s] of [[ps, 1880], [pn, 1959]] as const) { k.piso('tiles', encoger(p, 4), 0.18, PATIO); yield* borde(k, p, 9, s, conventillo); fondos(k, p, s, true); yield }
      k.en(68, 0, 13, -0.5, () => tablado(k))
      yield
      for (const [a, b] of [[[-31, -13], [-30, -3]], [[-14, -7], [-12, 4]], [[2, 7], [6, 14]], [[20, 8], [22, 16]], [[40, 10], [42, 18]], [[58, 10], [60, 19]]] as [P2, P2][]) guirnalda(k, a, b, 5.4)
      yield
    },
  }
}
