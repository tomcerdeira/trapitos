import { seeded } from '../../rules'
import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { arqueria, balaustrada, cornisa, encoger, lados, ventana } from './fachada'
import { deUna, type Kit, type P2, type Pintura, V, pintura } from './kit'
import { BALDOSA, BRONCE, GRANITO, HIERRO_VERDE, MADERA, MARCO, PASTO, TEJA, vidrio } from './paleta'
import { banco, farol } from './parque'
import type { Hito } from './sitios'

const ROSA = pintura('#cf8f78', 1)
const POSTIGO = pintura('#355846', 0.75)
const BRETE = pintura('#7c6a55', 0.9)
const CHAPA = pintura('#a8a49a', 0.7, 0.3)
const RELOJ = pintura('#f3eedd', 0.5, 0, '#fff0cc', 2)
const TIERRA = pintura('#a08a6c', 1, 0.35)
const RETIRO = 24

/** Recova de dos plantas con torre del reloj, 92 m de frente. */
function* recova(k: Kit, fino: boolean): Generator<void> {
  const [w, n, pb, alto] = [92, 23, 5.4, 10.6]
  if (!fino) {
    k.tramo('liso', -w / 2, w / 2, 0.1, alto, -14, 0, ROSA).tramo('liso', -5.5, 5.5, alto, 17, -9, 0.4, ROSA).torno('liso', [[7.8, 17], [0.1, 22]], 0, 0, -4.3, TEJA, 4)
    k.tramo('liso', -w / 2 - 0.6, w / 2 + 0.6, alto, alto + 0.5, -14.6, 0.6, MARCO).tramo('liso', -w / 2, w / 2, 0.4, 4.2, 0, 0.05, pintura('#5b3f36', 1), 'Z')
    return
  }
  const rng = seeded(1899)
  arqueria(k, 'plaster', 0, 0.1, 0, n, w / n, pb, 2.9, 0.7, ROSA)
  yield
  k.tramo('plaster', -w / 2, w / 2, 0.1, alto, -14, -4.4, ROSA, 'XxZz').tramo('concrete', -w / 2, w / 2, pb, pb + 0.25, -4.4, 0, MARCO).tramo('plaster', -w / 2, w / 2, pb, alto, -4.4, 0, ROSA, 'XxZ').tramo('concrete', -w / 2, w / 2, alto, alto + 0.1, -14, 0, TEJA, 'Y')
  for (const s of [-1, 1]) k.tramo('plaster', s * (w / 2) - 0.35, s * (w / 2) + 0.35, 0.1, pb, -4.4, 0, ROSA)
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (w / n) * (i + 0.5)
    ventana(k, x, pb + 1, 0, 1.25, 2.7, { vidrio: vidrio(rng, 0.4), postigo: POSTIGO, fronton: 'recto', reja: i % 2 ? undefined : HIERRO_VERDE })
    ventana(k, x, 0.3, -4.4, 1.3, 3, { vidrio: vidrio(rng, 0.7), marco: MADERA })
    if (i) k.caja('plaster', x - w / n / 2, 2.8, 0.1, 0.55, 5.2, 0.26, MARCO, 'XxZ')
    if (i % 3 === 2) yield
  }
  cornisa(k, -w / 2, w / 2, pb - 0.1, 0, 0.35, 0.45, MARCO)
  cornisa(k, -w / 2, w / 2, alto - 0.6, 0, 0.8, 0.9, MARCO)
  balaustrada(k, -w / 2, w / 2, alto + 0.3, 0, MARCO, 1.1)
  yield
  torre(k, alto)
}
function torre(k: Kit, y: number) {
  k.tramo('plaster', -5.5, 5.5, 0.1, y + 6.4, -9, 0.45, ROSA, 'XxZz')
  arqueria(k, 'plaster', 0, 0.1, 1, 1, 9.4, 6.6, 4.6, 0.6, MARCO)
  k.quad('liso', [-2.3, 0.2, 0.47], [2.3, 0.2, 0.47], [2.3, 5.6, 0.47], [-2.3, 5.6, 0.47], pintura('#2a211b', 0.9))
  for (const x of [-1.7, 1.7]) ventana(k, x, 7.4, 0.45, 1.3, 2.8, { fronton: 'triangulo', reja: HIERRO_VERDE })
  k.torno('liso', [[1.75, 0], [1.75, 0.16], [1.5, 0.2]], 0, 0, 0, MARCO, 4)
  k.con(k.giro(0, y + 3.5, 0.46, 0, Math.PI / 2), () => k.torno('liso', [[1.7, 0], [1.7, 0.18], [1.45, 0.18], [1.45, 0.08], [0.01, 0.08]], 0, 0, 0, MARCO, 32).torno('liso', [[1.42, 0.09], [0.01, 0.1]], 0, 0, 0, RELOJ, 32))
  k.caja('liso', 0, y + 3.95, 0.6, 0.12, 0.95, 0.04, HIERRO_VERDE).caja('liso', 0.32, y + 3.5, 0.6, 0.7, 0.1, 0.04, HIERRO_VERDE)
  cornisa(k, -5.5, 5.5, y + 5.6, 0.45, 0.9, 0.9, MARCO)
  k.con(k.giro(0, y + 6.5, -4.3, Math.PI / 4, 0), () => k.torno('chapa', [[8.9, 0], [8.7, 0.3], [0.2, 5.4]], 0, 0, 0, TEJA, 4).tubo('liso', V(0, 5.2, 0), V(0, 8, 0), 0.07, HIERRO_VERDE, 6))
}

/** El Resero: jinete y caballo de bronce sobre pedestal. */
function resero(k: Kit) {
  k.caja('concrete', 0, 0.5, 0, 6.4, 0.7, 4.4, GRANITO).caja('concrete', 0, 1.9, 0, 4.2, 2.3, 2.1, GRANITO).caja('liso', 0, 3.1, 0, 4.5, 0.16, 2.4, GRANITO).caja('liso', 0, 1.9, 1.07, 1.7, 0.9, 0.04, BRONCE)
  k.en(0, 3.18, 0, Math.PI / 2, () => {
    const t = (a: [number, number, number], b: [number, number, number], r: number, q = r) => k.tubo('liso', V(...a), V(...b), r, BRONCE, 12, q, true)
    t([0, 1.42, -0.85], [0, 1.38, 0.1], 0.36, 0.33); t([0, 1.38, 0.1], [0, 1.5, 0.75], 0.33, 0.3); t([0, 1.55, 0.7], [0, 2.05, 1.2], 0.25, 0.15); t([0, 2.08, 1.12], [0, 1.78, 1.62], 0.16, 0.08)
    t([0, 1.5, -1.05], [0, 0.75, -1.4], 0.09, 0.03)
    for (const s of [-0.07, 0.07]) t([s, 2.12, 1.12], [s, 2.28, 1.1], 0.045, 0.01)
    for (const [x, z, d] of [[-0.2, 0.65, 0.3], [0.2, 0.62, -0.05], [-0.2, -0.85, -0.12], [0.2, -0.85, 0.22]]) { t([x, 1.3, z], [x, 0.68, z + d], 0.13, 0.07); t([x, 0.68, z + d], [x, 0.08, z + d * 0.5], 0.065, 0.045); k.caja('liso', x, 0.05, z + d * 0.5 + 0.03, 0.13, 0.1, 0.17, BRONCE) }
    k.caja('liso', 0, 1.78, -0.15, 0.72, 0.12, 0.85, BRONCE)
    t([0, 1.8, -0.15], [0, 2.5, -0.1], 0.19, 0.22); t([0, 2.5, -0.1], [0, 2.66, -0.08], 0.09, 0.07)
    k.torno('liso', [[0.05, 0], [0.12, 0.08], [0.125, 0.2], [0.05, 0.3]], 0, 2.6, -0.07, BRONCE, 12, true).torno('liso', [[0.33, 0], [0.32, 0.03], [0.14, 0.04], [0.12, 0.17], [0.01, 0.19]], 0, 2.82, -0.07, BRONCE, 18)
    for (const s of [-1, 1]) { t([s * 0.15, 1.85, -0.1], [s * 0.42, 1.45, 0.2], 0.11, 0.085); t([s * 0.42, 1.45, 0.2], [s * 0.4, 0.95, 0.05], 0.08, 0.06); t([s * 0.22, 2.42, -0.1], [s * 0.36, 2.05, 0.08], 0.07, 0.055); t([s * 0.36, 2.05, 0.08], [s * 0.1, 2, 0.42], 0.055, 0.045) }
    k.con(k.giro(0, 1.98, -0.3, 0, 0.2), () => k.torno('liso', [[0.48, -0.2], [0.36, 0.2], [0.24, 0.52]], 0, 0, 0, BRONCE, 14, true))
  })
}
const PELAJES = ['#5b3423', '#2a2320', '#8a5a3a', '#d9cbb6'].map((c) => pintura(c, 0.95))
const CARETA = pintura('#e9e2d6', 0.95)
function vaca(k: Kit, x: number, z: number, giro: number, p: Pintura) {
  k.en(x, 0.2, z, giro, () => {
    k.caja('liso', 0, 1.02, 0, 0.6, 0.72, 1.55, p).caja('liso', 0, 1.24, 0.98, 0.34, 0.42, 0.5, p).caja('liso', 0, 1.22, 1.36, 0.27, 0.32, 0.42, CARETA).caja('liso', 0, 1.4, 1.16, 0.62, 0.1, 0.12, p)
    for (const [a, b] of [[-0.2, -0.62], [0.2, -0.62], [-0.2, 0.6], [0.2, 0.6]]) k.caja('liso', a, 0.34, b, 0.15, 0.7, 0.16, p, 'XxZz')
  })
}
function* corrales(k: Kit, pts: readonly P2[], fino: boolean): Generator<void> {
  const rng = seeded(1901)
  const [x0, x1, z0, z1] = [Math.min(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[1]))]
  const dentro = (x: number, z: number) => pts.every((a, i) => { const b = pts[(i + 1) % pts.length]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return ((x - a[0]) * (b[1] - a[1]) - (z - a[1]) * (b[0] - a[0])) / l < -11 })
  for (let x = x0; x < x1; x += 16) for (let z = z0; z < z1; z += 16) {
    if (![[0, 0], [15, 0], [0, 15], [15, 15]].every(([a, b]) => dentro(x + a, z + b))) continue
    if (Math.round((x - x0) / 16) % 4 === 1) { k.tramo(fino ? 'chapa' : 'liso', x + 1, x + 15, 5, 5.25, z, z + 16, CHAPA); if (fino) for (const [a, b] of [[1.5, 0.5], [14.5, 0.5]]) k.caja('liso', x + a, 2.6, z + b, 0.22, 5, 0.22, BRETE); continue }
    if (!fino) continue
    for (const y of [0.6, 1, 1.4]) k.caja('liso', x + 8, y, z, 16, 0.12, 0.06, BRETE).caja('liso', x, y, z + 8, 0.06, 0.12, 16, BRETE)
    for (let i = 0; i < 4; i++) k.caja('liso', x + i * 4, 0.9, z, 0.16, 1.7, 0.16, BRETE).caja('liso', x, 0.9, z + i * 4, 0.16, 1.7, 0.16, BRETE)
    if (rng() < 0.3) for (let i = 0; i < 6; i++) vaca(k, x + 3 + (i % 3) * 4.6 + rng() * 1.5, z + 4 + Math.floor(i / 3) * 6 + rng() * 2, rng() * 6.28, PELAJES[Math.floor(rng() * 4)])
    yield
  }
}

export function mataderos(city: City): Hito {
  const m = manzanaEn(city, -58.503, -34.6585)
  const mundo = contorno(m)
  const frente = lados(mundo).map((l) => ({ l, d: Math.hypot(l.x + 6330, l.z - 4770) })).sort((a, b) => a.d - b.d)[0].l
  const o = { x: frente.x - Math.cos(frente.giro) * 55, z: frente.z + Math.sin(frente.giro) * 55, giro: frente.giro }
  const [c, s] = [Math.cos(o.giro), Math.sin(o.giro)]
  const borde = mundo.map(([x, z]): P2 => { const [dx, dz] = [x - o.x, z - o.z]; return [c * dx - s * dz, s * dx + c * dz] })
  const atras: P2[] = encoger(borde, 0.5).map(([x, z]) => [x, Math.min(z, -RETIRO - 26)])
  return {
    id: 'mataderos', ...o, radio: 190, manzanas: [m],
    luces: [[-36, -18], [-12, -18], [12, -18], [36, -18], [0, -8]].map(([x, z]) => ({ x: o.x + c * x + s * z, z: o.z - s * x + c * z, radius: 15, color: '#ffc48a', power: 0.9 })),
    lejos(k) { k.piso('liso', borde, 0.18, pintura('#9a8a70', 1)); k.en(0, 0, -RETIRO, 0, () => { deUna(recova(k, false)) }); deUna(corrales(k, atras, false)); k.caja('liso', 0, 1.5, -9, 4.2, 3, 2.1, GRANITO).caja('liso', 0, 4.4, -9, 2.4, 2.4, 0.7, BRONCE) },
    *cerca(k) {
      k.piso('campo', borde, 0.17, TIERRA).tramo('cobble', -60, 60, 0.16, 0.2, -RETIRO + 0.2, -1, BALDOSA, 'Y').tramo('tiles', -47, 47, 0.18, 0.24, -RETIRO - 4.4, -RETIRO + 1.5, BALDOSA)
      yield* k.enPartes(0, 0, -RETIRO, 0, recova(k, true))
      yield
      k.en(0, 0, -9, 0, () => resero(k))
      k.torno('grass', [[7, 0.2], [6.8, 0.3], [4, 0.32]], 0, 0, -9, PASTO, 32)
      for (const x of [-40, -24, 24, 40]) { farol(k, x, -5, 0.2); banco(k, x + 5, -6, 0, 0.2); k.arbol(x - 6, -8, 9, 'tipa') }
      yield
      yield* corrales(k, atras, true)
    },
  }
}
