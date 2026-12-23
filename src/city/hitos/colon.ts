import type { Rng } from '../../rules'
import { seeded } from '../../rules'
import type { City } from '../city'
import { anillo, bulto, candelabro, dentillos, estatua, hiladas, iluminar, manzanaRecta, pilastra, relieve, tejadillo, urna, vano } from './clasico'
import { balaustrada, columna, cornisa } from './fachada'
import { type Kit, type P2, V, pintura } from './kit'
import { BALDOSA, GRANITO, HIERRO, HIERRO_VERDE, PIZARRA } from './paleta'
import { type Bandera, banderaQuieta } from './plaza'
import { type Hito, alMundo } from './sitios'

/** Wall goes on `concrete`, whose map halves the color; moldings are plain and carry the final tone. */
const MURO = pintura('#f6e3b8', 1)
const PIEDRA = pintura('#cfbc95', 0.9)
const PIEDRA_L = pintura('#e0cfab', 0.85)
const LLAGA = pintura('#94815d', 1)
const FONDO = pintura('#9f8c67', 1)
const CHAPA = pintura('#8f8a7e', 0.55, 0.25)
const COSTURA = pintura('#7a766b', 0.6, 0.25)
const TERRAZA = pintura('#a5573c', 0.95)
const BLANCA = pintura('#f1efe8', 0.55)
const VERDE_AGUA = pintura('#79a5a2', 0.22, 0.1, '#cfeadb', 0.5)
const CORTINA = pintura('#b4b8b6', 0.35, 0, '#ffcd8a', 0.8)
const VIDRIOS = [CORTINA, CORTINA, pintura('#1a2023', 0.08, 0, '#ffc277', 0.9), pintura('#151b1e', 0.08)]
const [H1, H2, H3] = [8.2, 18.6, 24.6]
const HW = 28.2
const [Z0, Z1] = [-56, 52]
/** Upper hall with the gable roof. */
const SALA = { x: 18, z0: Z0 + 11, z1: Z1 - 12, y: 31.2, punta: 39.6 }
const LUZ = '#ffbe6a'

const vidrio = (rng: Rng) => VIDRIOS[Math.floor(rng() * VIDRIOS.length)]

function masa(k: Kit, clave: 'concrete' | 'liso') {
  const muro = clave === 'liso' ? PIEDRA : MURO
  k.tramo(clave, -HW, HW, 0.1, H3, Z0, Z1, muro, 'XxZz').tramo('liso', -HW, HW, H3, H3 + 0.05, Z0, Z1, TERRAZA, 'Y')
  k.tramo(clave, -23, 23, H3, H3 + 2.8, Z0 + 6.5, Z1 - 8, muro, 'XxZz')
  const { x, z0, z1, y, punta } = SALA
  k.tramo(clave, -x, x, H3, y, z0, z1, muro, 'XxZz')
  const [a, b] = [H3 + 2.8, H3 + 4]
  for (const s of [-1, 1]) {
    const lado: [number, number, number][] = [[s * 23.4, a, s > 0 ? z1 + 4.4 : z0 - 4.9], [s * 23.4, a, s > 0 ? z0 - 4.9 : z1 + 4.4], [s * x, b, s > 0 ? z0 : z1], [s * x, b, s > 0 ? z1 : z0]]
    k.quad('liso', lado[0], lado[1], lado[2], lado[3], CHAPA)
    const [e0, e1] = s > 0 ? [z1 + 4.4, z1] : [z0 - 4.9, z0]
    k.quad('liso', [-s * 23.4, a, e0], [s * 23.4, a, e0], [s * x, b, e1], [-s * x, b, e1], CHAPA)
    k.quad('liso', [s * (x + 0.9), y + 0.6, s > 0 ? z1 + 0.6 : z0 - 0.6], [s * (x + 0.9), y + 0.6, s > 0 ? z0 - 0.6 : z1 + 0.6], [0, punta, s > 0 ? z0 - 0.6 : z1 + 0.6], [0, punta, s > 0 ? z1 + 0.6 : z0 - 0.6], CHAPA)
    const zf = s > 0 ? z1 : z0
    k.quad(clave, [-s * x, y, zf], [s * x, y, zf], [s * x, y + 0.9, zf], [-s * x, y + 0.9, zf], muro).quad(clave, [-s * x, y + 0.9, zf], [s * x, y + 0.9, zf], [0, punta + 0.1, zf], [0, punta + 0.1, zf], muro)
    k.tramo('liso', -x - 0.9, x + 0.9, y - 0.1, y + 0.6, zf - 0.9, zf + 0.9, PIEDRA)
    k.tramo('liso', s > 0 ? x : -x - 0.9, s > 0 ? x + 0.9 : -x, y - 0.1, y + 0.6, z0, z1, PIEDRA)
    for (const q of [-1, 1]) { k.barra('liso', V(q * (x + 0.9), y + 0.75, zf + s * 0.2), V(0, punta + 0.15, zf + s * 0.2), 1, PIEDRA, 0.7); k.caja('liso', q * (x - 0.9), y + 1.9, zf - s * 0.4, 2.5, 2.8, 2, PIEDRA_L) }
    k.caja('liso', 0, punta + 0.9, zf - s * 0.4, 2.7, 2.6, 2, PIEDRA_L)
    // Raised glazed strips beside the ridge
    const cumbre = (d: number, e: number): P2 => [s * d, y + 0.6 + (punta - y - 0.6) * (1 - d / (x + 0.9)) + e]
    for (const [q0, q1] of [[z0 + 8, -4], [2, z1 - 6]]) {
      const [a0, a1, b0, b1] = [cumbre(1, 0.9), cumbre(8.5, 0.9), cumbre(1, 0), cumbre(8.5, 0)]
      const [c, d] = s > 0 ? [q1, q0] : [q0, q1]
      k.quad('liso', [...a1, c], [...a1, d], [...a0, d], [...a0, c], CHAPA).quad('liso', [...b1, c], [...b1, d], [...a1, d], [...a1, c], COSTURA)
      k.quad('liso', [...b0, c], [...b1, c], [...a1, c], [...a0, c], COSTURA).quad('liso', [...b1, d], [...b0, d], [...a0, d], [...a1, d], COSTURA)
    }
  }
}

/** Half barrel of teal glass on iron ribs. */
function marquesina(k: Kit, z: number, ancho: number, sale: number, postes: boolean) {
  const at = (t: number): P2 => [7.7 - 2.5 * (1 - Math.cos(t * 1.45)) / (1 - Math.cos(1.45)), (sale * Math.sin(t * 1.45)) / Math.sin(1.45)]
  const n = 8
  for (let i = 0; i < n; i++) {
    const [[y0, d0], [y1, d1]] = [at(i / n), at((i + 1) / n)]
    const r = ancho / 2
    k.quad('liso', [-r, y1, z + d1], [r, y1, z + d1], [r, y0, z + d0], [-r, y0, z + d0], VERDE_AGUA).quad('liso', [r, y1 - 0.03, z + d1], [-r, y1 - 0.03, z + d1], [-r, y0 - 0.03, z + d0], [r, y0 - 0.03, z + d0], VERDE_AGUA)
    for (let j = 0; j <= 12; j++) { const x = -r + (ancho * j) / 12; k.barra('liso', V(x, y0 + 0.02, z + d0), V(x, y1 + 0.02, z + d1), j % 4 ? 0.06 : 0.13, HIERRO_VERDE) }
    k.barra('liso', V(-r, y1 + 0.03, z + d1), V(r, y1 + 0.03, z + d1), 0.05, HIERRO_VERDE)
  }
  const [y, d] = at(1)
  k.caja('liso', 0, y - 0.05, z + d, ancho + 0.2, 0.24, 0.16, HIERRO_VERDE).quad('calado', [-ancho / 2, y - 0.6, z + d], [ancho / 2, y - 0.6, z + d], [ancho / 2, y - 0.1, z + d], [-ancho / 2, y - 0.1, z + d], HIERRO_VERDE)
  for (const s of [-1, 1]) {
    k.caja('liso', (s * ancho) / 2, y - 0.05, z + d / 2, 0.14, 0.22, d, HIERRO_VERDE)
    if (postes) for (const q of [0.35, 0.78]) k.tubo('liso', V((s * ancho) / 2, 0.9, z + d * q), V((s * ancho) / 2, y, z + d * q), 0.09, HIERRO_VERDE, 8)
    else for (let i = 0; i < 4; i++) k.barra('liso', V((s * ancho) / 2, 3.4 + i * 0.5, z + 0.1 + i * 0.12), V((s * ancho) / 2, y - 0.1, z + d * (0.35 + i * 0.18)), 0.07, HIERRO_VERDE)
  }
}

/** Bay of the long sides and the back, 4.5 to 5 m wide. */
function vanoLateral(k: Kit, x: number, z: number, paso: number, tipo: 'comun' | 'extremo' | 'arco', rng: Rng) {
  vano(k, x, 0.35, z, 2.5, 4.6, { hoja: BLANCA, piedra: PIEDRA, vidrio: vidrio(rng), puerta: true })
  for (const s of tipo === 'extremo' ? [-0.7, 0.7] : [-1.15, 0, 1.15]) vano(k, x + s, 5.75, z, 0.72, 1.15, { hoja: BLANCA, piedra: PIEDRA, vidrio: vidrio(rng), marco: 0.14 })
  if (tipo === 'arco') {
    vano(k, x, 9.2, z, 2.4, 7, { arco: true, hoja: BLANCA, piedra: PIEDRA_L, vidrio: vidrio(rng), corona: 'clave' })
    balaustrada(k, x - paso / 2 + 0.3, x + paso / 2 - 0.3, 8.5, z + 0.8, PIEDRA_L, 1)
    relieve(k, x, 21.5, z, paso - 1.4, 1.9, PIEDRA_L, FONDO, rng)
    return
  }
  vano(k, x, 9.4, z, 1.7, 3.6, { hoja: BLANCA, piedra: PIEDRA, vidrio: vidrio(rng), corona: 'triangulo' })
  if (tipo === 'extremo') {
    balaustrada(k, x - 1.9, x + 1.9, 8.5, z + 0.8, PIEDRA_L, 1)
    anillo(k, x, 16, z, 0.5, 0.75, 0.2, PIEDRA_L, 14, 0, Math.PI * 2)
    for (const s of [-1.1, 0, 1.1]) vano(k, x + s, 20.7, z, 0.75, 1.5, { hoja: BLANCA, piedra: PIEDRA, vidrio: vidrio(rng), marco: 0.14 })
  } else {
    vano(k, x, 14.9, z, 1.25, 1.3, { hoja: BLANCA, piedra: PIEDRA, vidrio: vidrio(rng), marco: 0.18 })
    ovalo(k, x, 21.5, z, rng)
  }
}
function ovalo(k: Kit, x: number, y: number, z: number, rng: Rng) {
  const o = k.malla('liso')
  const [v, base] = [vidrio(rng), o.nv]
  k.vert(o, x, y, z + 0.02, 0, 0, 1, 0, 0, v)
  for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI * 2; k.vert(o, x + Math.cos(a) * 0.6, y + Math.sin(a) * 0.72, z + 0.02, 0, 0, 1, 0, 0, v); if (i) o.tri(base, base + i, base + i + 1) }
  anillo(k, x, y, z, 0.6, 0.92, 0.18, PIEDRA_L, 14, 0, Math.PI * 2)
  k.caja('liso', x, y, z + 0.05, 0.08, 1.3, 0.06, BLANCA, 'XxZ')
}

/** Cornices, plinth and parapet shared by the four sides. */
function* fajas(k: Kit, w: number, z: number, frente: boolean): Generator<void> {
  if (!frente) k.tramo('liso', -w, w, 0.1, 1.1, z, z + 0.12, GRANITO, 'ZY')
  hiladas(k, -w, w, 1.6, H1 - 1, z, LLAGA)
  hiladas(k, -w, w, H1 + 1.4, H2 - 2, z, LLAGA, 0.93)
  cornisa(k, -w, w, H1 - 0.75, z, 0.55, 0.75, PIEDRA)
  k.tramo('liso', -w, w, H2 - 2.5, H2 - 2.2, z, z + 0.16, PIEDRA, 'ZYy')
  yield
  cornisa(k, -w, w, H2 - 1.1, z, 1.25, 1.2, PIEDRA)
  dentillos(k, -w, w, H2 - 1.3, z, PIEDRA_L)
  k.tramo('liso', -w, w, H2 + 0.1, H2 + 0.9, z, z + 0.3, PIEDRA, 'ZY')
  cornisa(k, -w, w, H3 - 0.9, z, 0.6, 0.6, PIEDRA)
  k.tramo('liso', -w, w, H3 - 0.3, H3 + 0.9, z - 0.7, z - 0.05, PIEDRA)
  yield
}

function* lateral(k: Kit, w: number, z: number, n: number, rng: Rng, arcos: readonly number[]): Generator<void> {
  yield* fajas(k, w, z, false)
  const paso = (w * 2) / n
  for (let i = 0; i < n; i++) {
    const x = -w + paso * (i + 0.5)
    vanoLateral(k, x, z, paso, arcos.includes(i) ? 'arco' : i === 0 || i === n - 1 ? 'extremo' : 'comun', rng)
    yield
  }
  for (let i = 0; i <= n; i++) {
    const x = Math.max(-w + 0.4, Math.min(w - 0.4, -w + paso * i))
    pilastra(k, x, H1, z, 0.78, H2 - 1.2 - H1 - 1.2, PIEDRA)
    k.caja('liso', x, 4.3, z + 0.09, 0.95, 6.2, 0.18, PIEDRA, 'XxZ').caja('liso', x, 21.5, z + 0.1, 0.7, 4.4, 0.2, PIEDRA, 'XxZ')
    if (arcos.includes(i) !== arcos.includes(i - 1)) { k.caja('liso', x, H3 + 0.7, z - 0.2, 1.3, 1.6, 1.3, PIEDRA_L); estatua(k, x, H3 + 1.4, z - 0.2, 2.2, PIEDRA_L, i % 2 ? 1 : -1) }
    if (i % 5 === 4) yield
  }
}

/** Libertad front: two pavilions, a deep center and the great canopy. */
function* frente(k: Kit, z: number, rng: Rng): Generator<void> {
  yield* fajas(k, HW, z, true)
  const piso = 1.1
  for (const s of [-1, 1]) {
    const [c, r] = [s * 22.8, 5.2]
    k.tramo('concrete', c - r, c + r, 0.1, H3, z, z + 0.9, MURO, 'XxZ').tramo('liso', c - r, c + r, H3 - 0.02, H3 + 0.02, z - 0.2, z + 0.9, PIEDRA, 'Y')
    const q = z + 0.9
    cornisa(k, c - r, c + r, H1 - 0.75, q, 0.6, 0.75, PIEDRA); cornisa(k, c - r, c + r, H2 - 1.1, q + 0.3, 1.2, 1.2, PIEDRA); cornisa(k, c - r, c + r, H3 - 0.9, q, 0.6, 0.6, PIEDRA)
    k.tramo('liso', c - r, c + r, H3 - 0.3, H3 + 0.9, q - 0.7, q, PIEDRA)
    tejadillo(k, c, H2 + 0.1, q + 0.3, r * 2 + 2.2, 2.1, 1.1, PIEDRA, FONDO)
    dentillos(k, c - r, c + r, H2 - 1.35, q + 0.3, PIEDRA_L)
    vano(k, c, piso, q, 2.7, 5.2, { hoja: BLANCA, piedra: PIEDRA, vidrio: vidrio(rng), puerta: true })
    vano(k, c, 9.4, q, 2.5, 6.4, { arco: true, hoja: BLANCA, piedra: PIEDRA_L, vidrio: CORTINA, corona: 'clave' })
    k.tramo('liso', c - 3.4, c + 3.4, H1 - 0.1, H1 + 0.2, q, q + 1.5, PIEDRA); balaustrada(k, c - 3.3, c + 3.3, H1 + 0.2, q + 1.35, PIEDRA_L, 1)
    for (const t of [-1, 1]) for (const d of [3, 4.35]) {
      columna(k, c + t * d, piso, q + 0.55, 0.42, H1 - 0.75 - piso, PIEDRA_L, 12)
      columna(k, c + t * d, H1, q + 0.55, 0.42, H2 - 1.1 - H1, PIEDRA_L, 12)
      k.caja('liso', c + t * d, H2 - 1, q + 0.6, 1.2, 0.3, 1.2, PIEDRA)
    }
    yield
    relieve(k, c, 21.6, q, 3.8, 2.2, PIEDRA_L, FONDO, rng)
    for (const t of [-1, 1]) { pilastra(k, c + t * 3.4, H2 + 0.9, q, 0.7, 4.2, PIEDRA); urna(k, c + t * 4.4, H3 + 0.9, q - 0.35, 1.9, PIEDRA_L) }
    vano(k, s * 13.4, piso, z, 2.7, 5.2, { hoja: BLANCA, piedra: PIEDRA, vidrio: vidrio(rng), puerta: true })
    vano(k, s * 13.4, 9.4, z, 2.4, 6.4, { arco: true, hoja: BLANCA, piedra: PIEDRA_L, vidrio: CORTINA, corona: 'clave' })
    balaustrada(k, s * 13.4 - 1.6, s * 13.4 + 1.6, H1 + 0.1, z + 0.25, PIEDRA_L, 1)
    anillo(k, s * 13.4, 21.6, z, 0.85, 1.15, 0.22, PIEDRA_L, 16, 0, Math.PI * 2); bulto(k, s * 13.4, 21.7, z + 0.1, 0.3, 0.42, 0.26, PIEDRA_L); bulto(k, s * 13.4, 21.05, z + 0.06, 0.5, 0.26, 0.2, PIEDRA_L)
    for (const d of [10.6, 16.6]) pilastra(k, s * d, H1, z, 0.8, H2 - 1.1 - H1, PIEDRA)
    yield
  }
  const q = z + 1
  k.tramo('concrete', -9.9, 9.9, 0.1, H3, z, q, MURO, 'XxZ').tramo('liso', -9.9, 9.9, H3 - 0.02, H3 + 0.02, z - 0.2, q, PIEDRA, 'Y')
  cornisa(k, -9.9, 9.9, H1 - 0.75, q, 0.6, 0.75, PIEDRA); cornisa(k, -9.9, 9.9, H2 - 1.1, q + 0.5, 1.2, 1.2, PIEDRA); cornisa(k, -9.9, 9.9, H3 - 0.9, q, 0.6, 0.6, PIEDRA)
  dentillos(k, -9.9, 9.9, H2 - 1.35, q + 0.4, PIEDRA_L); k.tramo('liso', -9.9, 9.9, H3 - 0.3, H3 + 0.9, q - 0.7, q, PIEDRA)
  k.tramo('liso', -9.6, 9.6, H1 - 0.1, H1 + 0.2, q, q + 1.6, PIEDRA); balaustrada(k, -9.5, 9.5, H1 + 0.2, q + 1.45, PIEDRA_L, 1.05)
  for (const x of [-9, -7.75, -2.7, 2.7, 7.75, 9]) columna(k, x, H1, q + 0.7, 0.45, H2 - 1.1 - H1, PIEDRA_L, 14)
  yield
  for (const x of [-5.3, 0, 5.3]) {
    vano(k, x, piso, q, 2.9, 5, { hoja: BLANCA, piedra: PIEDRA, vidrio: VIDRIOS[2], puerta: true })
    vano(k, x, 9, q, 2.6, 6.8, { arco: true, hoja: BLANCA, piedra: PIEDRA_L, vidrio: CORTINA, corona: 'clave' })
    relieve(k, x, 21.6, q, 3.9, 2.2, PIEDRA_L, FONDO, rng)
    yield
  }
  for (const x of [-9, -2.7, 2.7, 9]) { pilastra(k, x, H2 + 0.9, q, 0.8, 4.2, PIEDRA); if (Math.abs(x) > 5) urna(k, x, H3 + 0.9, q - 0.35, 1.9, PIEDRA_L) }
  marquesina(k, q, 18.2, 4.6, true)
  yield
  // Raised forecourt with its steps, iron railing and four great lamps
  const [p0, p1] = [z, z + 3.7]
  k.tramo('tiles', -HW + 1, HW - 1, 0.1, piso, p0, p1, BALDOSA, 'XxZY')
  for (let i = 0; i < 5; i++) k.tramo('concrete', -17, 17, 0.12, piso - 0.19 * (i + 1), p1 + i * 0.3, p1 + 0.3 + i * 0.3, GRANITO, 'XxZY')
  for (const s of [-1, 1]) {
    for (const d of [18, 27]) { k.caja('concrete', s * d, 0.95, p1 - 0.2, 1.3, 1.7, 1.3, GRANITO, 'XxZzY'); candelabro(k, s * d, 1.8, p1 - 0.2, 4.2) }
    k.caja('liso', s * 22.5, 2, p1 - 0.2, 7.6, 0.07, 0.07, HIERRO)
    for (let i = 0; i < 32; i++) k.caja('liso', s * 22.5 - 3.7 + i * 0.24, 1.55, p1 - 0.2, 0.03, 0.9, 0.03, HIERRO, 'XxZz')
  }
  yield
}

function* altos(k: Kit, rng: Rng): Generator<void> {
  const { x, z0, z1, y, punta } = SALA
  for (const s of [1, -1]) {
    k.en(0, 0, s > 0 ? 0 : z0 + z1, s > 0 ? 0 : Math.PI, () => {
      const z = z1
      for (const c of [-9, -4.7, -1.7, 1.7, 4.7, 9]) vano(k, c, 28.9, z, 1, 1.5, { hoja: BLANCA, piedra: PIEDRA, vidrio: vidrio(rng), marco: 0.16 })
      for (let c = -16.5; c <= 16.5; c += 3) if (Math.abs(c) > 10 || Math.abs(c) === 7.5) k.caja('liso', c, 29.6, z + 0.05, 1.6, 1.7, 0.1, FONDO, 'Z')
      dentillos(k, -x, x, y - 0.3, z, PIEDRA_L, 0.8, 0.36)
      const n = 28
      for (const q of [-1, 1]) for (let i = 1; i < n; i++) { const t = i / n; k.caja('liso', q * x * (1 - t), y + 0.35 + (punta - y - 0.6) * t, z + 0.3, 0.34, 0.34, 0.6, PIEDRA_L, 'XxZy') }
      const o = k.malla('liso')
      const base = o.nv
      k.vert(o, 0, 33, z + 0.02, 0, 0, 1, 0, 0, VIDRIOS[2])
      for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI; k.vert(o, Math.cos(a) * 3, 33 + Math.sin(a) * 2.9, z + 0.02, 0, 0, 1, 0, 0, VIDRIOS[2]); if (i) o.tri(base, base + i, base + i + 1) }
      anillo(k, 0, 33, z, 2.95, 3.45, 0.3, PIEDRA_L, 14)
      for (const c of [-1, 1]) k.caja('liso', c, 34.3, z + 0.12, 0.35, 2.7, 0.24, PIEDRA, 'XxZ')
      for (let i = -5; i <= 5; i++) k.caja('liso', i * 0.55, 33 + Math.sqrt(9 - (i * 0.55) ** 2) * 0.45, z + 0.05, 0.05, Math.sqrt(9 - (i * 0.55) ** 2) * 0.9, 0.05, BLANCA, 'XxZ')
      for (const h of [33.05, 33.8, 34.6]) k.caja('liso', 0, h, z + 0.05, Math.sqrt(9 - (h - 33) ** 2) * 1.9, 0.06, 0.05, BLANCA, 'ZYy')
    })
    yield
  }
  for (const s of [-1, 1]) k.en(0, 0, (z0 + z1) / 2, (s * Math.PI) / 2, () => {
    const l = (z1 - z0) / 2
    for (let c = -l + 2.5; c < l; c += 4.4) { vano(k, c, 28.9, x, 1, 1.4, { hoja: BLANCA, piedra: PIEDRA, vidrio: vidrio(rng), marco: 0.16 }); k.caja('liso', c + 2.2, 29.6, x + 0.08, 0.6, 2.8, 0.16, PIEDRA, 'XxZ') }
    dentillos(k, -l, l, y - 0.3, x, PIEDRA_L, 1, 0.36)
  })
  yield
  for (const s of [-1, 1]) for (let z = z0; z <= z1; z += 1.5) k.barra('liso', V(s * (x + 0.8), y + 0.68, z), V(s * 0.1, punta + 0.03, z), 0.07, COSTURA)
  yield
  // Glass pavilion on the terrace of the Libertad side
  k.tramo('liso', -5, 5, H3, H3 + 3.4, Z1 - 7.5, Z1 - 3, BLANCA, 'XxZ')
  for (let i = -4; i <= 4; i++) k.caja('liso', i * 1.08, H3 + 2.3, Z1 - 2.98, 0.8, 1.7, 0.04, VIDRIOS[2], 'Z')
  k.quad('liso', [-5.4, H3 + 3.4, Z1 - 2.6], [5.4, H3 + 3.4, Z1 - 2.6], [2.5, H3 + 5, Z1 - 5.5], [-2.5, H3 + 5, Z1 - 5.5], PIZARRA)
  for (const s of [-1, 1]) k.quad('liso', [s * 5.4, H3 + 3.4, s > 0 ? Z1 - 2.6 : Z1 - 7.5], [s * 5.4, H3 + 3.4, s > 0 ? Z1 - 7.5 : Z1 - 2.6], [s * 2.5, H3 + 5, Z1 - 5.5], [s * 2.5, H3 + 5, Z1 - 5.5], PIZARRA)
  yield
}

export function teatroColon(city: City): Hito {
  const { m, o, borde } = manzanaRecta(city, -58.3831, -34.6011, 0.3, -1)
  const giro = o.giro + Math.PI / 2 // the short front faces Libertad
  const lugar = { ...o, giro }
  const largo = (Z1 - Z0) / 2
  const centro = (Z0 + Z1) / 2
  const banderas: Bandera[] = [{ x: 0, y: H3 + 5.6, z: Z1 - 2.5, giro: 0.4, ancho: 2.9, alto: 1.9, tipo: 'argentina' }, { x: 0, y: H3 + 5.6, z: Z0 + 2.5, giro: 2.6, ancho: 2.9, alto: 1.9, tipo: 'argentina' }]
  const izar = (k: Kit) => { for (const f of banderas) { k.tubo('liso', V(f.x, H3, f.z), V(f.x, f.y + 2, f.z), 0.07, BLANCA, 6, 0.04); banderaQuieta(k, f) } }
  const caras: readonly [number, number, number, number, number, readonly number[]][] = [[Math.PI, 0, HW, -Z0, 11, [4, 5, 6]], [Math.PI / 2, centro, largo, HW, 22, [2, 19]], [-Math.PI / 2, centro, largo, HW, 22, [2, 19]]]
  const f = (_x: number, y: number, _z: number, ny: number) => (y < 0.5 || ny > 0.8 ? 0 : 0.5 + 0.3 * Math.exp(-Math.abs(y - 9) / 9))
  return {
    id: 'teatro-colon', ...lugar, radio: 65, manzanas: [m],
    luces: [[-20, 59.4], [0, 59.4], [20, 59.4], [31.4, 0], [-31.4, 0], [31.4, -30], [-31.4, -30]].map(([x, z]) => ({ ...alMundo(lugar, x, z), radius: 14, color: '#ffcf96', power: 1 })),
    lejos(k) {
      k.en(0, 0, 0, -Math.PI / 2, () => k.piso('liso', borde, 0.18, GRANITO))
      const rng = seeded(1908)
      masa(k, 'liso')
      for (const [y, a, v] of [[H1 - 0.7, 0.7, 0.5], [H2 - 1.1, 1.2, 1.2], [H3 - 0.9, 1.8, 0.4]]) k.tramo('liso', -HW - v, HW + v, y, y + a, Z0 - v, Z1 + v, PIEDRA)
      k.bano(new Map(), LUZ, f)
      const tapar = (x: number, y: number, z: number, w: number, h: number) => { const v = vidrio(rng); k.quad('liso', [x - w / 2, y, z + 0.06], [x + w / 2, y, z + 0.06], [x + w / 2, y + h, z + 0.06], [x - w / 2, y + h, z + 0.06], v) }
      for (const [g, c, w, z, n, arcos] of caras) k.en(0, 0, c, g, () => { for (let i = 0; i < n; i++) { const x = -w + ((w * 2) / n) * (i + 0.5); tapar(x, 0.4, z, 2.4, 4.6); if (arcos.includes(i)) tapar(x, 9.2, z, 2.4, 7); else { tapar(x, 9.4, z, 1.7, 3.6); tapar(x, 14.9, z, 1.2, 1.3); tapar(x, 20.9, z, 1.1, 1.3) } } })
      for (const x of [-22.8, -13.4, -5.3, 0, 5.3, 13.4, 22.8]) { tapar(x, 1.1, Z1, 2.6, 5); tapar(x, 9.3, Z1, 2.5, 6.4) }
      for (const [z, g] of [[Z1, 0], [-Z0, Math.PI]] as const) k.en(0, 0, 0, g, () => { k.quad('liso', [-9, 5.2, z + 4.6], [9, 5.2, z + 4.6], [9, 7.7, z], [-9, 7.7, z], VERDE_AGUA); tapar(0, 33, g ? -SALA.z0 : SALA.z1, 5, 2.4) })
      izar(k)
    },
    *cerca(k) {
      const rng = seeded(1908)
      masa(k, 'concrete')
      yield
      for (const [g, c, w, z, n, arcos] of caras) yield* k.enPartes(0, 0, c, g, lateral(k, w, z, n, rng, arcos))
      yield* frente(k, Z1, rng)
      yield* altos(k, rng)
      yield* iluminar(k, LUZ, f, { liso: 1, concrete: 0.52 })
      k.en(0, 0, 0, Math.PI, () => marquesina(k, -Z0, 14.8, 3.6, false))
      k.en(0, 0, 0, -Math.PI / 2, () => k.piso('tiles', borde, 0.18, BALDOSA))
      izar(k)
      yield
    },
  }
}
