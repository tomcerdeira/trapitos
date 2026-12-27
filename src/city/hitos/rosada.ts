import * as THREE from 'three'
import type { Rng } from '../../rules'
import { seeded } from '../../rules'
import type { City } from '../city'
import { anillo, bulto, dentillos, estatua, hiladas, iluminar, manzanaRecta, pilastra, tejadillo, urna, vano } from './clasico'
import { arqueria, balaustrada, columna, cornisa } from './fachada'
import { deUna, type Kit, type P2, V, pintura } from './kit'
import { BALDOSA, GRANITO, HIERRO_VERDE, PASTO } from './paleta'
import { type Bandera, banderaQuieta } from './plaza'
import { type Hito, alMundo } from './sitios'

const MURO = pintura('#f2a18f', 1)
const ROSA = pintura('#be8073', 0.9)
const ROSA_L = pintura('#cc9184', 0.85)
const ROSA_O = pintura('#a9685a', 1)
const LLAGA = pintura('#9c5f50', 1)
const COBRE = pintura('#7f9380', 0.75, 0.1)
const COBRE_O = pintura('#66796a', 0.8, 0.1)
const TERRAZA = pintura('#a08276', 0.95)
const TEJA = pintura('#90503a', 0.95)
const TERRACOTA = pintura('#8f6656', 1)
const BLANCA = pintura('#e9e7e1', 0.55)
const ROBLE = pintura('#8a5526', 0.55)
const ROBLE_O = pintura('#63391a', 0.6)
const PERSIANA = pintura('#aeb8bd', 0.6, 0, '#ffcf98', 0.35)
const VIDRIOS = [PERSIANA, PERSIANA, pintura('#1c2226', 0.08, 0, '#ffc277', 1), pintura('#171c20', 0.08)]
const [HW, ZF] = [60.8, 36.4]
const [P1, H1, A1] = [7.6, 16.4, 19]
const FONDO = ZF - 10
const TECHO = 19.6
const LOGIAS: readonly P2[] = [[-52, -33], [-18, -2.5]]
const ALA: P2 = [34.5, 47.4]
const PABELLONES: readonly P2[] = [[-25.5, 7.5], [54.1, 6.7]]
const [CX, CW, ZC, HC] = [16, 18.5, ZF + 1.2, 25]
const [LUZ_ARCO, ARRANQUE, HONDO] = [7.2, 9, 7]
const LUZ = '#ffb48e'
/** Courtyards and tile roofs behind the front, as x0, x1, z0, z1. */
const PATIOS: readonly (readonly [number, number, number, number])[] = [[-26, -8, -14.7, 9.5], [31, 54, 4.3, 15.6], [41, 56, -20, -9.5]]
const TEJADOS: readonly (readonly [number, number, number, number])[] = [
  [-57, -29, -33, -15], [-25, -6, -27, -17], [-5, 27, -27, -13], [-5, 27, -10, 4], [-5, 27, 7, 18], [30, 38.5, -33, 1.5], [41, 57, -33, -23], [41, 57, -7, 1.5], [-51, -8, 12, 18], [30, 57, 17.5, 22],
]
const HELIPUERTO = { x0: -57, x1: -31, z0: -12, z1: 9.5, y: 22.4 }

const vidrio = (rng: Rng) => VIDRIOS[Math.floor(rng() * VIDRIOS.length)]

const nivel = (hx: number, hz: number, alto: number, i: number, n: number): [number, number, number] => { const t = (i / n) * 0.43 * Math.PI; const c = Math.cos(t); return [hx * c, hz * c, alto * Math.sin(t)] }
function domo(k: Kit, x: number, z: number, y: number, hx: number, hz: number, alto: number, fino: boolean) {
  const n = fino ? 7 : 6
  for (let q = 0; q < 4; q++) k.en(x, y, z, (q * Math.PI) / 2, () => {
    const [a, b] = q % 2 ? [hz, hx] : [hx, hz]
    for (let i = 0; i < n; i++) {
      const [[a0, b0, y0], [a1, b1, y1]] = [nivel(a, b, alto, i, n), nivel(a, b, alto, i + 1, n)]
      k.quad('liso', [-a0, y0, b0], [a0, y0, b0], [a1, y1, b1], [-a1, y1, b1], COBRE)
      if (fino) for (let j = 0; j <= 10; j++) { const s = -1 + j / 5; k.barra('liso', V(s * a0, y0, b0 + 0.02), V(s * a1, y1, b1 + 0.02), j % 10 ? 0.07 : 0.22, COBRE_O) }
    }
    if (fino) for (const s of [-1, 1]) buhardilla(k, s * a * 0.42, alto * 0.44, b * 0.86)
  })
  const [a, b, h] = nivel(hx, hz, alto, n, n)
  k.caja('liso', x, y + h + 0.15, z, a * 2 + 0.5, 0.5, b * 2 + 0.5, COBRE_O).caja('liso', x, y + h + 0.75, z, a * 1.6, 0.8, b * 1.6, COBRE).caja('liso', x, y + h + 1.2, z, a * 1.8, 0.16, b * 1.8, COBRE_O)
}
function buhardilla(k: Kit, x: number, y: number, z: number) {
  k.caja('liso', x, y, z - 0.3, 1.1, 1.05, 1.5, COBRE_O, 'XxZ').caja('liso', x, y - 0.05, z + 0.46, 0.7, 0.65, 0.02, VIDRIOS[3], 'Z').caja('liso', x, y + 0.6, z - 0.25, 1.4, 0.16, 1.7, COBRE)
}

function mansarda(k: Kit, x0: number, x1: number, fino: boolean) {
  const [y0, y1, z0, z1] = [H1 + 0.7, 22, ZF - 0.5, ZF - 4]
  k.quad('liso', [x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1], COBRE).quad('liso', [x0, y1, z1], [x1, y1, z1], [x1, y1, FONDO], [x0, y1, FONDO], COBRE_O)
  k.quad('liso', [x1, y0, FONDO], [x0, y0, FONDO], [x0, y1, FONDO], [x1, y1, FONDO], ROSA)
  if (!fino) return
  const n = Math.round((x1 - x0) / 0.72)
  for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; k.barra('liso', V(x, y0, z0 + 0.03), V(x, y1, z1 + 0.03), 0.07, COBRE_O) }
  k.caja('liso', (x0 + x1) / 2, y1 + 0.05, z1, x1 - x0, 0.22, 0.4, COBRE_O)
  const m = Math.round((x1 - x0) / 5)
  for (let i = 0; i < m; i++) buhardilla(k, x0 + ((x1 - x0) * (i + 0.5)) / m, 19.2, ZF - 1.9)
}

const rect = (x0: number, x1: number, z0: number, z1: number): P2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
function cubierta(k: Kit) {
  k.piso('liso', rect(-HW, HW, -ZF, FONDO), TECHO, TERRACOTA, PATIOS.map((p) => rect(...p)))
  for (const [x0, x1, z0, z1] of PATIOS) {
    k.prisma('liso', rect(x0, x1, z0, z1).reverse(), 0.2, TECHO, ROSA, null).piso('liso', rect(x0, x1, z0, z1), 0.25, BALDOSA)
    for (const y of [2, 8, 14]) for (let x = x0 + 2; x < x1 - 1; x += 3.2) k.caja('liso', x, y + 1.6, z0 + 0.03, 1.4, 3.2, 0.04, VIDRIOS[3], 'Z').caja('liso', x, y + 1.6, z1 - 0.03, 1.4, 3.2, 0.04, VIDRIOS[3], 'z')
  }
  for (const [x0, x1, z0, z1] of TEJADOS) {
    const [y0, r] = [TECHO + 0.5, Math.min(x1 - x0, z1 - z0) / 2]
    const largo = x1 - x0 > z1 - z0
    const [p, q]: [number, number, number][] = largo ? [[x0 + r, y0 + r * 0.42, (z0 + z1) / 2], [x1 - r, y0 + r * 0.42, (z0 + z1) / 2]] : [[(x0 + x1) / 2, y0 + r * 0.42, z0 + r], [(x0 + x1) / 2, y0 + r * 0.42, z1 - r]]
    const [a, b, c, d]: [number, number, number][] = [[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]]
    k.tramo('liso', x0 + 0.3, x1 - 0.3, TECHO, y0, z0 + 0.3, z1 - 0.3, ROSA, 'XxZz')
    if (largo) k.quad('liso', a, b, q, p, TEJA).quad('liso', c, d, p, q, TEJA).quad('liso', b, c, q, q, TEJA).quad('liso', d, a, p, p, TEJA)
    else k.quad('liso', b, c, p, q, TEJA).quad('liso', d, a, q, p, TEJA).quad('liso', a, b, q, q, TEJA).quad('liso', c, d, p, p, TEJA)
    k.barra('liso', V(...p), V(...q), 0.3, ROSA_O)
  }
  const { x0, x1, z0, z1, y } = HELIPUERTO
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2]
  k.tramo('liso', x0, x1, TECHO, y, z0, z1, GRANITO, 'XxZzY').torno('liso', [[8.4, 0], [7.8, 0]], cx, y + 0.03, cz, BLANCA, 36)
  for (const s of [-1, 1]) k.caja('liso', cx + s * 1.7, y + 0.03, cz, 0.7, 0.02, 6, BLANCA, 'Y')
  k.caja('liso', cx, y + 0.03, cz, 3, 0.02, 0.7, BLANCA, 'Y')
}

function masa(k: Kit, clave: 'concrete' | 'liso') {
  const muro = clave === 'liso' ? ROSA : MURO
  k.tramo(clave, -HW, HW, 0.1, TECHO, -ZF, FONDO, muro, 'XxZz')
  for (const [a, b] of [[-HW, CX - LUZ_ARCO / 2], [CX + LUZ_ARCO / 2, HW]]) k.tramo(clave, a, b, 0.1, P1, FONDO, ZF, muro, 'XxZ')
  for (const [a, b] of [[-HW, CX - CW], [CX + CW, HW]]) k.tramo('liso', a, b, P1 - 0.05, P1, FONDO, ZF, TERRAZA, 'Y')
  for (const [a, b, z] of [[-HW, -52, ZF], ...LOGIAS.map(([a, b]) => [a, b, ZF - 3]), [-33, -18, ZF], [ALA[0], HW, ZF]]) k.tramo(clave, a, b, P1, H1, FONDO, z, muro, 'XxZ').tramo('liso', a, b, H1 - 0.05, H1 + 0.05, FONDO, ZF, TERRAZA, 'Y')
  k.tramo(clave, -HW, -53, H1, 21.6, FONDO - 8, ZF - 1, muro, 'XxZz').tramo('liso', -HW - 0.4, -52.6, 21.6, 22.3, FONDO - 8.4, ZF - 0.6, ROSA)
  for (const [c, r] of PABELLONES) {
    k.tramo(clave, c - r, c + r, 0.1, A1, ZF - 2, ZF + 1, muro, 'XxZ').tramo(clave, c - r, c + r, H1, A1, ZF - 13.6, ZF - 2, muro, 'XxZz').tramo('liso', c - r, c + r, A1 - 0.02, A1 + 0.02, ZF - 13.6, ZF + 1, TERRAZA, 'Y')
  }
  k.tramo(clave, CX - CW, CX + CW, 16.2, HC, ZF - 17, ZC - 2, muro, 'XxZz').tramo('liso', CX - CW, CX + CW, HC - 0.02, HC, ZF - 17, ZC, TERRAZA, 'Y')
  cubierta(k)
}

function* techos(k: Kit, fino: boolean): Generator<void> {
  for (const [c, r] of PABELLONES) { domo(k, c, ZF - 6.2, A1, r - 1, 6.2, 8.2, fino); yield }
  for (const [a, b] of [...LOGIAS, ALA]) mansarda(k, a, b, fino)
  yield
}

function ventanal(k: Kit, x: number, y: number, z: number, w: number, h: number, rng: Rng, g = 0.24) {
  const [r, v, o, seg] = [w / 2, vidrio(rng), k.malla('liso'), 8]
  const alto = h - r
  k.quad('liso', [x - r, y, z + 0.02], [x + r, y, z + 0.02], [x + r, y + alto, z + 0.02], [x - r, y + alto, z + 0.02], v)
  const base = o.nv
  k.vert(o, x, y + alto, z + 0.02, 0, 0, 1, 0, 0, v)
  for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI; k.vert(o, x + Math.cos(a) * r, y + alto + Math.sin(a) * r, z + 0.02, 0, 0, 1, 0, 0, v); if (i) o.tri(base, base + i, base + i + 1) }
  anillo(k, x, y + alto, z, r, r + g, 0.22, ROSA_L, seg)
  for (const s of [-1, 1]) k.caja('liso', x + s * (r + g / 2), y + alto / 2, z + 0.11, g, alto, 0.22, ROSA_L, 'XxZ')
  k.caja('liso', x, y + h / 2, z + 0.05, 0.1, h, 0.05, BLANCA, 'XxZ').caja('liso', x, y + alto, z + 0.05, w, 0.09, 0.05, BLANCA, 'ZYy').caja('liso', x, y - 0.1, z + 0.16, w + g * 2.6, 0.2, 0.32, ROSA_L, 'XxZYy')
}
const pareja = (k: Kit, x: number, y: number, z: number, h: number, rng: Rng) => { for (const s of [-1, 1]) ventanal(k, x + s * 0.78, y, z, 1.12, h, rng, 0.2); anillo(k, x, y + h - 0.9, z, 1.72, 2, 0.16, ROSA_L, 10, Math.PI * 0.14, Math.PI * 0.86) }

function arcada(k: Kit, x0: number, x1: number, n: number, pie: number, y: number, tope: number, z: number, luz: number, grueso: number, r: number) {
  const [w, r0] = [(x1 - x0) / n, luz / 2]
  const s = new THREE.Shape().moveTo(x0, 0)
  for (let i = 0; i < n; i++) { const c = x0 + w * (i + 0.5); s.lineTo(c - r0, 0).absarc(c, 0, r0, Math.PI, 0, true); anillo(k, c, y, z, r0, r0 + 0.16, 0.08, ROSA_L, 10) }
  s.lineTo(x1, 0).lineTo(x1, tope - y).lineTo(x0, tope - y).closePath()
  k.recorte('concrete', s, grueso, 0, y, z - grueso, MURO)
  for (let i = 0; i <= n; i++) columna(k, x0 + w * i, pie, z - grueso / 2, r, y - pie, ROSA_L, 9)
}

function* logia(k: Kit, x0: number, x1: number, rng: Rng): Generator<void> {
  const n = Math.round((x1 - x0) / 2.85)
  const w = (x1 - x0) / n
  arcada(k, x0 + 0.3, x1 - 0.3, n, 9.1, 12.75, H1, ZF, w - 0.62, 0.55, 0.19)
  yield
  k.tramo('liso', x0, x1, P1, P1 + 0.3, ZF - 0.6, ZF + 0.12, ROSA_L).tramo('liso', x0, x1, 8.95, 9.12, ZF - 0.55, ZF + 0.05, ROSA_L).tramo('liso', x0, x1, P1 + 0.3, 8.95, ZF - 0.4, ZF - 0.2, ROSA, 'Zz')
  for (let x = x0 + 0.3; x < x1 - 0.4; x += 0.6) for (const s of [-1, 1]) k.barra('liso', V(x + 0.3 - s * 0.27, 8, ZF - 0.18), V(x + 0.3 + s * 0.27, 8.9, ZF - 0.18), 0.1, ROSA_L)
  yield
  for (let i = 0; i < n; i++) if (i % 2 === 0) vano(k, x0 + w * (i + 0.5), P1 + 0.1, ZF - 3, 1.5, 4.6, { hoja: BLANCA, piedra: ROSA_L, vidrio: vidrio(rng), marco: 0.2 })
  yield
}

function* corrida(k: Kit, x0: number, x1: number, z: number): Generator<void> {
  k.tramo('liso', x0, x1, 0.1, 1.1, z, z + 0.16, ROSA_L, 'ZY')
  hiladas(k, x0, x1, 1.6, P1 - 1, z, LLAGA, 0.7)
  cornisa(k, x0, x1, P1 - 0.7, z, 0.35, 0.7, ROSA)
  cornisa(k, x0, x1, H1 - 1, z, 0.9, 1.1, ROSA)
  dentillos(k, x0, x1, H1 - 1.2, z, ROSA_L, 0.55, 0.24)
  k.tramo('liso', x0, x1, H1, H1 + 0.7, z - 0.5, z, ROSA)
  yield
}

function* pabellon(k: Kit, c: number, r: number): Generator<void> {
  const z = ZF + 1
  const paso = r * 0.46
  yield* corrida(k, c - r, c + r, z)
  k.tramo('liso', c - r, c + r, H1 + 0.7, H1 + 0.8, z - 0.5, z, ROSA, 'Y')
  for (const i of [-1, 0, 1]) {
    vano(k, c + i * paso, 1.15, z, 2.1, 4.9, { hoja: ROBLE_O, vidrio: ROBLE, piedra: ROSA_L, puerta: true })
    vano(k, c + i * paso, 8.6, z, 2, 5.6, { arco: true, hoja: BLANCA, piedra: ROSA_L, vidrio: PERSIANA, corona: 'clave' })
  }
  yield
  for (let i = 0; i < 6; i++) k.tramo('concrete', c - paso - 1.8, c + paso + 1.8, 0.12, 1.15 - i * 0.17, z + 0.05 + i * 0.28, z + 0.33 + i * 0.28, GRANITO, 'XxZY')
  k.tramo('liso', c - paso - 2, c + paso + 2, P1 - 0.15, P1 + 0.2, z, z + 1.3, ROSA_L); balaustrada(k, c - paso - 1.9, c + paso + 1.9, P1 + 0.2, z + 1.12, ROSA_L, 1)
  for (const s of [-1, 1]) for (const d of [r - 0.45, r - 1.35]) {
    pilastra(k, c + s * d, P1 + 0.1, z, 0.62, H1 - 1.2 - P1, ROSA_L); k.caja('liso', c + s * d, 4, z + 0.1, 0.8, 5.8, 0.2, ROSA_L, 'XxZ')
  }
  yield
  cornisa(k, c - r, c + r, A1 - 0.7, z, 0.7, 0.8, ROSA); dentillos(k, c - r, c + r, A1 - 0.9, z, ROSA_L, 0.6, 0.24)
  for (const s of [-1, 1]) { k.caja('liso', c + s * (r - 0.9), 17.6, z + 0.12, 1.5, 1.7, 0.24, ROSA_L, 'XxZYy'); anillo(k, c + s * (r - 0.9), 17.6, z + 0.24, 0.32, 0.52, 0.08, ROSA, 12, 0, Math.PI * 2); urna(k, c + s * (r - 0.9), A1 + 0.1, z - 0.6, 2.3, ROSA_L) }
  k.caja('liso', c, 17.6, z + 0.06, r * 2 - 4.4, 1.2, 0.12, ROSA_L, 'XxZYy')
  tejadillo(k, c, A1 + 0.1, z - 0.5, r * 2 - 3, 2.1, 1, ROSA_L, ROSA)
  k.caja('liso', c, 20.2, z - 0.4, 3.2, 1.8, 1.6, ROSA).recorte('liso', new THREE.Shape().absarc(0, 0, 1.6, 0, Math.PI, false), 1.6, c, 21.1, z - 1.2, ROSA)
  anillo(k, c, 21.1, z + 0.4, 1.25, 1.75, 0.22, ROSA_L, 14); anillo(k, c, 21, z + 0.4, 0.72, 0.95, 0.14, ROSA_L, 16, 0, Math.PI * 2)
  k.con(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(c, 21, z + 0.42), () => k.torno('liso', [[0.72, 0], [0.001, 0.02]], 0, 0, 0, VIDRIOS[3], 16))
  for (const a of [0, Math.PI / 2]) k.barra('liso', V(c - Math.cos(a) * 0.7, 21 - Math.sin(a) * 0.7, z + 0.46), V(c + Math.cos(a) * 0.7, 21 + Math.sin(a) * 0.7, z + 0.46), 0.08, BLANCA)
  urna(k, c, 22.8, z - 0.3, 1.1, ROSA_L)
  yield
}

function* centro(k: Kit, rng: Rng): Generator<void> {
  const [r, w] = [LUZ_ARCO / 2, 4.8]
  for (const s of [-1, 1]) k.tramo('concrete', s > 0 ? w : -CW, s > 0 ? CW : -w, 0.1, 16.2, ZF - 1, ZC, MURO, 'XxZ')
  arqueria(k, 'concrete', 0, 0.1, ZC, 1, w * 2, 16.1, LUZ_ARCO, 1.2, MURO, ARRANQUE - 0.1)
  const [z0, z1] = [ZC - HONDO, ZC - 1]
  const at = (i: number, q: number, z: number): [number, number, number] => { const a = (i / 14) * Math.PI; return [Math.cos(a) * q, ARRANQUE + Math.sin(a) * q, z] }
  for (let i = 0; i < 14; i++) {
    k.quad('liso', at(i, r, z0), at(i, r, z1), at(i + 1, r, z1), at(i + 1, r, z0), ROSA_O)
    k.barra('liso', V(...at(i, r - 0.05, z0)), V(...at(i, r - 0.05, z1)), 0.16, ROSA)
    for (let j = 0; j <= 5; j++) { const z = z0 + ((z1 - z0) * j) / 5; k.barra('liso', V(...at(i, r - 0.05, z)), V(...at(i + 1, r - 0.05, z)), 0.16, ROSA) }
  }
  for (const s of [-1, 1]) {
    k.quad('liso', [s * r, 0.1, s > 0 ? z1 : z0], [s * r, 0.1, s > 0 ? z0 : z1], [s * r, ARRANQUE, s > 0 ? z0 : z1], [s * r, ARRANQUE, s > 0 ? z1 : z0], ROSA)
    k.tramo('liso', s > 0 ? r - 0.25 : -r, s > 0 ? r : 0.25 - r, ARRANQUE - 0.5, ARRANQUE, z0, ZC + 0.1, ROSA_L)
    for (const z of [z0 + 1.2, z0 + 3.6]) k.caja('liso', s * (r - 0.1), ARRANQUE / 2, z, 0.2, ARRANQUE - 0.6, 0.7, ROSA_L, 'XxZz')
  }
  yield
  k.quad('concrete', [-r, 0.1, z0], [r, 0.1, z0], [r, ARRANQUE + r, z0], [-r, ARRANQUE + r, z0], MURO)
  vano(k, 0, 0.9, z0, 2.9, 6, { arco: true, hoja: ROBLE_O, vidrio: VIDRIOS[2], piedra: ROSA_L, puerta: true, corona: 'clave' })
  k.tramo('liso', -r, r, P1, P1 + 0.35, z0, z0 + 0.4, ROSA_L); vano(k, 0, 8.4, z0, 2.6, 3.4, { arco: true, hoja: BLANCA, vidrio: VIDRIOS[2], piedra: ROSA_L })
  for (let i = 0; i < 4; i++) k.tramo('concrete', -r, r, 0.12, 0.9 - i * 0.2, z0 + i * 0.32, z0 + 0.32 + i * 0.32, GRANITO, 'ZY')
  anillo(k, 0, ARRANQUE, ZC, r, r + 0.75, 0.22, ROSA_L, 22); anillo(k, 0, ARRANQUE, ZC, r + 0.75, r + 0.95, 0.36, ROSA, 22)
  k.caja('liso', 0, ARRANQUE + r + 0.55, ZC + 0.35, 0.9, 1.6, 0.7, ROSA_L)
  for (const s of [-1, 1]) { bulto(k, s * 3.4, 13.6, ZC + 0.12, 0.35, 0.8, 0.25, ROSA_L, s * 0.7); bulto(k, s * 2.2, 14.1, ZC + 0.12, 0.9, 0.3, 0.2, ROSA_L, -s * 0.3) }
  yield
  for (const s of [-1, 1]) {
    const [a, b] = s > 0 ? [w - 0.4, CW] : [-CW, 0.4 - w]
    k.tramo('liso', a, b, 0.1, 1.2, ZC, ZC + 0.2, ROSA_L, 'XxZY'); hiladas(k, a, b, 1.6, P1 - 1, ZC, LLAGA, 0.7)
    cornisa(k, a, b, P1 - 0.8, ZC + 0.6, 0.35, 0.9, ROSA); k.tramo('liso', a, b, P1 - 0.8, P1 + 0.1, ZC, ZC + 0.6, ROSA)
    for (const d of [5.4, 6.55, 9.35, 10.5]) {
      k.caja('liso', s * d, 0.75, ZC + 0.6, 1, 1.3, 1, ROSA_L, 'XxZY'); columna(k, s * d, 1.4, ZC + 0.6, 0.36, P1 - 2.2, ROSA_L, 12)
      k.caja('liso', s * d, 3, ZC + 0.6, 0.92, 0.2, 0.92, ROSA)
      k.caja('liso', s * d, P1 + 0.65, ZC + 0.6, 0.95, 1.1, 0.95, ROSA_L, 'XxZY'); columna(k, s * d, P1 + 1.2, ZC + 0.6, 0.34, 15.1 - P1 - 1.2, ROSA_L, 12)
    }
    yield
    for (const [x, q] of [[7.95, 1.35], [14.4, 2.1]]) {
      ventanal(k, s * x, 1.6, ZC, q, 4.7, rng); vano(k, s * x, 9, ZC, q, 5, { arco: true, hoja: BLANCA, piedra: ROSA_L, vidrio: PERSIANA, corona: 'clave' })
      balaustrada(k, s * x - q / 2 - 0.4, s * x + q / 2 + 0.4, P1 + 0.15, ZC + 0.5, ROSA_L, 0.95)
    }
    for (const d of [12.1, 16.7, 18]) { pilastra(k, s * d, P1 + 0.1, ZC, 0.66, 15.2 - P1 - 0.1, ROSA_L); pilastra(k, s * d, 16.6, ZC, 0.6, 6.8, ROSA_L) }
    yield
  }
  cornisa(k, -CW, CW, 15.1, ZC + 0.65, 0.6, 1.2, ROSA); k.tramo('liso', -CW, CW, 15.1, 16.2, ZC, ZC + 0.65, ROSA, 'Xxy'); dentillos(k, -CW, CW, 14.95, ZC + 0.6, ROSA_L, 0.6, 0.26)
  for (const [a, b] of [[-CW, -15.9], [-10.7, -5.4], [5.4, 10.7], [15.9, CW]]) k.tramo('concrete', a, b, 16.2, HC, ZC - 2, ZC, MURO, 'XxZ')
  for (const [a, b, n] of [[-15.9, -10.7, 3], [-5.4, 5.4, 5], [10.7, 15.9, 3]]) {
    k.tramo('liso', a, b, 16.2, 17.5, ZC - 0.6, ZC, ROSA)
    arcada(k, a, b, n, 17.5, 20.7, HC, ZC, (b - a) / n - 0.5, 0.6, 0.2)
    for (let i = 0; i < n; i++) ventanal(k, a + ((b - a) * (i + 0.5)) / n, 17.6, ZC - 2, 1, 3.4, rng, 0.14)
    yield
  }
  for (const s of [-1, 1]) {
    anillo(k, s * 8.05, 20.6, ZC, 1, 1.3, 0.24, ROSA_L, 12); k.caja('liso', s * 8.05, 19.2, ZC + 0.02, 2, 2.9, 0.04, ROSA_O, 'Z').caja('liso', s * 8.05, 17.2, ZC + 0.4, 1.7, 1.1, 0.8, ROSA_L)
    estatua(k, s * 8.05, 17.7, ZC + 0.4, 3, ROSA_L, s)
    for (const d of [5.9, 10.2]) pilastra(k, s * d, 16.6, ZC, 0.55, 6.8, ROSA_L)
    k.recorte('liso', new THREE.Shape().moveTo(-2.6, 0).absellipse(0, 0, 2.6, 1.1, Math.PI, 0, true).closePath(), 0.9, s * 8.05, HC, ZC - 0.5, ROSA_L); urna(k, s * 8.05, HC + 1, ZC - 0.1, 1.2, ROSA_L)
    balaustrada(k, s > 0 ? 10.8 : -CW, s > 0 ? CW : -10.8, HC, ZC - 0.1, ROSA_L, 1.1)
  }
  cornisa(k, -CW, CW, HC - 1.4, ZC, 0.9, 1.4, ROSA); dentillos(k, -CW, CW, HC - 1.6, ZC, ROSA_L, 0.6, 0.26)
  yield
  k.recorte('liso', new THREE.Shape().moveTo(-5.2, 0).lineTo(-5.2, 0.7).quadraticCurveTo(-2.8, 0.9, -2.3, 1.6).absellipse(0, 1.6, 2.3, 2.2, Math.PI, 0, true).quadraticCurveTo(2.8, 0.9, 5.2, 0.7).lineTo(5.2, 0).closePath(), 0.9, 0, HC, ZC - 0.6, ROSA)
  anillo(k, 0, HC + 1.6, ZC + 0.3, 1.9, 2.3, 0.2, ROSA_L, 14); bulto(k, 0, HC + 1.7, ZC + 0.35, 0.75, 1.05, 0.28, ROSA_L)
  for (const s of [-1, 1]) { bulto(k, s * 1.3, HC + 1.4, ZC + 0.32, 0.35, 0.9, 0.2, ROSA_L, s * 0.5); bulto(k, s * 3, HC + 0.6, ZC + 0.3, 1.1, 0.35, 0.2, ROSA_L, -s * 0.1) }
  yield
}

function* cara(k: Kit, w: number, z: number, n: number, rng: Rng, libre: (x: number) => boolean): Generator<void> {
  k.tramo('liso', -w, w, 0.1, 1, z, z + 0.16, ROSA_L, 'ZY'); hiladas(k, -w, w, 1.5, 5.6, z, LLAGA, 0.7)
  cornisa(k, -w, w, 6, z, 0.4, 0.7, ROSA); cornisa(k, -w, w, 12.4, z, 0.35, 0.6, ROSA); cornisa(k, -w, w, TECHO - 1.4, z, 1, 1.3, ROSA)
  yield
  dentillos(k, -w, w, TECHO - 1.6, z, ROSA_L, 0.7, 0.28); balaustrada(k, -w, w, TECHO, z - 0.2, ROSA_L, 1.1)
  yield
  for (let i = 0; i < n; i++) {
    const x = -w + ((w * 2) / n) * (i + 0.5)
    pilastra(k, x - w / n, 6.8, z, 0.6, 5.5, ROSA_L, 0.18); pilastra(k, x - w / n, 13.1, z, 0.6, 4.9, ROSA_L, 0.18)
    if (!libre(x)) { ventanal(k, x, 1.5, z, 1.5, 3.7, rng); ventanal(k, x, 7.6, z, 1.6, 4, rng); ventanal(k, x, 13.7, z, 1.5, 3.7, rng) }
    if (i % 2) yield
  }
}

function* rio(k: Kit, rng: Rng): Generator<void> {
  const z = ZF + 1
  k.tramo('concrete', -13, 13, 0.1, 23, ZF - 8, z, MURO).tramo('liso', -13, 13, 22.98, 23.02, ZF - 8, z, TERRAZA, 'Y')
  for (const y of [6.2, 12.4]) cornisa(k, -13, 13, y, z, 0.4, 0.7, ROSA)
  cornisa(k, -13, 13, 21.6, z, 1, 1.4, ROSA); balaustrada(k, -13, 13, 23, z - 0.2, ROSA_L, 1.1)
  arcada(k, -11.5, 11.5, 5, 0.9, 4.1, 6.2, z + 1.6, 3.4, 0.7, 0.42)
  k.tramo('liso', -11.9, 11.9, 6.2, 6.6, z, z + 1.8, ROSA); balaustrada(k, -11.7, 11.7, 6.6, z + 1.5, ROSA_L, 1)
  yield
  for (let i = 0; i < 5; i++) { const x = -9.2 + i * 4.6; vano(k, x, 0.9, z, 2.2, 4.6, { arco: true, hoja: ROBLE_O, vidrio: VIDRIOS[2], piedra: ROSA_L, puerta: true }); ventanal(k, x, 7.4, z, 2, 4.4, rng); ventanal(k, x, 13.8, z, 2, 5.4, rng); pilastra(k, x - 2.3, 13.1, z, 0.7, 8.4, ROSA_L) }
  for (let i = 0; i < 4; i++) k.tramo('concrete', -11.8, 11.8, 0.12, 0.9 - i * 0.2, z + (i ? 1.7 + i * 0.3 : 0), z + 2 + i * 0.3, GRANITO, 'XxZY')
  yield
  k.caja('liso', 0, 23.9, z - 1.4, 7, 1.9, 2, ROSA_L)
  for (const [x, h, b] of [[0, 3.6, 1], [-2.1, 2.5, -1], [2.1, 2.5, 1]]) estatua(k, x, 24.8, z - 1.4, h, ROSA_L, b)
  yield
}

export function casaRosada(city: City): Hito {
  const { m, o, borde, fondo } = manzanaRecta(city, -58.3703, -34.6081, -1, 0)
  const bandera: Bandera = { x: CX, y: 34.4, z: ZF - 3, giro: 0.35, ancho: 4.4, alto: 2.8, tipo: 'argentina' }
  const izar = (k: Kit) => { k.tubo('liso', V(CX, HC, ZF - 3), V(CX, 37.6, ZF - 3), 0.13, BLANCA, 8, 0.06); banderaQuieta(k, bandera) }
  const f = (_x: number, y: number, _z: number, ny: number) => (y < 0.4 || ny > 0.8 ? 0 : y > H1 + 0.6 ? 0.4 : 0.52)
  const caras: readonly [number, number, number, number, number][] = [[Math.PI, 0, HW, ZF, 27], [Math.PI / 2, (ZF - 10 - ZF) / 2, ZF - 5, HW, 14], [-Math.PI / 2, (ZF - 10 - ZF) / 2, ZF - 5, HW, 14]]
  return {
    id: 'casa-rosada', ...o, radio: 72, manzanas: [m],
    luces: [-48, -28, -8, 8, 28, 48].map((x) => ({ ...alMundo(o, x, fondo / 2 + 2), radius: 15, color: '#ff9db0', power: 1.1 })),
    lejos(k) {
      const rng = seeded(1898)
      k.piso('liso', borde, 0.18, GRANITO)
      masa(k, 'liso')
      deUna(techos(k, false))
      k.tramo('liso', CX - CW, CX + CW, 0.1, 16.2, ZF - 2, ZC, ROSA, 'XxZ').tramo('liso', CX - CW, CX + CW, 16.2, HC, ZC - 2, ZC, ROSA, 'XxZ')
      for (const [a, b] of LOGIAS) k.tramo('liso', a, b, 14.2, H1, ZF - 3, ZF, ROSA, 'Zy').tramo('liso', a, b, P1, 9.1, ZF - 0.3, ZF, ROSA, 'Z')
      for (const [a, b, z] of [[-HW, HW, ZF], [CX - CW, CX + CW, ZC], ...PABELLONES.map(([c, r]) => [c - r, c + r, ZF + 1])]) k.tramo('liso', a - 0.7, b + 0.7, H1 - 1, H1 + 0.1, z - 1, z + 0.8, ROSA_L)
      k.tramo('liso', CX - CW - 0.8, CX + CW + 0.8, HC - 1.4, HC + 0.1, ZF - 17.8, ZC + 0.8, ROSA_L)
      for (const s of [-1, 1]) k.quad('liso', [CX - 5, HC, ZC - s * 0.4 + 0.2], [CX + 5, HC, ZC - s * 0.4 + 0.2], [CX + 1.6, HC + 3.7, ZC], [CX - 1.6, HC + 3.7, ZC], ROSA)
      k.bano(new Map(), LUZ, f)
      const tapar = (x: number, y: number, z: number, w: number, h: number, v = vidrio(rng)) => k.quad('liso', [x - w / 2, y, z + 0.35], [x + w / 2, y, z + 0.35], [x + w / 2, y + h, z + 0.35], [x - w / 2, y + h, z + 0.35], v)
      const q = LUZ_ARCO / 2
      tapar(CX, 0.1, ZC, LUZ_ARCO, ARRANQUE, ROSA_O)
      for (const [a, b] of LOGIAS) { const n = Math.round((b - a) / 2.85); for (let i = 0; i < n; i++) tapar(a + ((b - a) * (i + 0.5)) / n, 9.1, ZF - 3, ((b - a) / n) * 0.78, 5.1, ROSA_O) }
      for (let i = 0; i < 8; i++) { const at = (j: number): [number, number, number] => [CX + Math.cos((j / 8) * Math.PI) * q, ARRANQUE + Math.sin((j / 8) * Math.PI) * q, ZC + 0.35]; k.quad('liso', [CX, ARRANQUE, ZC + 0.35], at(i), at(i + 1), at(i + 1), ROSA_O) }
      for (const s of [-1, 1]) { for (const [x, w] of [[7.95, 1.35], [14.4, 2.1]]) { tapar(CX + s * x, 1.6, ZC, w, 4.4); tapar(CX + s * x, 9, ZC, w, 4.7) } tapar(CX + s * 13.3, 17.6, ZC, 4.4, 3.4, ROSA_O) }
      tapar(CX, 17.6, ZC, 9.6, 3.7, ROSA_O)
      for (const [c, r] of PABELLONES) for (const i of [-1, 0, 1]) { tapar(c + i * r * 0.46, 1.1, ZF + 1, 2.1, 4.9, ROBLE); tapar(c + i * r * 0.46, 8.6, ZF + 1, 2, 5.2, PERSIANA) }
      for (const [a, b] of [...LOGIAS, ALA]) { const n = Math.round((b - a) / 4.4); for (let i = 0; i < n; i++) { const x = a + ((b - a) * (i + 0.5)) / n; tapar(x, 1.8, ZF, 2.5, 3.8); if (a === ALA[0]) tapar(x, 9, ZF, 2.5, 4.4) } }
      for (const [g, c, w, z, n] of caras) k.en(0, 0, g ? c * 1 : 0, g, () => { for (let i = 0; i < n; i++) for (const y of [1.5, 7.6, 13.7]) tapar(-w + ((w * 2) / n) * (i + 0.5), y, z, 1.5, 3.6) })
      izar(k)
    },
    *cerca(k) {
      const rng = seeded(1898)
      k.piso('tiles', borde, 0.18, BALDOSA)
      masa(k, 'concrete')
      yield
      yield* techos(k, true)
      for (const [a, b] of [[-HW, -33], [-18, CX - CW], [CX + CW, 47.4]]) yield* corrida(k, a, b, ZF)
      for (const [a, b] of LOGIAS) { yield* logia(k, a, b, rng); const n = Math.round((b - a) / 4.9); for (let i = 0; i < n; i++) pareja(k, a + ((b - a) * (i + 0.5)) / n, 1.8, ZF, 4.1, rng); yield }
      for (const x of [-56.5]) { pareja(k, x, 1.8, ZF, 4.1, rng); pareja(k, x, 8.9, ZF, 4.6, rng); for (const s of [-1, 1]) { pilastra(k, x + s * 3.8, P1 + 0.1, ZF, 0.7, H1 - 1.2 - P1, ROSA_L); ventanal(k, x + s * 1.6, 17.6, ZF - 1, 1.2, 2.8, rng) } }
      for (let i = 0; i < 3; i++) { const x = ALA[0] + ((ALA[1] - ALA[0]) * (i + 0.5)) / 3; pareja(k, x, 1.8, ZF, 4.1, rng); pareja(k, x, 8.9, ZF, 4.6, rng) }
      yield
      for (const [c, r] of PABELLONES) yield* pabellon(k, c, r)
      yield* k.enPartes(CX, 0, 0, 0, centro(k, rng))
      for (const [g, c, w, z, n] of caras) yield* k.enPartes(0, 0, c, g, cara(k, w, z, n, rng, (x) => g === Math.PI && Math.abs(x) < 13.5))
      yield* k.enPartes(0, 0, 0, Math.PI, rio(k, rng))
      yield* iluminar(k, LUZ, f, { liso: 1, concrete: 0.5 })
      for (const [a, b] of [[-59, -33.6], [-17.4, -3], [35, 46.8]]) k.tramo('grass', a, b, 0.17, 0.24, ZF + 0.3, ZF + 2.4, PASTO, 'Y').tramo('liso', a, b, 0.18, 0.75, ZF + 1.7, ZF + 2.3, HIERRO_VERDE)
      izar(k)
      yield
    },
  }
}
