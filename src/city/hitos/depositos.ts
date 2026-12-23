import { type Rng, seeded } from '../../rules'
import { cornisa } from './fachada'
import { type Kit, type P2, type P3, V, pintura } from './kit'
import { ACERO, HIERRO, VIDRIO } from './paleta'
import { type Cuarto, cuartos, destello, interior, restos } from './ventanales'

export const LADRILLO = pintura('#ffcfae', 1)
const DERRAME = pintura('#bd8f78', 1)
const DOVELA = pintura('#e0a184', 1)
const MURO = pintura('#8c4631', 0.95)
export const LOSA = pintura('#cdc8bc', 0.85)
const CARPINTERIA = pintura('#e4e2da', 0.5)
const MARCO_RESTO = pintura('#4d4043', 0.45, 0.2)
const TECHO = pintura('#8d8f8c', 0.7, 0.2)
const ALERO = pintura('#e7e4da', 0.6)
const INCLINADO = [pintura('#36424b', 0.09, 0.12, '#ffc182', 0.03), pintura('#36424b', 0.09, 0.12)]
const TOLDOS = ['#8f2f27', '#e6dfcc', '#2f4a3c', '#33475f'].map((c) => pintura(c, 0.9))
const LONA = pintura('#efe8d8', 0.9)
const MESA = pintura('#5b4030', 0.6)
const MACETA = pintura('#8a4a35', 0.9)
const PLANTA = pintura('#4c6131', 1)

export const [LARGO, FONDO] = [104, 23]
const PISO = 3.9
const ALTO = PISO * 4 + 0.9
const PIEL = 0.32
const PASO_LUZ = 5.2
/** Rotation, width and center of each face. The first looks at the water, the second at the avenue. */
const CARAS = [[Math.PI / 2, LARGO, FONDO / 2, 0], [-Math.PI / 2, LARGO, -FONDO / 2, 0], [0, FONDO, 0, LARGO / 2], [Math.PI, FONDO, 0, -LARGO / 2]] as const
/** Bays with the old loading doors, one above the other. */
const CARGAS = new Set([2, 4, 8, 10, 15, 17, 21, 23])

interface Luces { bajo: Cuarto[]; altos: Cuarto[][] }
/** Shared by the near and far versions so that the same windows are lit. */
function luces(semilla: number, cara: number, ancho: number): Luces {
  const rng = seeded(semilla * 4 + cara + 900)
  const bajo = cuartos(rng, Math.round(ancho / PASO_LUZ), 0)
  return { bajo, altos: [1, 2, 3].map((p) => cuartos(rng, Math.round(ancho / 4), p)) }
}
/** Centers of the lit restaurants on the water side, in meters along the building. */
export const comedores = (semilla: number): number[] => restos(luces(semilla, 0, LARGO).bajo, LARGO)

interface Vano { x: number; y: number; w: number; h: number; f: number }
const vanoDe = (x: number, y: number, carga: boolean): Vano => (carga ? { x, y: y + 0.12, w: 2.7, h: 2.2, f: 0.62 } : { x, y: y + 1.05, w: 1.35, h: 1.45, f: 0.27 })
/** Brick skin with a segmental-arched opening and its reveals. */
function pano(k: Kit, x0: number, x1: number, y0: number, y1: number, v: Vano) {
  const [a, b, t] = [v.x - v.w / 2, v.x + v.w / 2, v.y + v.h]
  const cara = (p: number, q: number, r: number, s: number) => k.quad('brick', [p, r, PIEL], [q, r, PIEL], [q, s, PIEL], [p, s, PIEL], LADRILLO)
  cara(x0, a, y0, y1); cara(b, x1, y0, y1); cara(a, b, y0, v.y)
  k.quad('brick', [a, v.y, PIEL], [a, v.y, 0], [a, t, 0], [a, t, PIEL], DERRAME).quad('brick', [b, v.y, 0], [b, v.y, PIEL], [b, t, PIEL], [b, t, 0], DERRAME)
  const arco = Array.from({ length: 7 }, (_, i): P2 => { const u = i / 3 - 1; return [v.x + (u * v.w) / 2, t + v.f * (1 - u * u)] })
  for (let i = 0; i < 6; i++) {
    const [p, q] = [arco[i], arco[i + 1]]
    k.quad('brick', [p[0], p[1], PIEL], [q[0], q[1], PIEL], [q[0], y1, PIEL], [p[0], y1, PIEL], LADRILLO).quad('brick', [p[0], p[1], 0], [q[0], q[1], 0], [q[0], q[1], PIEL], [p[0], p[1], PIEL], DERRAME)
    const g = (r: P2): P3 => { const u = (r[0] - v.x) / v.w; return [r[0] + u * 0.34, r[1] + 0.32, PIEL + 0.03] }
    k.quad('brick', [p[0], p[1], PIEL + 0.03], [q[0], q[1], PIEL + 0.03], g(q), g(p), DOVELA)
  }
}
function ventana(k: Kit, v: Vano, a: Cuarto, carga: boolean, rng: Rng) {
  const alto = v.h + v.f
  interior(k, { x: v.x, y: v.y, w: v.w, h: alto }, a, rng)
  for (const s of carga ? [-1, -0.34, 0.34, 1] : [-1, 0, 1]) k.caja('liso', v.x + s * (v.w / 2 - 0.035), v.y + alto / 2, 0.09, 0.07, alto, 0.07, CARPINTERIA, 'Z')
  k.caja('liso', v.x, v.y + v.h - 0.1, 0.09, v.w, 0.07, 0.07, CARPINTERIA, 'Z').caja('liso', v.x, v.y + 0.04, 0.09, v.w, 0.08, 0.07, CARPINTERIA, 'Z')
  if (!carga) k.caja('liso', v.x, v.y - 0.07, PIEL + 0.02, v.w + 0.3, 0.14, 0.2, LOSA, 'XxZYy')
}
function piso(k: Kit, p: number, w: number, n: number, fila: readonly Cuarto[], cargas: boolean, balcones: boolean, rng: Rng) {
  const paso = w / n
  for (let i = 0; i < n; i++) {
    const [x0, carga] = [-w / 2 + paso * i, cargas && CARGAS.has(i)]
    const v = vanoDe(x0 + paso / 2, p * PISO, carga)
    pano(k, x0, x0 + paso, p * PISO, (p + 1) * PISO, v)
    ventana(k, v, fila[Math.floor((i * fila.length) / n)], carga, rng)
    if (!carga || !balcones) continue
    balcon(k, v.x, v.y - 0.02)
    for (const s of [-1.5, 1.5]) k.barra('liso', V(v.x + s, v.y - 0.1, PIEL + 0.95), V(v.x + s, v.y - 1, PIEL), 0.06, HIERRO)
  }
}
function balcon(k: Kit, x: number, y: number) {
  const [w, z] = [1.65, PIEL + 1.02]
  k.tramo('liso', x - w, x + w, y - 0.1, y, PIEL, z, HIERRO, 'XxZYy').barra('liso', V(x - w, y + 1, z), V(x + w, y + 1, z), 0.05, HIERRO)
  for (let i = 0; i <= 13; i++) k.caja('liso', x - w + (w * i) / 6.5, y + 0.5, z, 0.025, 1, 0.025, HIERRO, 'Zz')
  for (const s of [-w, w]) { k.barra('liso', V(x + s, y + 1, PIEL), V(x + s, y + 1, z), 0.04, HIERRO); for (let i = 0; i < 4; i++) k.caja('liso', x + s, y + 0.5, PIEL + 0.1 + i * 0.25, 0.025, 1, 0.025, HIERRO, 'Xx') }
}
/** Terrace rail: posts and four horizontal pipes. */
export function baranda(k: Kit, x0: number, x1: number, y: number, z: number, paso = 2): void {
  for (const h of [0.28, 0.52, 0.76]) k.barra('liso', V(x0, y + h, z), V(x1, y + h, z), 0.025, ACERO)
  k.barra('liso', V(x0, y + 1, z), V(x1, y + 1, z), 0.055, ACERO)
  const n = Math.round((x1 - x0) / paso)
  for (let i = 0; i <= n; i++) k.caja('liso', x0 + ((x1 - x0) * i) / n, y + 0.5, z, 0.045, 1, 0.045, ACERO, 'XxZz')
}
function macetas(k: Kit, x: number, y: number, z: number, rng: Rng) {
  const h = 0.35 + rng() * 0.7
  k.torno('liso', [[0.16, 0], [0.22, 0.36]], x, y, z, MACETA, 7).torno('liso', [[0.1, 0.3], [0.3 + rng() * 0.12, 0.4 + h * 0.45], [0.01, 0.4 + h]], x, y, z, PLANTA, 6, true)
}
/** Glazed ground-floor gallery with a terrace on top, and the loggia with its leaning windows. */
function* galeria(k: Kit, g: number, bajo: readonly Cuarto[], rng: Rng): Generator<void> {
  const L = LARGO / 2
  k.tramo('concrete', -L, L, PISO - 0.4, PISO + 0.1, 0, g + 0.15, LOSA, 'XxZYy')
  const paso = LARGO / bajo.length
  for (let i = 0; i < bajo.length; i++) {
    const x = -L + paso * (i + 0.5)
    k.en(0, 0, g - 0.5, 0, () => {
      interior(k, { x, y: 0.42, w: paso - 0.5, h: PISO - 0.86 }, bajo[i], rng)
      for (const s of [-1, 1]) k.caja('liso', x + s * (paso / 2 - 0.25), PISO / 2 - 0.1, 0.1, 0.12, PISO - 0.6, 0.12, MARCO_RESTO, 'XxZ')
      k.caja('liso', x - paso * 0.18, PISO / 2, 0.1, 0.07, PISO - 0.9, 0.09, MARCO_RESTO, 'XxZ').tramo('liso', x - paso / 2, x + paso / 2, 0.1, 0.42, 0, 0.1, MARCO_RESTO, 'ZY').tramo('liso', x - paso / 2, x + paso / 2, PISO - 0.5, PISO - 0.4, 0, 0.12, MARCO_RESTO, 'Zy')
    })
    k.caja('concrete', x - paso / 2, PISO / 2, g - 0.25, 0.4, PISO, 0.4, LOSA, 'XxZz')
    if (i % 7 === 6) yield
  }
  for (const s of [-1, 1]) k.quad('liso', [s * (L - 0.3), 0.1, s > 0 ? g - 0.5 : 0], [s * (L - 0.3), 0.1, s > 0 ? 0 : g - 0.5], [s * (L - 0.3), PISO - 0.4, s > 0 ? 0 : g - 0.5], [s * (L - 0.3), PISO - 0.4, s > 0 ? g - 0.5 : 0], VIDRIO)
  baranda(k, -L, L, PISO + 0.1, g + 0.05)
  yield
  const [y, v] = [PISO * 2, Math.min(2.6, g - 1.2)]
  k.tramo('concrete', -L, L, y - 0.45, y + 0.05, 0, v, LOSA, 'XxZYy')
  const m = 26
  for (let i = 0; i <= m; i++) {
    const x = -L + (LARGO * i) / m
    k.quad('liso', [x - 0.16, y - 1.3, PIEL], [x + 0.16, y - 1.3, PIEL], [x + 0.16, y - 0.45, v - 0.1], [x - 0.16, y - 0.45, v - 0.1], LOSA)
    for (const s of [-1, 1]) { const q: [P3, P3, P3, P3] = [[x + s * 0.16, y - 1.3, PIEL], [x + s * 0.16, y - 0.45, PIEL], [x + s * 0.16, y - 0.45, v - 0.1], [x + s * 0.16, y - 0.45, v - 0.1]]; if (s > 0) k.quad('liso', q[2], q[0], q[1], q[1], LOSA); else k.quad('liso', q[0], q[2], q[1], q[1], LOSA) }
  }
  for (let i = 0; i < m; i += 2) {
    const [a, b, z0, z1] = [-L + (LARGO * i) / m + 0.25, -L + (LARGO * (i + 1)) / m + 0.25, v + 0.02, g - 0.7]
    const [y0, y1] = [PISO + 0.5, y - 0.45]
    k.quad('liso', [a, y0, z1], [b, y0, z1], [b, y1, z0], [a, y1, z0], INCLINADO[i % 6 ? 1 : 0])
    for (let j = 0; j <= 3; j++) { const x = a + ((b - a) * j) / 3; k.barra('liso', V(x, y0, z1 + 0.02), V(x, y1, z0 + 0.02), 0.07, ALERO) }
    for (const t of [0, 0.5, 1]) k.barra('liso', V(a, y0 + (y1 - y0) * t, z1 + (z0 - z1) * t + 0.03), V(b, y0 + (y1 - y0) * t, z1 + (z0 - z1) * t + 0.03), 0.06, ALERO)
    k.tramo('concrete', a, b, PISO + 0.1, y0, z1 - 0.12, z1 + 0.02, LOSA, 'XxZY')
    for (const [x, s] of [[a, -1], [b, 1]]) { const q: P3[] = [[x, y0, z1], [x, y0, PIEL], [x, y1, PIEL], [x, y1, z0]]; if (s > 0) k.quad('liso', q[0], q[1], q[2], q[3], VIDRIO); else k.quad('liso', q[1], q[0], q[3], q[2], VIDRIO) }
    if (rng() < 0.45) macetas(k, b + 1 + rng() * 2, PISO + 0.1, g - 0.35, rng)
    if (rng() < 0.4) macetas(k, a + rng() * 3, y + 0.05, v - 0.35, rng)
  }
  baranda(k, -L, L, y + 0.05, v - 0.08)
  yield
}
/** Tables on the promenade: umbrellas, awnings over the busy restaurants and planters. */
function terraza(k: Kit, g: number, fondo: number, bajo: readonly Cuarto[], rng: Rng) {
  const paso = LARGO / bajo.length
  bajo.forEach((a, i) => {
    const x = -LARGO / 2 + paso * (i + 0.5)
    if (a) {
      const p = TOLDOS[Math.floor(i / 4) % TOLDOS.length]
      k.quad('liso', [x - paso / 2 + 0.15, 2.55, g + 1.9], [x + paso / 2 - 0.15, 2.55, g + 1.9], [x + paso / 2 - 0.15, 3.35, g + 0.16], [x - paso / 2 + 0.15, 3.35, g + 0.16], p).tramo('liso', x - paso / 2 + 0.15, x + paso / 2 - 0.15, 2.3, 2.55, g + 1.88, g + 1.9, p, 'Zz')
      k.quad('liso', [x + paso / 2 - 0.15, 2.53, g + 1.9], [x - paso / 2 + 0.15, 2.53, g + 1.9], [x - paso / 2 + 0.15, 3.33, g + 0.16], [x + paso / 2 - 0.15, 3.33, g + 0.16], p)
    }
    if (fondo - g < 5.5) return
    if (!a && rng() < 0.55) return
    const z = g + 3.4
    k.tubo('liso', V(x, 0.18, z), V(x, 2.75, z), 0.03, CARPINTERIA, 5).torno('liso', [[1.75, 2.2], [1.7, 2.32], [0.9, 2.62], [0.02, 2.85]], x, 0, z, LONA, 8)
    for (const s of [-1, 1]) {
      const c = x + s * 1.15
      k.caja('liso', c, 0.9, z, 0.8, 0.05, 0.8, MESA).caja('liso', c, 0.54, z, 0.08, 0.7, 0.08, HIERRO, 'XxZz')
      for (const e of [-1, 1]) k.caja('liso', c, 0.62, z + e * 0.72, 0.44, 0.06, 0.42, HIERRO).caja('liso', c, 0.88, z + e * 0.93, 0.44, 0.5, 0.04, HIERRO).caja('liso', c, 0.38, z + e * 0.72, 0.3, 0.44, 0.28, HIERRO, 'Zz')
    }
    if (i % 2) k.caja('liso', x + paso / 2, 0.42, z + 1.2, 1.5, 0.5, 0.5, LOSA).torno('liso', [[0.2, 0], [0.42, 0.35], [0.36, 0.7], [0.02, 0.95]], x + paso / 2 - 0.35, 0.6, z + 1.2, PLANTA, 6, true).torno('liso', [[0.2, 0], [0.4, 0.3], [0.3, 0.6], [0.02, 0.8]], x + paso / 2 + 0.35, 0.6, z + 1.2, PLANTA, 6, true)
  })
}
/** Glass attic set back from the parapet, under a low roof. */
function atico(k: Kit, fino: boolean) {
  const [L, f, y, r] = [LARGO / 2 - 1.6, FONDO / 2 - 1.5, ALTO - 0.5, ALTO + 1.9]
  k.tramo('liso', -f, f, y, r, -L, L, VIDRIO, 'XxZz').tramo('liso', -f - 0.7, f + 0.7, r, r + 0.2, -L - 0.7, L + 0.7, ALERO)
  const [a, b, c, h] = [f + 0.6, L + 0.6, L - 7, r + 2.1]
  const pend = (q: readonly P3[]) => k.quad(fino ? 'chapa' : 'liso', q[0], q[1], q[2], q[3], TECHO)
  pend([[a, r + 0.2, b], [a, r + 0.2, -b], [2.5, h, -c], [2.5, h, c]])
  pend([[-a, r + 0.2, -b], [-a, r + 0.2, b], [-2.5, h, c], [-2.5, h, -c]])
  pend([[-a, r + 0.2, b], [a, r + 0.2, b], [2.5, h, c], [-2.5, h, c]])
  pend([[a, r + 0.2, -b], [-a, r + 0.2, -b], [-2.5, h, -c], [2.5, h, -c]])
  k.tramo('liso', -2.5, 2.5, h - 0.02, h, -c, c, TECHO, 'Y')
  for (let i = 0; i < 5; i++) k.caja('liso', i % 2 ? 1.6 : -1.4, h + 0.5, -c + 6 + i * 18, 1.5, 1.6, 1.9, i % 2 ? LOSA : MURO)
  if (!fino) return
  for (let i = 0; i <= 40; i++) for (const s of [-1, 1]) k.caja('liso', s * (f + 0.03), (y + r) / 2, -L + (2 * L * i) / 40, 0.08, r - y, 0.1, ALERO, 'XxZz')
  for (let i = 0; i < 9; i++) k.tubo('liso', V(i % 2 ? 3.4 : -3.8, h - 0.6, -c + 9 + i * 9.4), V(i % 2 ? 3.4 : -3.8, h + 1.2, -c + 9 + i * 9.4), 0.22, ACERO, 8, 0.22, true)
  for (let i = 0; i < 6; i++) k.caja('liso', 0.4, h + 0.45, -c + 12 + i * 14.6, 2.2, 0.9, 1.4, CARPINTERIA)
}

/** Room for the gallery between the wall and the edge of the promenade. */
const vuelo = (paseo: number) => (paseo >= 8 ? 4.5 : paseo >= 5.5 ? 3 : 0)

export function* deposito(k: Kit, z: number, semilla: number, paseo: number): Generator<void> {
  const rng = seeded(semilla)
  const g = vuelo(paseo)
  for (const [cara, [giro, w, dx, dz]] of CARAS.entries()) {
    const l = luces(semilla, cara, w)
    const n = Math.round(w / 4)
    const con = (f: () => void) => k.en(dx, 0, z + dz, giro, f)
    for (let p = cara || !g ? 0 : 1; p < 4; p++) {
      con(() => piso(k, p, w, n, p ? l.altos[p - 1] : l.bajo, w === LARGO, p === 3 || (p === 2 && (cara === 1 || !g)), rng))
      yield
    }
    con(() => {
      k.tramo('brick', -w / 2, w / 2, PISO * 4, ALTO, 0, PIEL, LADRILLO, 'Z')
      cornisa(k, -w / 2, w / 2, PISO * 4 - 0.1, PIEL, 0.28, 0.5, LADRILLO, 'brick')
      k.tramo('liso', -w / 2 - 0.42, w / 2 + 0.42, ALTO, ALTO + 0.14, -0.35, PIEL + 0.12, LOSA)
      for (let i = 0; i <= n; i += 2) k.tramo('brick', (w * i) / n - w / 2 - 0.3, (w * i) / n - w / 2 + 0.3, cara || !g ? 0.1 : PISO, PISO * 4, PIEL, PIEL + 0.2, LADRILLO, 'XxZ')
      for (let i = 1; i < n; i += 6) k.tubo('liso', V((w * i) / n - w / 2 + 0.55, cara || !g ? 0.1 : PISO * 2, PIEL + 0.1), V((w * i) / n - w / 2 + 0.55, PISO * 4, PIEL + 0.1), 0.07, HIERRO, 6)
      if (cara === 1) for (const i of CARGAS) k.caja('liso', (w * (i + 0.5)) / n - w / 2, 3.35, PIEL + 0.75, 3.6, 0.1, 1.5, HIERRO).caja('liso', (w * (i + 0.5)) / n - w / 2, 3.42, PIEL + 0.75, 3.3, 0.02, 1.3, VIDRIO)
    })
    yield
    if (cara || !g) continue
    yield* k.enPartes(dx, 0, z + dz, giro, galeria(k, g, l.bajo, rng))
    con(() => terraza(k, g, paseo, l.bajo, rng))
    yield
  }
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) k.tramo('brick', sx * (FONDO / 2 + PIEL / 2) - PIEL / 2, sx * (FONDO / 2 + PIEL / 2) + PIEL / 2, 0.1, ALTO, z + sz * (LARGO / 2 + PIEL / 2) - PIEL / 2, z + sz * (LARGO / 2 + PIEL / 2) + PIEL / 2, LADRILLO, 'XxZz')
  k.en(0, 0, z, 0, () => atico(k, true))
  yield
}

const APAGADA = pintura('#1b2022', 0.3, 0.2)
export function depositoLejos(k: Kit, z: number, semilla: number, paseo: number): void {
  const [f, L, g] = [FONDO / 2 + PIEL, LARGO / 2 + PIEL, vuelo(paseo)]
  k.tramo('liso', -f, f, 0.1, ALTO, z - L, z + L, MURO, 'XxZzY').tramo('liso', -f - 0.12, f + 0.12, ALTO - 0.05, ALTO + 0.14, z - L - 0.12, z + L + 0.12, LOSA, 'XxZz')
  for (const [cara, [giro, w, dx, dz]] of CARAS.entries()) k.en(dx, 0, z + dz, giro, () => {
    const l = luces(semilla, cara, w)
    const n = Math.round(w / 4)
    const luz = (v: Vano, a: Cuarto, e: number) => k.tramo('liso', v.x - v.w / 2, v.x + v.w / 2, v.y, v.y + v.h + v.f * 0.7, 0, e, a ? destello(a) : APAGADA, 'Z')
    for (let p = cara || !g ? 0 : 1; p < 4; p++) for (let i = 0; i < n; i++) { const fila = p ? l.altos[p - 1] : l.bajo; luz(vanoDe(-w / 2 + (w * (i + 0.5)) / n, p * PISO, w === LARGO && CARGAS.has(i)), fila[Math.floor((i * fila.length) / n)], PIEL + 0.04) }
    if (cara || !g) return
    const paso = w / l.bajo.length
    l.bajo.forEach((a, i) => k.tramo('liso', -w / 2 + paso * i + 0.25, -w / 2 + paso * (i + 1) - 0.25, 0.42, PISO - 0.45, 0, g - 0.45, a ? destello(a) : APAGADA, 'Z'))
    k.tramo('liso', -w / 2, w / 2, PISO - 0.4, PISO + 0.1, 0, g + 0.15, LOSA, 'XxZYy').tramo('liso', -w / 2, w / 2, PISO * 2 - 0.45, PISO * 2 + 0.05, 0, Math.min(2.6, g - 1.2), LOSA, 'XxZYy')
    for (let i = 0; i < 26; i += 2) { const [a, b, v] = [-w / 2 + 4 * i + 0.25, -w / 2 + 4 * i + 4.25, Math.min(2.6, g - 1.2)]; k.quad('liso', [a, PISO + 0.1, g - 0.7], [b, PISO + 0.1, g - 0.7], [b, PISO * 2 - 0.45, v], [a, PISO * 2 - 0.45, v], INCLINADO[i % 6 ? 1 : 0]) }
  })
  k.en(0, 0, z, 0, () => atico(k, false))
}
