import type { Rng } from '../../rules'
import { seeded } from '../../rules'
import type { City } from '../city'
import { anillo, bulto, candelabro, dentillos, estatua, hiladas, iluminar, manzanaRecta, pilastra, relieve, tejadillo, vano } from './clasico'
import { cornisa, cupula } from './fachada'
import { deUna, type Kit, type P2, type Pintura, V, pintura } from './kit'
import { BALDOSA } from './paleta'
import { type Bandera, banderaQuieta, inscripcion } from './plaza'
import { type Hito, alMundo } from './sitios'

/** Wall goes on `concrete`, whose map halves the color; moldings are plain and carry the final tone. */
const MURO = pintura('#e8e3d9', 1)
const PIEDRA = pintura('#bcb8ad', 0.9)
const PIEDRA_L = pintura('#cbc7bc', 0.85)
const HOLLIN = pintura('#8f8c84', 1)
const LLAGA = pintura('#8d8a82', 1)
const ZOCALO = pintura('#b9babb', 0.9)
const ZOCALO_L = pintura('#85868a', 0.8)
const COBRE = pintura('#8cc3a4', 0.75, 0.05)
const COBRE_L = pintura('#a5d3b6', 0.75, 0.05)
const PATINA = pintura('#4f7a6b', 0.6, 0.25)
const CHAPA = pintura('#78838b', 0.5, 0.2)
const TEJA = pintura('#94594a', 0.95)
const MADERA = pintura('#6f3a26', 0.6)
const MADERA_O = pintura('#4a2417', 0.65)
const REJA = pintura('#20272a', 0.5, 0.4)
const ORO = pintura('#7c776c', 0.7)
const VIDRIOS = [MADERA, MADERA, pintura('#161b1f', 0.08, 0, '#ffc277', 1), pintura('#14191c', 0.08)]
const OSCURO = VIDRIOS[3]
const FOCO = pintura('#1b2022', 0.3, 0, '#ffc06a', 7)
const TAMBOR = pintura('#161b1f', 0.08, 0, '#ffb45e', 0.9)
const [HW, F, B] = [50.3, 42, -44]
/** Base, start and top of the entablature, top of the pavilion attic. */
const [P0, E0, E1, A1] = [5.4, 18.4, 21.4, 27]
const [CW, PX] = [13.5, 31.4]
const ZD = F - 38
const LUZ = '#ffe2ba'

const vidrio = (rng: Rng) => VIDRIOS[Math.floor(rng() * VIDRIOS.length)]

/** Fluted Corinthian column. */
function corintia(k: Kit, x: number, y: number, z: number, r: number, h: number, estrias = 12) {
  k.caja('liso', x, y + r * 0.2, z, r * 2.7, r * 0.4, r * 2.7, PIEDRA, 'XxZzY').caja('liso', x, y + h - r * 0.16, z, r * 2.9, r * 0.32, r * 2.9, PIEDRA_L)
  k.torno('liso', [[r * 1.32, r * 0.4], [r * 1.3, r * 0.65], [r * 1.05, r * 0.9], [r, r * 1.1]], x, y, z, PIEDRA_L, 10)
  const [y0, y1, n] = [y + r * 1.1, y + h - r * 2.5, estrias * 2]
  const at = (i: number, yy: number, q: number): [number, number, number] => { const a = (i / n) * Math.PI * 2; const s = q * (i % 2 ? 1 : 0.91); return [x + Math.sin(a) * s, yy, z + Math.cos(a) * s] }
  for (let i = 0; i < n; i++) k.quad('liso', at(i, y0, r), at(i + 1, y0, r), at(i + 1, y1, r * 0.86), at(i, y1, r * 0.86), i % 2 ? PIEDRA : PIEDRA_L)
  k.torno('liso', [[r * 0.95, 0], [r * 0.95, r * 0.15], [r * 0.84, r * 0.2], [r * 0.9, r * 1.4], [r * 1.3, r * 2.2]], x, y1, z, PIEDRA, 8)
  for (const [f, q, l] of estrias > 10 ? [[0.2, 0.86, 0.95], [0.95, 0.9, 1.05]] : [[0.6, 0.88, 1.2]]) for (let i = 0; i < 8; i++) {
    const a = ((i + f) / 8) * Math.PI * 2
    const [s, c, w] = [Math.sin(a), Math.cos(a), r * 0.3]
    const p = (d: number, e: number, t: number): [number, number, number] => [x + s * d + c * t, y1 + e, z + c * d - s * t]
    k.quad('liso', p(r * q, r * f, -w), p(r * q, r * f, w), p(r * (q + 0.42), r * (f + l), w * 0.6), p(r * (q + 0.42), r * (f + l), -w * 0.6), PIEDRA_L)
  }
}

/** Architrave, frieze with wreaths, toothed cornice and a row of palmettes. */
function entabla(k: Kit, x0: number, x1: number, z: number, cresta = true) {
  k.tramo('liso', x0, x1, E0, E0 + 0.8, z - 0.3, z + 0.12, PIEDRA_L).tramo('liso', x0, x1, E0 + 0.8, E0 + 1.7, z - 0.3, z, PIEDRA, 'XxZ')
  cornisa(k, x0, x1, E0 + 1.9, z, 1.1, 1, PIEDRA); dentillos(k, x0, x1, E0 + 1.78, z, PIEDRA_L, 1.1, 0.4)
  k.tramo('liso', x0 - 1.1, x1 + 1.1, E0 + 2.9, E1, z - 0.3, z + 1.05, HOLLIN, 'XxZY')
  if (cresta) palmetas(k, x0 - 0.9, x1 + 0.9, E1, z + 0.8)
}
function palmetas(k: Kit, x0: number, x1: number, y: number, z: number, paso = 1.5) {
  const n = Math.max(1, Math.round((x1 - x0) / paso))
  for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; for (const s of [1, -1]) k.quad('liso', [x - s * 0.34, y, z], [x + s * 0.34, y, z], [x + s * 0.16, y + 0.62, z], [x - s * 0.16, y + 0.62, z], HOLLIN) }
}

/** Two floors of windows inside one order, over the granite base. */
function tramoOrden(k: Kit, x: number, z: number, rng: Rng, base = true) {
  if (base) for (const s of [-0.95, 0.95]) { k.quad('liso', [x + s - 0.62, 1.7, z + 0.03], [x + s + 0.62, 1.7, z + 0.03], [x + s + 0.62, 4, z + 0.03], [x + s - 0.62, 4, z + 0.03], OSCURO); k.caja('liso', x + s, 2.85, z + 0.06, 0.07, 2.3, 0.05, REJA, 'Z').caja('liso', x + s, 2.85, z + 0.06, 1.24, 0.07, 0.05, REJA, 'Z').caja('liso', x + s, 4.12, z + 0.08, 1.6, 0.24, 0.16, ZOCALO_L, 'XxZYy') }
  const v = vidrio(rng)
  vano(k, x, 6.4, z, 1.7, 4.7, { hoja: MADERA_O, piedra: PIEDRA_L, vidrio: v, corona: 'triangulo', marco: 0.3 })
  vano(k, x, 13.9, z, 1.35, 2.2, { hoja: MADERA_O, piedra: PIEDRA_L, vidrio: vidrio(rng), marco: 0.24 })
}
const antepecho = (k: Kit, x0: number, x1: number, z: number) => { k.tramo('liso', x0, x1, P0 + 0.95, P0 + 1.08, z - 0.1, z + 0.1, PIEDRA).quad('calado', [x0, P0 + 0.1, z], [x1, P0 + 0.1, z], [x1, P0 + 0.95, z], [x0, P0 + 0.95, z], REJA) }

function masa(k: Kit, clave: 'concrete' | 'liso') {
  const [muro, base] = clave === 'liso' ? [PIEDRA, ZOCALO_L] : [MURO, ZOCALO]
  // Granite base and the wall over it, set back behind the colonnades
  k.tramo(clave, -HW, HW, 0.1, P0, B, F - 1.4, base, 'XxZz').tramo('liso', -PX, PX, P0 - 0.05, P0, F - 6, F - 1.4, PIEDRA, 'Y')
  k.tramo(clave, -HW, HW, P0, E1, B, F - 6, muro, 'XxZz').tramo('liso', -HW, HW, E1 - 0.05, E1, B, F - 1.4, TEJA, 'Y').tramo('liso', -PX, PX, E0, E0 + 0.05, F - 6, F - 1.4, PIEDRA, 'y')
  for (const s of [-1, 1]) {
    const [a, b] = s > 0 ? [PX, HW] : [-HW, -PX]
    k.tramo(clave, a, b, 0.1, P0, F - 2, F, base, 'XxZ').tramo(clave, a, b, P0, E1, F - 6, F, muro, 'XxZ').tramo('liso', a, b, E1 - 0.04, E1 + 0.01, F - 6, F, HOLLIN, 'Y')
    for (const [z0, z1] of [[F - 18, F - 0.8], [B + 0.8, B + 16]]) k.tramo(clave, a + 0.8, b - 0.8, E1, A1, z0, z1, muro, 'XxZz').tramo('liso', a + 0.4, b - 0.4, A1, A1 + 1.5, z0 - 0.4, z1 + 0.4, HOLLIN, 'XxZz').tramo('liso', a + 0.4, b - 0.4, A1 + 1, A1 + 1.02, z0, z1, CHAPA, 'Y')
    // Low upper floor and lead roofs along the wings
    const [c, d] = s > 0 ? [CW, PX] : [-PX, -CW]
    k.tramo(clave, c, d, E1, 25, F - 22, F - 9, muro, 'XxZz')
    k.quad('liso', [c, 25.2, F - 8.2], [d, 25.2, F - 8.2], [d, 26.6, F - 15], [c, 26.6, F - 15], CHAPA).quad('liso', [d, 25.2, F - 22.6], [c, 25.2, F - 22.6], [c, 26.6, F - 15], [d, 26.6, F - 15], CHAPA)
    k.tramo(clave, s > 0 ? 22 : -36, s > 0 ? 36 : -22, E1, 25.4, B + 22, F - 24, muro, 'XxZz').tramo('liso', s > 0 ? 21.6 : -36.4, s > 0 ? 36.4 : -21.6, 25.4, 25.7, B + 21.6, F - 23.6, CHAPA)
  }
  // Stepped block that carries the chariot
  k.tramo(clave, -CW, CW, 0.1, 28, F - 24, F - 1, muro, 'XxZz').tramo('liso', -CW - 1, CW + 1, 28, 29.2, F - 25, F, PIEDRA).tramo('liso', -CW - 0.2, CW + 0.2, 29.2, 30.4, F - 24.2, F - 0.8, HOLLIN)
  k.tramo(clave, -9.5, 9.5, 30.4, 33, F - 21, F - 3, muro).tramo('liso', -9.9, 9.9, 33, 33.6, F - 21.4, F - 2.6, PIEDRA)
  const [q0, q1, zc] = [6.2, 4.4, F - 9]
  for (let g = 0; g < 4; g++) k.en(0, 0, zc, (g * Math.PI) / 2, () => k.quad(clave, [-q0, 33.6, q0], [q0, 33.6, q0], [q1, 37.4, q1], [-q1, 37.4, q1], muro))
  k.caja('liso', 0, 37.7, zc, 10, 0.7, 10, PIEDRA_L)
  // Base of the drum
  k.tramo(clave, -17, 17, E1, 30, ZD - 17, ZD + 17, muro, 'XxZz').tramo('liso', -17.7, 17.7, 30, 31, ZD - 17.7, ZD + 17.7, HOLLIN)
  // Rotunda on Combate de los Pozos
  k.torno(clave, [[15, 0.1], [15, P0]], 0, 0, B + 6, base, clave === 'liso' ? 16 : 40, false, Math.PI / 2, Math.PI * 1.5).torno(clave, [[14, P0], [14, 23.5]], 0, 0, B + 6, muro, clave === 'liso' ? 16 : 40, false, Math.PI / 2, Math.PI * 1.5)
  k.torno('liso', [[14, E0], [14.6, E0 + 0.6], [15.4, E0 + 1.8], [15.4, E0 + 2.3], [14, E0 + 2.4]], 0, 0, B + 6, PIEDRA, 24, false, Math.PI / 2, Math.PI * 1.5).torno('liso', [[14, 23.5], [14.9, 24.4], [14.9, 24.8], [0.01, 26.6]], 0, 0, B + 6, CHAPA, 24)
}

/** Drum, copper dome, lantern and needle: 82 m to the tip. */
function* domo(k: Kit, fino: boolean): Generator<void> {
  const [clave, muro, seg] = fino ? ['concrete' as const, MURO, 48] : ['liso' as const, PIEDRA, 16]
  k.torno(clave, [[15.4, 31], [15.4, 32.4], [14.6, 32.6], [14.4, 36.4]], 0, 0, ZD, muro, seg).torno('liso', [[14.4, 36.4], [14.7, 36.6], [14.7, 37], [12, 37.1]], 0, 0, ZD, PIEDRA, seg)
  k.torno(clave, [[12, 37], [12, 46.6]], 0, 0, ZD, muro, seg)
  k.torno('liso', [[12.4, 45.8], [12.6, 46.6], [13.6, 47.2], [13.8, 47.8], [13.4, 48.1], [11.3, 48.2]], 0, 0, ZD, PIEDRA, seg)
  k.torno(clave, [[11.3, 48.2], [11.3, 51.4]], 0, 0, ZD, muro, seg).torno('liso', [[11.3, 51.4], [12, 51.8], [12.2, 52.3], [11.2, 52.6], [10.9, 53]], 0, 0, ZD, PIEDRA_L, seg)
  yield
  for (let q = 0; q < 4; q++) {
    k.en(0, 0, ZD, (q * Math.PI) / 2, () => {
      k.tramo(clave, -5.6, 5.6, 36.8, 46.4, 9, 12.9, muro, 'XxZ').tramo('liso', -6.2, 6.2, 46.2, 47.8, 9, 13.9, PIEDRA)
      tejadillo(k, 0, 47.8, 13.2, 13.2, 2.1, 1.4, PIEDRA_L, PIEDRA)
      for (const s of [-1, 1]) k.quad('liso', [s * 6.6, 47.9, s > 0 ? 13.9 : 9.6], [s * 6.6, 47.9, s > 0 ? 9.6 : 13.9], [0, 50, s > 0 ? 9.6 : 13.9], [0, 50, s > 0 ? 13.9 : 9.6], HOLLIN)
      for (const x of [-2.9, 0, 2.9]) ventanaTambor(k, x, 12.9, fino)
      if (fino) for (const x of [-4.4, -1.45, 1.45, 4.4]) corintia(k, x, 37.2, 13.3, 0.42, 9, 8)
    })
    yield
    for (const a of [-0.24, 0, 0.24]) k.en(0, 0, ZD, (q + 0.5) * (Math.PI / 2) + a, () => ventanaTambor(k, 0, 11.95, fino))
    if (fino) for (const a of [-0.36, -0.12, 0.12, 0.36]) k.en(0, 0, ZD, (q + 0.5) * (Math.PI / 2) + a, () => corintia(k, 0, 37.2, 12.6, 0.42, 9, 8))
    yield
  }
  for (let i = 0; i < 32; i++) k.en(0, 0, ZD, (i / 32) * Math.PI * 2, () => { k.caja('liso', 0, 49.8, 11.38, 0.5, 3.1, 0.3, PIEDRA_L, 'XxZ'); if (fino) k.en(0, 0, 0, Math.PI / 32, () => k.caja('liso', 0, 49.8, 11.3, 1.3, 2, 0.06, ORO, 'Z')) })
  yield
  const [r, h] = [10.9, 17]
  const y = cupula(k, 0, 53, ZD, r, h, COBRE, COBRE_L, fino ? 24 : 4, fino ? 48 : 16)
  k.torno('liso', [[11.1, 0], [11.2, 0.4], [10.9, 0.9]], 0, 52.9, ZD, COBRE_L, seg)
  yield
  for (let i = 0; i < 24; i++) for (const f of [0.09, 0.2, 0.31, 0.38]) {
    const [q, e] = [r * Math.cos(f * Math.PI), h * Math.sin(f * Math.PI)]
    const s = 1.15 - f * 1.4
    k.con(k.giro(0, 0, ZD, ((i + 0.5) / 24) * Math.PI * 2, 0), () => k.con(k.giro(0, 53 + e, q + 0.05, 0, -f * Math.PI * 0.8), () => { if (fino) k.con(k.giro(0, 0, 0, 0, Math.PI / 2), () => k.torno('liso', [[0.5 * s, 0], [0.42 * s, 0.14], [0.27 * s, 0.14], [0.26 * s, 0.03], [0.001, 0.04]], 0, 0, 0, COBRE_L, 6)); k.caja('liso', 0, 0, 0.09, 0.42 * s, 0.42 * s, 0.02, FOCO, 'Z') }))
  }
  yield
  k.torno('liso', [[1.7, 0], [2.6, 0.3], [2.7, 1.1], [1.9, 1.4], [1.1, 1.8], [0.9, 4.2], [1.9, 4.6], [2, 5], [0.9, 5.4], [0.5, 6.6], [0.55, 7], [0.2, 7.4], [0.16, 8.6], [0.03, 82 - y + 0.3]], 0, y - 0.3, ZD, COBRE, fino ? 20 : 6)
  if (fino) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; estatua(k, Math.sin(a) * 1.35, y + 1.3, ZD + Math.cos(a) * 1.35, 2.7, COBRE_L, i % 2 ? 1 : -1); bulto(k, Math.sin(a) * 2.65, y + 0.5, ZD + Math.cos(a) * 2.65, 0.42, 0.42, 0.42, COBRE_L); k.con(k.giro(Math.sin(a) * 3.1, y + 0.5, ZD + Math.cos(a) * 3.1, a, 0), () => k.caja('liso', 0, 0, 0, 0.4, 0.4, 0.04, FOCO, 'Z')) }
  yield
}
function ventanaTambor(k: Kit, x: number, z: number, fino: boolean) {
  k.quad('liso', [x - 0.95, 39, z + 0.05], [x + 0.95, 39, z + 0.05], [x + 0.95, 45.4, z + 0.05], [x - 0.95, 45.4, z + 0.05], TAMBOR)
  if (!fino) return
  for (const s of [-0.32, 0.32]) k.caja('liso', x + s, 42.2, z + 0.08, 0.06, 6.4, 0.05, ORO, 'XxZ')
  for (let y = 40; y < 45; y += 1.05) k.caja('liso', x, y, z + 0.08, 1.9, 0.06, 0.05, ORO, 'ZYy')
  k.caja('liso', x, 38.2, z + 0.12, 1.9, 1.3, 0.24, PIEDRA_L, 'XxZYy')
}

// ---------- Bronzes ----------
/** Rearing horse facing +z, about 2.4 m to the withers. */
function caballo(k: Kit, x: number, z: number, giro: number, paso: number) {
  k.en(x, 0, z, giro, () => k.con(k.giro(0, 1.75, 0, 0, -0.2), () => {
    bulto(k, 0, 0, 0, 0.5, 0.56, 1.1, PATINA); bulto(k, 0, 0.1, -0.8, 0.54, 0.62, 0.6, PATINA); bulto(k, 0, 0.12, 0.8, 0.46, 0.62, 0.5, PATINA)
    k.tubo('liso', V(0, 0.25, 0.85), V(0, 1.05, 1.35), 0.42, PATINA, 8, 0.27, true).tubo('liso', V(0, 1, 1.25), V(0, 1.42, 1.55), 0.27, PATINA, 8, 0.2, true)
    k.tubo('liso', V(0, 1.42, 1.5), V(0, 1.02, 2.1), 0.21, PATINA, 7, 0.12, true)
    for (const s of [-1, 1]) k.barra('liso', V(s * 0.1, 1.5, 1.45), V(s * 0.13, 1.8, 1.4), 0.09, PATINA)
    for (let i = 0; i < 5; i++) k.barra('liso', V(0, 0.6 + i * 0.2, 0.75 + i * 0.13), V(0, 0.75 + i * 0.22, 0.5 + i * 0.14), 0.16, PATINA, 0.1)
    for (const s of [-1, 1]) {
      const d = s * paso
      const rodilla = V(s * 0.27, -0.55 + 0.25 * d, 1.5 + 0.15 * d)
      k.tubo('liso', V(s * 0.27, -0.2, 0.85), rodilla, 0.19, PATINA, 6, 0.12, true).tubo('liso', rodilla, V(s * 0.27, -1.2 + 0.3 * d, 1.25 + 0.1 * d), 0.11, PATINA, 6, 0.08).caja('liso', s * 0.27, -1.22 + 0.3 * d, 1.28 + 0.1 * d, 0.2, 0.18, 0.28, PATINA)
      const corvejon = V(s * 0.3, -0.85, -1.15 - 0.15 * d)
      k.tubo('liso', V(s * 0.3, -0.1, -0.85), corvejon, 0.27, PATINA, 6, 0.13, true).tubo('liso', corvejon, V(s * 0.3, -1.6, -0.7 - 0.3 * d), 0.12, PATINA, 6, 0.09).caja('liso', s * 0.3, -1.62, -0.66 - 0.3 * d, 0.22, 0.2, 0.32, PATINA)
    }
    k.tubo('liso', V(0, 0.4, -1.3), V(0, 0.1, -1.8), 0.13, PATINA, 6, 0.2).tubo('liso', V(0, 0.1, -1.8), V(0, -0.8, -1.95), 0.2, PATINA, 6, 0.04)
  }))
}
function alas(k: Kit, y: number, largo: number, alto: number, z: number, p: Pintura) {
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const t = i / 5; k.barra('liso', V(s * 0.12 * largo, y, z), V(s * largo * (0.5 + 0.5 * t), y + alto * (t - 0.25), z - 0.25 * largo), 0.2 * largo, p, 0.08) }
}
function victoria(k: Kit, x: number, y: number, z: number, h: number) { estatua(k, x, y, z, h, PATINA, 1); k.en(x, y + h * 0.72, z - h * 0.08, 0, () => alas(k, 0, h * 0.5, h * 0.5, 0, PATINA)) }
function condor(k: Kit, x: number, y: number, z: number, giro: number) {
  k.en(x, y, z, giro, () => { k.caja('liso', 0, 0.35, 0, 1.1, 0.7, 1.1, HOLLIN); bulto(k, 0, 1.4, 0, 0.36, 0.75, 0.42, PATINA); bulto(k, 0, 2.2, 0.28, 0.2, 0.24, 0.34, PATINA); alas(k, 1.7, 1.9, 1.2, 0, PATINA) })
}
function cuadriga(k: Kit, y: number, z: number) {
  k.en(0, y, z, 0, () => {
    k.caja('liso', 0, 0.2, 0, 8.6, 0.4, 8.6, PATINA)
    k.en(0, 0.4, 0, 0, () => {
      for (const [x, zz, g, p] of [[-3, 0.9, -0.24, 1], [-1.05, 1.5, -0.07, -1], [1.05, 1.5, 0.07, 1], [3, 0.9, 0.24, -1]]) caballo(k, x, zz, g, p)
      k.torno('liso', [[1.15, 0], [1.25, 0.5], [1.15, 1.2], [1.25, 1.4], [1.1, 1.4], [1.05, 0.1]], 0, 0.9, -2.6, PATINA, 12, false, -Math.PI * 0.6, Math.PI * 0.6).caja('liso', 0, 0.9, -2.7, 2, 0.16, 2, PATINA)
      for (const s of [-1, 1]) k.en(s * 1.4, 1, -2.7, Math.PI / 2, () => { anillo(k, 0, 0, -0.06, 0.8, 0.98, 0.14, PATINA, 16, 0, Math.PI * 2); for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI; k.barra('liso', V(-Math.cos(a) * 0.9, -Math.sin(a) * 0.9, 0), V(Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0), 0.09, PATINA) } })
      k.barra('liso', V(0, 1.1, -1.6), V(0, 1.7, 1.2), 0.12, PATINA)
      estatua(k, 0, 1, -2.7, 3.9, PATINA, 1); alas(k, 3.9, 1.2, 0.9, -3, PATINA)
      for (const x of [-3, -1, 1, 3]) k.barra('liso', V(x * 0.12, 3.6, -2.2), V(x, 3, 2.4), 0.04, PATINA)
      k.barra('liso', V(0.9, 4.6, -2.4), V(1.1, 5.9, -2.2), 0.08, PATINA); anillo(k, 1.12, 6.1, -2.25, 0.2, 0.34, 0.1, PATINA, 10, 0, Math.PI * 2)
    })
  })
}

/** End pavilion, seen from its street: three bays, attic floor and bronzes. */
function* pabellon(k: Kit, c: number, z: number, rng: Rng, bronces: boolean): Generator<void> {
  const r = (HW - PX) / 2
  hiladas(k, c - r, c + r, P0 + 1.4, E0 - 0.4, z, LLAGA, 0.9)
  k.tramo('liso', c - r, c + r, P0 - 0.5, P0, z, z + 1.3, ZOCALO_L)
  for (const x of [-5, 0, 5]) { tramoOrden(k, c + x, z, rng); antepecho(k, c + x - 1.6, c + x + 1.6, z + 1.1) }
  yield
  for (const x of [-7.5, -2.5, 2.5, 7.5]) { k.caja('liso', c + x, P0 + 0.55, z + 0.6, 1.5, 1.1, 1.2, PIEDRA_L, 'XxZY'); corintia(k, c + x, P0 + 1.1, z + 0.6, 0.56, E0 - P0 - 1.1) }
  for (const s of [-1, 1]) pilastra(k, c + s * (r - 0.75), P0 + 0.1, z, 1.3, E0 - P0 - 0.1, PIEDRA_L, 0.5)
  yield
  k.tramo('liso', c - r, c + r, E0, E1, z, z + 1, PIEDRA, 'XxZy'); entabla(k, c - r, c + r, z + 1)
  yield
  const q = z - 0.8
  for (const x of [-5, 0, 5]) for (const s of [-0.85, 0.85]) vano(k, c + x + s, E1 + 1.7, q, 1.05, 2.1, { hoja: MADERA_O, piedra: PIEDRA_L, vidrio: vidrio(rng), marco: 0.16 })
  for (const x of [-8, -2.5, 2.5, 8]) pilastra(k, c + x, E1, q, 0.9, A1 - E1 - 0.2, PIEDRA_L)
  cornisa(k, c - r + 0.8, c + r - 0.8, A1 - 0.6, q, 0.9, 1, PIEDRA); dentillos(k, c - r + 0.8, c + r - 0.8, A1 - 0.75, q, PIEDRA_L, 0.8, 0.3); palmetas(k, c - r + 0.5, c + r - 0.5, A1 + 1.5, q + 0.3)
  if (bronces) { k.caja('liso', c, A1 + 2, q - 1.4, 3.6, 1.8, 2.4, HOLLIN).caja('liso', c, A1 + 3.2, q - 1.4, 2, 0.8, 1.6, PIEDRA); victoria(k, c, A1 + 3.6, q - 1.4, 3.4); for (const s of [-1, 1]) condor(k, c + s * (r - 1.6), A1 + 1.4, q - 0.7, s * 0.5) }
  yield
}

/** Colonnade between the pavilion and the portico. */
function* columnata(k: Kit, a: number, b: number, rng: Rng): Generator<void> {
  const [n, z] = [5, F - 6]
  const w = (b - a) / n
  k.tramo('liso', a, b, P0 - 0.5, P0, F - 1.5, F - 1, ZOCALO_L)
  for (let i = 0; i < n; i++) {
    const x = a + w * (i + 0.5)
    tramoOrden(k, x, z, rng, false); k.en(0, 0, 4.6, 0, () => { for (const s of [-0.95, 0.95]) k.quad('liso', [x + s - 0.62, 1.7, z + 0.03], [x + s + 0.62, 1.7, z + 0.03], [x + s + 0.62, 4, z + 0.03], [x + s - 0.62, 4, z + 0.03], OSCURO) })
    antepecho(k, x - w / 2 + 0.7, x + w / 2 - 0.7, F - 2)
    if (i) { k.caja('liso', a + w * i, P0 + 0.55, F - 2.2, 1.5, 1.1, 1.5, PIEDRA_L, 'XxZzY'); corintia(k, a + w * i, P0 + 1.1, F - 2.2, 0.56, E0 - P0 - 1.1, 14); pilastra(k, a + w * i, P0, z, 0.9, E0 - P0, PIEDRA_L) }
    for (const s of [-0.75, 0.75]) vano(k, x + s, E1 + 1.2, F - 9, 0.95, 1.6, { hoja: MADERA_O, piedra: PIEDRA_L, vidrio: vidrio(rng), marco: 0.16 })
    yield
  }
  for (const x of [a + 0.6, b - 0.6]) pilastra(k, x, P0 + 0.1, F - 2.6, 1, E0 - P0 - 0.1, PIEDRA_L, 0.6)
  k.tramo('liso', a, b, E0, E1, F - 2.8, F - 1.4, PIEDRA, 'Zzy'); entabla(k, a, b, F - 1.4)
  cornisa(k, a, b, 24.4, F - 9, 0.7, 0.8, PIEDRA); palmetas(k, a, b, 25.2, F - 8.5)
  yield
}

/** Six-column portico, stairs, carriage ramps and the marble groups. */
function* portico(k: Kit, rng: Rng): Generator<void> {
  const [zw, zc, zf] = [F - 1, F + 4.3, F + 5.4]
  k.tramo('concrete', -CW, CW, 0.1, P0, zw, zf, ZOCALO, 'XxZ').tramo('liso', -CW, CW, P0 - 0.05, P0, zw, zf, PIEDRA, 'Y')
  hiladas(k, -CW, CW, P0 + 1, 27, zw, LLAGA, 0.9)
  for (const x of [-4.6, 0, 4.6]) { vano(k, x, P0 + 0.1, zw, 2.6, 6.4, { hoja: MADERA_O, piedra: PIEDRA_L, vidrio: OSCURO, puerta: true, corona: 'recta', marco: 0.36 }); vano(k, x, 14.2, zw, 2, 2.4, { hoja: ORO, piedra: PIEDRA_L, vidrio: OSCURO, marco: 0.26 }) }
  for (const s of [-1, 1]) { vano(k, s * 9.2, P0 + 1, zw, 1.7, 4.7, { hoja: MADERA_O, piedra: PIEDRA_L, vidrio: MADERA, corona: 'triangulo', marco: 0.3 }); relieve(k, s * 9.2, 15.3, zw, 2.6, 1.8, PIEDRA_L, PIEDRA, rng) }
  yield
  for (let i = 0; i < 6; i++) { const x = -11.9 + i * 4.76; k.caja('liso', x, P0 + 0.4, zc, 1.9, 0.8, 1.9, PIEDRA_L, 'XxZzY'); corintia(k, x, P0 + 0.8, zc, 0.7, E0 - P0 - 0.8, 18); if (i === 0 || i === 5) corintia(k, x, P0 + 0.1, zw + 0.8, 0.62, E0 - P0 - 0.1, 14); else pilastra(k, x, P0, zw, 1.1, E0 - P0, PIEDRA_L); if (i % 2) yield }
  k.tramo('liso', -CW, CW, E0, E1, zw, zc + 0.8, PIEDRA, 'XxZy'); entabla(k, -CW, CW, zc + 0.8, false)
  for (const s of [-1, 1]) k.en(0, 0, 0, (s * Math.PI) / 2, () => { const [a, b] = s > 0 ? [-zc - 0.8, -zw] : [zw, zc + 0.8]; dentillos(k, a, b, E0 + 1.78, CW, PIEDRA_L, 1.1, 0.4); cornisa(k, a, b, E0 + 1.9, CW, 1.1, 1, PIEDRA) })
  k.tramo('liso', -8.4, 8.4, E0 + 0.85, E0 + 1.65, zc + 0.8, zc + 0.86, PIEDRA_L, 'Z')
  inscripcion(k, 'CONGRESO NACIONAL', E0 + 1, 0.52, 14, ORO, (x, y) => [x, y, zc + 0.88], 0.8)
  yield
  // Pediment: gable, raking cornices, roof and statues
  const [y0, y1, w] = [E1, 27.2, CW + 1.1]
  k.quad('liso', [-w, y0, zc + 0.9], [w, y0, zc + 0.9], [0, y1, zc + 0.9], [0, y1, zc + 0.9], PIEDRA_L)
  for (const s of [-1, 1]) {
    k.barra('liso', V(s * (w + 0.3), y0 + 0.35, zc + 1.2), V(0, y1 + 0.5, zc + 1.2), 0.8, PIEDRA, 1.9)
    for (let i = 1; i < 20; i++) { const t = i / 20; k.caja('liso', s * w * (1 - t), y0 - 0.2 + (y1 - y0) * t, zc + 1.2, 0.34, 0.34, 0.6, PIEDRA_L, 'XxZy'); if (i % 2) k.caja('liso', s * w * (1 - t), y0 + 1.1 + (y1 - y0) * t, zc + 1.9, 0.5, 0.6, 0.2, HOLLIN, 'XxZzY') }
    k.quad('liso', [s * (w + 0.4), y0 + 0.6, s > 0 ? zc + 2 : zw], [s * (w + 0.4), y0 + 0.6, s > 0 ? zw : zc + 2], [0, y1 + 0.8, s > 0 ? zw : zc + 2], [0, y1 + 0.8, s > 0 ? zc + 2 : zw], HOLLIN)
    bulto(k, s * 5.2, y0 + 0.9, zc + 0.95, 2.6, 0.55, 0.25, PIEDRA_L, -s * 0.32)
    k.caja('liso', s * (w - 0.5), y0 + 1.2, zc + 0.6, 1.4, 1.2, 1.4, PIEDRA); estatua(k, s * (w - 0.5), y0 + 1.8, zc + 0.6, 1.8, PIEDRA_L, s)
  }
  relieve(k, 0, y0 + 2.2, zc + 0.9, 5, 2.3, PIEDRA_L, PIEDRA, rng)
  k.caja('liso', 0, y1 + 1.4, zc + 0.6, 2.2, 1.6, 1.8, PIEDRA); for (const s of [-1, 0, 1]) estatua(k, s * 0.75, y1 + 2.2, zc + 0.6, s ? 1.6 : 2.3, PIEDRA_L, s || 1)
  yield
  // Stairs between two low walls, with a sloping carriage ramp on each side
  const n = 24
  for (let i = 0; i < n; i++) k.tramo('liso', -10.4, 10.4, 0.12, P0 - (i * P0) / n, zf + i * 0.29, zf + (i + 1) * 0.29, HOLLIN, 'Z').tramo('liso', -10.4, 10.4, P0 - (i * P0) / n - 0.05, P0 - (i * P0) / n, zf + i * 0.29, zf + (i + 1) * 0.29 + 0.03, PIEDRA_L, 'ZY')
  yield
  const z1 = zf + n * 0.29
  for (const s of [-1, 1]) {
    k.tramo('concrete', s > 0 ? 10.4 : -13.6, s > 0 ? 13.6 : -10.4, 0.12, 4.2, zf, z1, ZOCALO, 'XxZY').tramo('liso', s > 0 ? 10.2 : -13.8, s > 0 ? 13.8 : -10.2, 4.2, 4.5, zf - 0.1, z1 + 0.1, PIEDRA_L)
    // Lola Mora groups
    for (const [d, h, b] of [[-0.8, 2.3, -1], [0.2, 3, 1], [1.1, 2, 1]]) estatua(k, s * 12 + d, 4.5, z1 - 1.9 + Math.abs(d) * 0.4, h, PIEDRA_L, b)
    bulto(k, s * 12, 5, z1 - 1.7, 1.4, 0.6, 1.1, PIEDRA_L); bulto(k, s * 12 + 0.9, 5.4, z1 - 1.2, 0.5, 0.7, 0.8, PIEDRA_L)
    for (const x of [6.4, 9.3]) { k.caja('liso', s * x, P0 + 0.35, zf - 0.55, 0.9, 0.9, 0.9, ZOCALO_L); candelabro(k, s * x, P0 + 0.8, zf - 0.55, 3.8, 3, REJA) }
    const [xa, xb] = [s * 13.6, s * 31]
    for (const [z, g] of [[zf - 4.4, 0.3], [zf - 0.4, 0.3]]) { const lado = (q: number, zz: number, cara: number) => { const [u, v] = cara * s > 0 ? [xa, xb] : [xb, xa]; const top = (x: number) => (x === xa ? P0 + 0.9 : 1) * q; k.quad('liso', [u, 0.12, zz], [v, 0.12, zz], [v, top(v), zz], [u, top(u), zz], PIEDRA_L) }; lado(1, z + g, 1); lado(1, z, -1); const [u, v] = s > 0 ? [xa, xb] : [xb, xa]; const t = (x: number) => (x === xa ? P0 + 0.9 : 1); k.quad('liso', [u, t(u), z + g], [v, t(v), z + g], [v, t(v), z], [u, t(u), z], PIEDRA) }
    const [u, v] = s > 0 ? [xa, xb] : [xb, xa]
    k.quad('liso', [u, u === xa ? P0 : 0.2, zf - 0.4], [v, v === xa ? P0 : 0.2, zf - 0.4], [v, v === xa ? P0 : 0.2, zf - 4.1], [u, u === xa ? P0 : 0.2, zf - 4.1], ZOCALO_L)
  }
  yield
}

/** Long sides: engaged order between the two pavilions, with a pedimented center. */
function* lateral(k: Kit, w: number, z: number, rng: Rng): Generator<void> {
  const [n, r] = [9, w - (HW - PX)]
  const paso = (r * 2) / n
  hiladas(k, -r, r, P0 + 1.4, E0 - 0.4, z, LLAGA, 0.9)
  k.tramo('liso', -r, r, P0 - 0.5, P0, z, z + 0.9, ZOCALO_L)
  for (let i = 0; i < n; i++) {
    const x = -r + paso * (i + 0.5)
    tramoOrden(k, x, z, rng)
    if (i) { k.caja('liso', x - paso / 2, P0 + 0.55, z + 0.45, 1.4, 1.1, 0.9, PIEDRA_L, 'XxZY'); corintia(k, x - paso / 2, P0 + 1.1, z + 0.4, 0.54, E0 - P0 - 1.1, 10) }
    yield
  }
  k.tramo('liso', -r, r, E0, E1, z, z + 0.8, PIEDRA, 'Zy'); entabla(k, -r, r, z + 0.8)
  tejadillo(k, 0, E1, z + 0.9, paso * 3 + 2, 2.8, 1.2, PIEDRA, PIEDRA_L)
  yield
}

function* rotonda(k: Kit, rng: Rng): Generator<void> {
  for (let i = 0; i < 9; i++) k.en(0, 0, 0, ((i - 4) * Math.PI) / 9.6, () => {
    tramoOrden(k, 0, 13.96, rng, false); k.en(0, 0, 0, Math.PI / 19.2, () => { if (i < 8) corintia(k, 0, P0 + 0.4, 14.1, 0.54, E0 - P0 - 0.4, 9) })
    k.quad('liso', [-0.8, 1.7, 15.04], [0.8, 1.7, 15.04], [0.8, 4, 15.04], [-0.8, 4, 15.04], OSCURO); k.caja('liso', 0, 22, 13.98, 1.6, 1.5, 0.06, OSCURO, 'Z')
  })
  yield
}

export function congreso(city: City): Hito {
  const { m, o, borde, fondo } = manzanaRecta(city, -58.3926, -34.6098, 1, 0)
  const hd = fondo / 2 - 9
  const bandera: Bandera = { x: 0, y: 37.6, z: F + 2.2, giro: -0.5, ancho: 3.6, alto: 2.3, tipo: 'argentina' }
  const izar = (k: Kit) => { k.tubo('liso', V(0, 27.6, F + 2.2), V(0, 40.2, F + 2.2), 0.1, REJA, 6, 0.05); banderaQuieta(k, bandera) }
  const f = (_x: number, y: number, _z: number, ny: number) => (y < 0.4 || ny > 0.8 ? 0 : y > 53 ? 0.16 : y > 36 ? 0.42 : 0.34 + 0.25 * Math.exp(-Math.abs(y - 8) / 10))
  const [c, L] = [(F + B) / 2, (F - B) / 2]
  const frente: P2[] = [[PX, HW], [-HW, -PX]]
  return {
    id: 'congreso', ...o, radio: 65, manzanas: [m],
    luces: [[-40, hd + 5], [-20, hd + 6], [0, hd + 9], [20, hd + 6], [40, hd + 5]].map(([x, z]) => ({ ...alMundo(o, x, z), radius: 15, color: '#ffdcb0', power: 1.1 })),
    lejos(k) {
      const rng = seeded(1906)
      k.piso('liso', borde, 0.18, ZOCALO_L)
      masa(k, 'liso')
      deUna(domo(k, false))
      const y1 = 27.2
      k.tramo('liso', -CW, CW, 0.1, P0, F - 1, F + 5.4, ZOCALO_L, 'XxZ').tramo('liso', -CW, CW, E0, E1, F - 1, F + 5.1, PIEDRA, 'XxZy').quad('liso', [-CW - 1, E1, F + 5.2], [CW + 1, E1, F + 5.2], [0, y1, F + 5.2], [0, y1, F + 5.2], PIEDRA_L)
      for (const s of [-1, 1]) k.quad('liso', [s * 14.8, E1, s > 0 ? F + 6 : F - 1], [s * 14.8, E1, s > 0 ? F - 1 : F + 6], [0, y1 + 0.8, s > 0 ? F - 1 : F + 6], [0, y1 + 0.8, s > 0 ? F + 6 : F - 1], HOLLIN)
      for (let i = 0; i < 6; i++) k.tubo('liso', V(-11.9 + i * 4.76, P0, F + 4.3), V(-11.9 + i * 4.76, E0, F + 4.3), 0.75, PIEDRA_L, 6, 0.62)
      k.quad('liso', [-10.4, 0.2, F + 12.3], [10.4, 0.2, F + 12.3], [10.4, P0, F + 5.4], [-10.4, P0, F + 5.4], PIEDRA)
      for (const s of [-1, 1]) { for (let i = 1; i < 5; i++) { const x = s * (CW + (PX - CW) * (i / 5)); k.tubo('liso', V(x, P0, F - 2.2), V(x, E0, F - 2.2), 0.6, PIEDRA_L, 5, 0.5) } k.tramo('liso', s > 0 ? CW : -PX, s > 0 ? PX : -CW, E0, E1, F - 2.8, F - 0.6, PIEDRA, 'Zzy') }
      k.tramo('liso', -HW - 1, HW + 1, E0 + 1.9, E1, B - 1, F - 7, PIEDRA)
      for (const [a, b] of frente) k.tramo('liso', a - 1, b + 1, E0 + 1.9, E1, F - 6, F + 1.6, PIEDRA)
      k.bano(new Map(), LUZ, f)
      for (const x of [-3, -1, 1, 3]) k.caja('liso', x, 40, F - 7.6, 0.9, 1.3, 2.6, PATINA).caja('liso', x, 41.2, F - 6, 0.5, 1.6, 0.9, PATINA).caja('liso', x, 38.8, F - 7, 0.5, 1.6, 1.2, PATINA)
      k.caja('liso', 0, 39.6, F - 11.7, 2.4, 2, 2, PATINA).caja('liso', 0, 41.8, F - 11.7, 0.9, 2.6, 0.7, PATINA)
      for (const [a, b] of frente) { const c = (a + b) / 2; k.caja('liso', c, A1 + 2.2, F - 2.2, 3.6, 2.4, 2.4, HOLLIN).caja('liso', c, A1 + 5, F - 2.2, 0.9, 3.2, 0.8, PATINA); for (const q of [-1, 1]) for (const [x, y, l] of [[c, A1 + 6, 1.7], [c + 7.8, A1 + 3.1, 1.9], [c - 7.8, A1 + 3.1, 1.9]]) k.barra('liso', V(x, y - 0.3, F - 2.3), V(x + q * l, y + 0.8, F - 2.5), 0.7, PATINA, 0.15) }
      const tapar = (x: number, z: number, base = true) => { for (const [y, w, h] of [...(base ? [[1.7, 2.8, 2.3]] : []), [6.4, 1.8, 4.7], [13.9, 1.4, 2.2]]) { const v = vidrio(rng); k.quad('liso', [x - w / 2, y, z + 0.35], [x + w / 2, y, z + 0.35], [x + w / 2, y + h, z + 0.35], [x - w / 2, y + h, z + 0.35], v) } }
      for (const [a, b] of frente) for (const x of [-5, 0, 5]) tapar((a + b) / 2 + x, F)
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) tapar(s * (CW + (PX - CW) * ((i + 0.5) / 5)), F - 6, false)
      for (const x of [-9.2, -4.6, 0, 4.6, 9.2]) tapar(x, F - 1, false)
      for (const [g, cc, w, z] of [[Math.PI / 2, -c, L, HW], [-Math.PI / 2, c, L, HW], [Math.PI, 0, HW, -B]]) k.en(0, 0, 0, g, () => { for (let i = 0; i < 16; i++) { const x = cc - w + ((w * 2) / 16) * (i + 0.5); if (g !== Math.PI || Math.abs(x) > 15) tapar(x, z) } })
      izar(k)
    },
    *cerca(k) {
      const rng = seeded(1906)
      k.piso('tiles', borde, 0.18, BALDOSA)
      masa(k, 'concrete')
      yield
      yield* portico(k, rng)
      for (const [a, b] of frente) yield* pabellon(k, (a + b) / 2, F, rng, true)
      for (const [a, b] of [[CW, PX], [-PX, -CW]]) yield* columnata(k, a, b, rng)
      const lado = L - (HW - PX) / 2
      for (const s of [-1, 1]) {
        yield* k.enPartes(0, 0, c, (s * Math.PI) / 2, lateral(k, L, HW, rng))
        for (const q of [-1, 1]) yield* k.enPartes(0, 0, c, (s * Math.PI) / 2, pabellon(k, q * lado, HW, rng, false))
      }
      for (const s of [-1, 1]) { yield* k.enPartes(0, 0, 0, Math.PI, pabellon(k, (s * (HW + PX)) / 2, -B, rng, true)); k.en(0, 0, 0, Math.PI, () => { for (let i = 0; i < 3; i++) tramoOrden(k, s * (17.6 + i * 4.9), -B, rng); const [a, b] = s > 0 ? [15, PX] : [-PX, -15]; k.tramo('liso', a, b, E0, E1, -B, -B + 0.8, PIEDRA, 'Zy'); entabla(k, a, b, -B + 0.8) }); yield }
      yield* k.enPartes(0, 0, B + 6, Math.PI, rotonda(k, rng))
      yield* domo(k, true)
      yield* iluminar(k, LUZ, f, { liso: 1, concrete: 0.5 })
      cuadriga(k, 38.05, F - 9)
      izar(k)
      yield
    },
  }
}
