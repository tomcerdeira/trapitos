import * as THREE from 'three'
import { seeded } from '../../rules'
import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { boveda, bovedaFina, cipres, estatua } from './bovedas'
import { lados } from './fachada'
import { deUna, type Kit, type P2, V, pintura } from './kit'
import { BRONCE, GRANITO, HIERRO } from './paleta'
import { banco } from './parque'
import { type Hito, alMundo } from './sitios'

// Avenues, streets and vaults use the frame of the gate: x along the wall, z negative going in.
const CAL = pintura('#f4f1ea', 0.85)
const LADRILLO = pintura('#dcc3b2', 1)
const REMATE = pintura('#cfc8ba', 0.9)
const PISO = pintura('#d8c39a', 1)
const DORADO = pintura('#7a5a34', 0.5, 0.5)
const URNA = pintura('#3a3b3c', 0.5, 0.3)
const LUZ = pintura('#fff2d8', 0.4, 0, '#ffd49a', 7)
const [AVENIDA, FONDO, CALLE] = [4.6, 4.4, 3]
const PASO = FONDO * 2 + CALLE
const ROTONDA = { z: -74, r: 13 }
const TRANSVERSALES = [-39, -109, -145]
const [ANCHO, MURO, COLUMNA] = [6.5, 6.2, 5.8]

/** Strokes on a 4 x 6 grid, two digits per point; `|` lifts the pen. */
const LETRAS: Record<string, string> = {
  A: '002640|1232', C: '453616050110304 1', E: '46060040|0333', I: '2026', N: '00064046', P: '000636454433 03', Q: '103041453616050110|2341', R: '00063645443303|2340', S: '453616050413334241301001', T: '0646|2620', U: '060110304146',
}
function inscripcion(k: Kit, texto: string, y: number, z: number, alto: number) {
  const u = alto / 6
  const x0 = -((texto.length * 6 - 2) * u) / 2
  for (const [n, l] of [...texto].entries()) for (const t of (LETRAS[l] ?? '').replaceAll(' ', '').split('|')) {
    const pts = (t.match(/\d\d/g) ?? []).map((q) => V(x0 + (n * 6 + Number(q[0])) * u, y + Number(q[1]) * u, z))
    for (let i = 1; i < pts.length; i++) k.barra('liso', pts[i - 1], pts[i], 0.05, DORADO, u * 1.1)
  }
}
/** Greek Doric column: no base, 20 flutes, wide echinus. */
function dorica(k: Kit, x: number, y: number, z: number, r: number, h: number) {
  const [n, tope] = [20, h - r * 0.8]
  const en = (i: number, t: number, e: number): [number, number, number] => { const q = r * (1 - 0.2 * t ** 1.4) * e; const a = (i / n) * Math.PI * 2; return [x + Math.sin(a) * q, y + tope * t, z + Math.cos(a) * q] }
  for (const [a, b] of [[0, 0.5], [0.5, 1]]) for (let i = 0; i < n; i++) k.quad('liso', en(i, a, 1), en(i + 0.5, a, 0.91), en(i + 0.5, b, 0.91), en(i, b, 1), CAL).quad('liso', en(i + 0.5, a, 0.91), en(i + 1, a, 1), en(i + 1, b, 1), en(i + 0.5, b, 0.91), CAL)
  k.torno('liso', [[r * 0.82, 0], [r * 0.84, r * 0.1], [r * 1.2, r * 0.42]], x, y + tope, z, CAL, 24, true).caja('liso', x, y + h - r * 0.19, z, r * 2.6, r * 0.38, r * 2.6, CAL)
}
/** Bronze emblems of the frieze: disc, crossed torches, wreath, winged hourglass, cross and wings. */
function emblema(k: Kit, x: number, y: number, z: number, n: number) {
  const tipo = n % 12 === 0 ? 0 : 1 + (n % 5)
  const barra = (ax: number, ay: number, bx: number, by: number, g: number) => k.barra('liso', V(x + ax, y + ay, z + 0.03), V(x + bx, y + by, z + 0.03), 0.06, DORADO, g)
  const disco = (r: number, hueco: number) => k.con(k.giro(x, y, z, 0, Math.PI / 2), () => k.torno('liso', [[r, 0], [r * 0.93, 0.06], [hueco || 0.01, 0.06], [hueco || 0.01, 0]], 0, 0, 0, DORADO, 16))
  const alas = (e: number) => { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) barra(s * 0.06, e - i * 0.07, s * (0.4 - i * 0.07), e + 0.17 - i * 0.14, 0.075) }
  if (tipo === 0) disco(0.31, 0)
  if (tipo === 1) { for (const s of [-1, 1]) { barra(-0.27 * s, -0.29, 0.27 * s, 0.29, 0.08); barra(0.18 * s, 0.17, 0.31 * s, 0.34, 0.15) } disco(0.13, 0) }
  if (tipo === 2) { disco(0.29, 0.19); for (const s of [-1, 1]) barra(0, -0.26, s * 0.2, -0.36, 0.08) }
  if (tipo === 3) { alas(0.06); for (const s of [-1, 1]) { barra(-0.14, s * 0.22, 0.14, s * 0.22, 0.06); barra(0, 0, 0, s * 0.22, 0.12) } }
  if (tipo === 4) { barra(0, -0.33, 0, 0.33, 0.11); barra(-0.24, 0.08, 0.24, 0.08, 0.11); disco(0.2, 0.13) }
  if (tipo === 5) { alas(0.12); barra(0, -0.3, 0, 0.26, 0.14); barra(-0.15, -0.3, 0.15, -0.3, 0.07) }
}
/** Iron grille between x0 and x1 with a fan over the doorway. */
function reja(k: Kit, x0: number, x1: number, z: number, y0: number, y1: number, abanico: boolean) {
  const n = Math.round((x1 - x0) / 0.17)
  for (let i = 0; i <= n; i++) k.caja('liso', x0 + ((x1 - x0) * i) / n, (y0 + y1) / 2, z, 0.03, y1 - y0, 0.03, HIERRO, 'XxZz')
  for (const y of [y0, y0 + 0.28, y1 - 0.3, y1]) k.tramo('liso', x0, x1, y - 0.03, y + 0.03, z - 0.03, z + 0.03, HIERRO)
  if (!abanico) return
  const [x, r] = [(x0 + x1) / 2, 0.52]
  for (let i = 0; i <= 8; i++) { const a = (i / 8 - 0.5) * Math.PI; k.barra('liso', V(x, y0 + 0.28, z + 0.04), V(x + Math.sin(a) * r, y0 + 0.28 + Math.cos(a) * r, z + 0.04), 0.04, HIERRO, 0.07) }
  k.torno('liso', [[0.1, 0], [0.1, 0.12], [0.01, 0.2]], x, y0 + 0.75, z, HIERRO, 8)
}
function palmeta(k: Kit, x: number, y: number, z: number, s: number) {
  const f = new THREE.Shape().moveTo(0, 0).lineTo(0.75 * s, 0).lineTo(0.75 * s, 0.3).bezierCurveTo(0.7 * s, 0.9, 0.3 * s, 1.15, 0, 1.2)
  k.recorte('liso', s > 0 ? f : new THREE.Shape(f.getPoints(6).reverse()), 0.45, x, y, z - 0.45, CAL, 6)
  for (let i = 1; i < 5; i++) { const a = (i / 5) * 1.5; k.barra('liso', V(x + 0.05 * s, y + 0.05, z + 0.02), V(x + Math.sin(a) * 0.72 * s, y + 0.05 + Math.cos(a) * 1.05, z + 0.02), 0.06, REMATE, 0.05) }
}
function lampara(k: Kit, x: number, z: number, h = 3.3) {
  k.torno('liso', [[0.22, 0], [0.22, 0.18], [0.13, 0.35], [0.11, 0.8], [0.06, 0.95], [0.05, h - 0.4], [0.1, h - 0.3], [0.04, h - 0.1], [0.13, h]], x, 0.15, z, HIERRO, 10)
  k.torno('liso', [[0.13, 0], [0.22, 0.5]], x, h + 0.15, z, LUZ, 6).torno('liso', [[0.27, 0.5], [0.24, 0.56], [0.09, 0.78], [0.03, 0.82], [0.01, 1]], x, h + 0.15, z, HIERRO, 6)
}
function* portico(k: Kit, fino: boolean): Generator<void> {
  const [z0, z1] = [-7.6, -0.75]
  k.tramo('liso', -ANCHO, ANCHO, 0.1, 0.36, z0, z1 + 0.15, GRANITO, 'XxZzY')
  for (const s of [-1, 1]) {
    const [a, b] = [s * 5.1, s * ANCHO].sort((p, q) => p - q)
    k.tramo('liso', a + 0.04, b - 0.04, 0.3, COLUMNA + 0.35, z0 + 0.04, z1 - 0.04, REMATE, 'XxZz')
    if (fino) for (let i = 0; i < 11; i++) k.tramo('liso', a, b, 0.36 + i * 0.527, 0.36 + i * 0.527 + 0.485, z0, z1, CAL, 'XxZzYy')
  }
  const y = COLUMNA + 0.35
  for (const z of [-1.35, -7]) for (const x of [-4.35, -1.45, 1.45, 4.35]) if (fino) dorica(k, x, 0.36, z, 0.5, COLUMNA); else if (z > -2) k.tubo('liso', V(x, 0.3, z), V(x, y, z), 0.5, CAL, 6, 0.42)
  yield
  k.tramo('liso', -ANCHO, ANCHO, y, 7.3, z0, z1, CAL)
  k.tramo('liso', -ANCHO - 0.55, ANCHO + 0.55, 7.55, 7.95, z0 - 0.5, -0.1, CAL).tramo('liso', -ANCHO, ANCHO, 7.95, 8.5, z0 + 0.3, -0.95, CAL).tramo('liso', -4.1, 4.1, 8.5, 9.05, z0 + 0.3, -0.85, CAL)
  if (!fino) return
  k.tramo('liso', -ANCHO - 0.07, ANCHO + 0.07, 6.32, 6.42, z0 - 0.05, z1 + 0.07, CAL, 'XxZzYy').tramo('liso', -ANCHO - 0.1, ANCHO + 0.1, 7.3, 7.55, z0 - 0.1, z1 + 0.1, CAL, 'XxZz').tramo('liso', -ANCHO - 0.62, ANCHO + 0.62, 7.88, 7.97, z0 - 0.55, -0.03, CAL).tramo('liso', -4.2, 4.2, 9.02, 9.12, z0 + 0.2, -0.75, CAL)
  for (let i = 0; i < 26; i++) k.caja('liso', -6.6 + i * 0.528, 7.5, -0.4, 0.3, 0.12, 0.48, CAL, 'XxZy')
  for (let i = 0; i < 13; i++) { emblema(k, -5.9 + i * 0.983, 6.86, z1 + 0.01, i); k.caja('liso', -5.9 + i * 0.983, 6.28, z1 + 0.04, 0.5, 0.06, 0.08, CAL, 'XxZy') }
  inscripcion(k, 'REQUIESCANT IN PACE', 8.43, -0.8, 0.42)
  for (const s of [-1, 1]) {
    palmeta(k, s * (ANCHO - 0.7), 7.95, -0.7, s)
    k.torno('liso', [[0.2, 0], [0.2, 0.1], [0.08, 0.2], [0.26, 0.5], [0.24, 0.68], [0.1, 0.78], [0.14, 0.86], [0.01, 1.02]], s * 3.6, 9.12, -1.15, URNA, 14, true)
    lampara(k, s * 8.1, -0.55)
  }
  yield
  for (const x of [-2.9, 0, 2.9]) {
    reja(k, x - 0.98, x + 0.98, -1.35, 4.05, COLUMNA + 0.3, true)
    for (const s of [-1, 1]) { k.caja('liso', x + s * 0.95, 2.2, -1.35, 0.08, 3.7, 0.08, HIERRO, 'XxZz'); k.en(x + s * 0.95, 0, -1.4, s * 1.45, () => reja(k, s > 0 ? -0.85 : 0, s > 0 ? 0 : 0.85, 0, 0.45, 2.7, false)) }
  }
  for (const s of [-1, 1]) reja(k, s > 0 ? 4.8 : -5.1, s > 0 ? 5.1 : -4.8, -1.35, 0.4, COLUMNA + 0.3, false)
  yield
}
/** White ashlar wings next to the gate, with a blind door on each. */
function alas(k: Kit, fino: boolean) {
  for (const s of [-1, 1]) {
    const [a, b] = [s * ANCHO, s * 26].sort((p, q) => p - q)
    k.tramo('liso', a, b, 0.1, MURO - 0.2, -1.8, -1.25, CAL).tramo('liso', a, b, MURO - 0.2, MURO, -1.9, -1.05, CAL)
    k.tramo('liso', s * 26 - 0.3, s * 26 + 0.3, 0.1, MURO, -1.9, 0, CAL)
    if (!fino) continue
    for (let i = 1; i < 11; i++) k.tramo('liso', a, b, i * 0.54, i * 0.54 + 0.03, -1.25, -1.243, REMATE, 'Z')
    for (let i = 1; i < 11; i++) for (let x = a + (i % 2 ? 0.7 : 1.4); x < b; x += 1.4) k.tramo('liso', x, x + 0.025, i * 0.54, i * 0.54 + 0.54, -1.25, -1.243, REMATE, 'Z')
    const x = s * 12
    k.tramo('liso', x - 0.85, x + 0.85, 0.5, 4, -1.25, -1.15, CAL, 'XxZYy').tramo('liso', x - 0.65, x + 0.65, 0.55, 3.8, -1.15, -1.14, REMATE, 'Z').tramo('liso', x - 1, x + 1, 4, 4.18, -1.25, -1.02, CAL)
    k.tramo('liso', a, b, 0.1, 0.55, -1.25, -1.17, REMATE, 'ZY')
  }
}

export function cementerio(city: City): Hito {
  const m = manzanaEn(city, -58.3925, -34.5864)
  const o = { x: m.cx, z: m.cz, giro: 0.98 }
  const [c, s] = [Math.cos(o.giro), Math.sin(o.giro)]
  const borde = contorno(m).map(([x, z]): P2 => { const [dx, dz] = [x - o.x, z - o.z]; return [c * dx - s * dz, s * dx + c * dz] })
  const frentes = lados(borde)
  const puerta = frentes.map((l) => ({ l, p: alMundo(o, l.x, l.z) })).filter(({ l }) => l.largo > 60).sort((a, b) => Math.hypot(a.p.x - 3860, a.p.z + 3110) - Math.hypot(b.p.x - 3860, b.p.z + 3110))[0].l
  /** Meters to the wall in the frame of the gate, negative outside. */
  const libre = (px: number, pz: number) => {
    const { x, z } = alMundo(puerta, px, pz)
    let [hit, cerca] = [false, Infinity]
    borde.forEach((a, i) => { const b = borde[(i + 1) % borde.length]; const [ex, ez] = [b[0] - a[0], b[1] - a[1]]; const u = Math.min(1, Math.max(0, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1))); cerca = Math.min(cerca, Math.hypot(x - a[0] - ex * u, z - a[1] - ez * u)); if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) hit = !hit })
    return hit ? cerca : -cerca
  }
  const calle = (x: number, z: number, r: number) => {
    const [ax, dz] = [Math.abs(x), Math.abs(z - ROTONDA.z)]
    if (Math.hypot(x, dz) < ROTONDA.r + r * 0.7 || dz < 3 + r) return true
    if (TRANSVERSALES.some((t) => Math.abs(z - t) < 1.4 + r)) return true
    return ax < 84 && Math.abs(ax - dz) / Math.SQRT2 < 1.8 + r
  }
  /** Rows back to back, with a street every two rows. */
  function* filas(caras: readonly number[], largo: () => number, f: (x: number, z: number, lado: number, w: number) => void): Generator<void> {
    let n = 0
    for (let i = 0; i < 34; i++) for (const lado of [-1, 1]) for (const cara of caras) {
      const x = lado * (AVENIDA + i * PASO + FONDO * (cara + 0.5))
      if (Math.abs(x) > 260) continue
      for (let z = -10; z > -215;) {
        const w = largo()
        if (libre(x, z - w / 2) > 4.6 && !calle(x, z - w / 2, w / 2)) { f(x, z - w / 2, cara ? lado : -lado, w); if (++n % 16 === 0) yield } else if (w > 1) { z -= 0.6; continue }
        z -= w
      }
    }
  }
  function* muros(k: Kit, fino: boolean): Generator<void> {
    const [clave, p] = fino ? ['brick', LADRILLO] as const : ['liso', pintura('#8a5644', 1)] as const
    for (const l of frentes) {
      k.en(l.x, 0, l.z, l.giro, () => {
        for (const [a, b] of l === puerta ? [[-l.largo / 2, -26], [26, l.largo / 2]] : [[-l.largo / 2, l.largo / 2]]) {
          k.tramo(clave, a, b, 0.1, 4, -0.5, -0.06, p, 'XxZz').tramo('liso', a, b, 4, 4.22, -0.62, 0, REMATE)
          if (!fino) continue
          k.tramo('concrete', a, b, 0.1, 0.7, -0.5, 0, REMATE, 'XxZY')
          const n = Math.max(1, Math.round((b - a) / 5.5))
          for (let i = 0; i <= n; i++) { const x = a + 0.35 + ((b - a - 0.7) * i) / n; k.tramo(clave, x - 0.33, x + 0.33, 0.1, 4.22, -0.6, 0, p, 'XxZz').tramo('liso', x - 0.4, x + 0.4, 4.22, 4.42, -0.66, 0, REMATE, 'XxZzY') }
        }
      })
      yield
    }
  }
  const arboles: [number, number, number][] = [
    ...[-15, -24, -33, -45, -54].flatMap((z) => [-3.7, 3.7].map((x): [number, number, number] => [x, z, 11.5])),
    ...Array.from({ length: 12 }, (_, i): [number, number, number] => [(i < 6 ? -1 : 1) * (17 + (i % 6) * 11), ROTONDA.z + (i % 2 ? 2.4 : -2.4), 13 + ((i * 7) % 5)]),
    ...Array.from({ length: 8 }, (_, i): [number, number, number] => [Math.sin(((i + 0.5) / 8) * Math.PI * 2) * 11.4, ROTONDA.z + Math.cos(((i + 0.5) / 8) * Math.PI * 2) * 11.4, 12 + (i % 3) * 1.6]),
  ]
  const rotonda = (k: Kit) => {
    for (const [i, r] of [3.4, 2.9, 2.4].entries()) k.tubo('liso', V(0, 0.18 + i * 0.17, ROTONDA.z), V(0, 0.35 + i * 0.17, ROTONDA.z), r, GRANITO, 28, r, true)
    k.tramo('concrete', -0.9, 0.9, 0.69, 2.7, ROTONDA.z - 0.9, ROTONDA.z + 0.9, GRANITO).tramo('liso', -1.05, 1.05, 2.7, 2.9, ROTONDA.z - 1.05, ROTONDA.z + 1.05, GRANITO)
    estatua(k, 0, 2.9, ROTONDA.z, 0, BRONCE, { escala: 1.5, brazo: 0.05 })
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + Math.PI / 8; banco(k, Math.sin(a) * 7.5, ROTONDA.z + Math.cos(a) * 7.5, a + Math.PI) }
    for (const x of [-1, 1]) for (const z of [-20, -50, -92, -125]) lampara(k, x * 3.8, z, 3)
  }
  return {
    id: 'cementerio', ...o, radio: 190, manzanas: [m],
    luces: [-7, 7].map((x) => ({ ...alMundo(o, puerta.x + Math.cos(puerta.giro) * x + Math.sin(puerta.giro) * 5, puerta.z - Math.sin(puerta.giro) * x + Math.cos(puerta.giro) * 5), radius: 14, color: '#ffdcae', power: 1 })),
    lejos(k) {
      k.piso('liso', borde, 0.18, pintura('#8c7a5c', 1))
      deUna(muros(k, false))
      k.en(puerta.x, 0, puerta.z, puerta.giro, () => {
        const rng = seeded(1822)
        const tonos = ['#aba79e', '#98948c', '#878379', '#726e68', '#a1967f'].map((t) => pintura(t, 1))
        deUna(filas([0.5], () => 11 + rng() * 6, (x, z, _g, w) => k.tramo('liso', x - FONDO, x + FONDO, 0.18, 3.9 + rng() * 1.7, z - w / 2, z + w / 2, tonos[Math.floor(rng() * tonos.length)], 'XxZzY')))
        for (const [x, z, h] of arboles) cipres(k, x, z, h, rng, false)
        const luz = k.marca()
        deUna(portico(k, false)); alas(k, false)
        k.bano(luz, '#ffe2b8', (_x, y) => 0.32 * Math.exp(-y / 9))
      })
    },
    *cerca(k) {
      const rng = seeded(1822)
      k.piso('tiles', borde, 0.18, PISO)
      yield* muros(k, true)
      const lote = (w: number) => ({ w: w - 0.04, d: FONDO, h: 3.2 + rng() * 2.2 })
      let n = 0
      yield* k.enPartes(puerta.x, 0, puerta.z, puerta.giro, filas([0, 1], () => 2.6 + rng() * 2.1, (x, z, g, w) => k.en(x + (g * FONDO) / 2, 0, z, (g * Math.PI) / 2, () => {
        const visible = Math.abs(x) < 7 ? z > -135 : Math.hypot(x, z - ROTONDA.z) < 25
        if (visible) bovedaFina(k, { ...lote(w), h: 3.7 + rng() * 1.5 }, (n += 1 + Math.floor(rng() * 4)), rng); else boveda(k, lote(w), rng)
      })))
      const luz = k.marca()
      yield* k.enPartes(puerta.x, 0, puerta.z, puerta.giro, (function* () {
        for (const [i, [x, z, h]] of arboles.entries()) { cipres(k, x, z, h + rng() * 2, rng); if (i % 4 === 3) yield }
        for (const x of [-1, 1]) for (const [a, b] of [[-61, -10], [-150, -87]]) k.tramo('concrete', x * (AVENIDA - 0.25) - 0.25, x * (AVENIDA - 0.25) + 0.25, 0.18, 0.24, a, b, REMATE, 'XxZzY')
        rotonda(k)
        yield
      })())
      yield* k.banoPartes(luz, '#ffdca8', (_x, y) => 0.1 * Math.exp(-y / 5))
      const frente = k.marca()
      yield* k.enPartes(puerta.x, 0, puerta.z, puerta.giro, (function* () { yield* portico(k, true); alas(k, true) })())
      yield* k.banoPartes(frente, '#ffe2b8', (_x, y) => 0.32 * Math.exp(-y / 9))
    },
  }
}
