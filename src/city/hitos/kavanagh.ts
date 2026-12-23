import { type Rng, seeded } from '../../rules'
import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { encoger, lados } from './fachada'
import { type Kit, type P2, type Pintura, V, pintura } from './kit'
import { ACERO, BALDOSA, GRANITO, HIERRO, PASTO, vidrio } from './paleta'
import { type Hito, alMundo } from './sitios'
import { vecinos } from './vecinos'

const GRIS = pintura('#cfcabf', 1)
const HUNDIDO = pintura('#aaa599', 1)
const CORONA = pintura('#dedacf', 0.95)
const BASE = pintura('#a39e94', 0.6)
const FRANJA = pintura('#827f7a', 0.4, 0.1, '#ffc78a', 0.045)
const PERSIANA = ['#e6e3da', '#d3cfc4', '#bdb8ac', '#f0eee7'].map((c) => pintura(c, 0.8))
const PISO = 3.35
/** The prow points to the narrow end of the block: center and turn of the building inside the site. */
const PROA = { x: 0.3, z: -26, giro: 2.868 }

/** Right half of each outline, from the prow (+z) to the back, and the height where it ends. */
const NIVELES: { hasta: number; media: P2[] }[] = [
  { hasta: 45, media: [[2.7, 34], [6.2, 31.8], [8, 28], [8, 12.5], [11.5, 12.5], [11.5, -6], [20.5, -6], [20.5, -19], [12, -19], [12, -30]] },
  { hasta: 62, media: [[2.5, 23.5], [5.6, 21.6], [7.2, 18.4], [7.2, 11], [11.5, 11], [11.5, -6], [16, -6], [16, -18], [11, -18], [11, -28]] },
  { hasta: 82, media: [[2.3, 14.5], [5, 12.9], [6.4, 10], [6.4, 7], [10.3, 7], [10.3, -16], [8, -16], [8, -25]] },
  { hasta: 109, media: [[2.1, 9], [4.7, 7.5], [6, 5], [7.4, 5], [7.4, -12.5], [5, -12.5], [5, -16]] },
  { hasta: 116, media: [[1.8, 6], [4, 4.8], [5.2, 2.6], [5.2, -9.5]] },
  { hasta: 120, media: [[3, 1.5], [3, -7]] },
]
const contornoDe = (media: readonly P2[]): P2[] => [...[...media].reverse(), ...media.map(([x, z]): P2 => [-x, z])]
/** Window groups of a side: center, windows and step. */
function grupos(largo: number): { x: number; n: number; paso: number; pilar: number }[] {
  if (largo < 2.2) return []
  const n = Math.max(1, Math.round(largo / 6.9))
  const modulo = largo / n
  const ventanas = modulo < 3.2 ? 1 : modulo < 5.4 ? 2 : 3
  const pilar = Math.min(2, modulo * 0.3)
  return Array.from({ length: n }, (_, i) => ({ x: -largo / 2 + modulo * (i + 0.5), n: ventanas, paso: (modulo - pilar) / ventanas, pilar }))
}
function abertura(k: Kit, x: number, y: number, w: number, rng: Rng) {
  const h = 1.75
  k.caja('liso', x, y + h / 2, 0.02, w, h, 0.04, vidrio(rng, 0.42), 'Z')
  const r = rng()
  const baja = r < 0.3 ? 1 : r < 0.75 ? 0.25 + rng() * 0.5 : 0.12
  k.caja('liso', x, y + h - (h * baja) / 2, 0.05, w, h * baja, 0.05, PERSIANA[Math.floor(rng() * 4)], 'Zy')
  if (baja < 0.6) k.caja('liso', x, y + h * 0.42, 0.05, 0.06, h * 0.84, 0.04, HUNDIDO, 'XxZ')
  if (rng() < 0.12) k.caja('liso', x + (rng() - 0.5) * 0.3, y - 0.42, 0.42, 0.85, 0.6, 0.42, ACERO, 'XxZYy').caja('liso', x, y - 0.42, 0.64, 0.42, 0.42, 0.02, HIERRO, 'Z')
}
/** One side of a volume: recessed wall, full height piers and ribs, and a window per floor. */
function lienzo(k: Kit, largo: number, y0: number, y1: number, rng: Rng, corona: Pintura) {
  const g = grupos(largo)
  const pisos = Math.floor((y1 - y0 - 0.9) / PISO)
  const borde = (x0: number, x1: number, sale: number, p = GRIS) => k.tramo('plaster', x0, x1, y0, y1 + (sale > 0.3 ? 0.9 : 0), -0.1, sale, p, 'XxZY')
  const cortes = [-largo / 2, ...g.flatMap((q) => [q.x - (q.n * q.paso) / 2, q.x + (q.n * q.paso) / 2]), largo / 2]
  for (let i = 0; i < cortes.length; i += 2) if (cortes[i + 1] - cortes[i] > 0.05) borde(cortes[i], cortes[i + 1], 0.38)
  for (const q of g) {
    for (let j = 1; j < q.n; j++) { const x = q.x + (j - q.n / 2) * q.paso; borde(x - 0.13, x + 0.13, 0.26) }
    for (let f = 0; f < pisos; f++) for (let j = 0; j < q.n; j++) abertura(k, q.x + (j - (q.n - 1) / 2) * q.paso, y0 + 1.05 + f * PISO, q.paso - 0.3, rng)
  }
  k.tramo('plaster', -largo / 2, largo / 2, y1 - 0.1, y1 + 0.9, -0.25, 0.3, corona, 'XxZzY')
}
function planta(k: Kit, l: { largo: number }, i: number, total: number, rng: Rng) {
  k.tramo('concrete', -l.largo / 2, l.largo / 2, 0.1, 5.2, 0, 0.55, BASE, 'XxZY').tramo('liso', -l.largo / 2, l.largo / 2, 5.2, 5.45, 0, 0.7, CORONA, 'XxZYy')
  if (i === Math.floor(total / 2) - 1 || l.largo < 2.5) return
  const n = Math.max(1, Math.floor(l.largo / 4.4))
  for (let j = 0; j < n; j++) {
    const x = -l.largo / 2 + (l.largo * (j + 0.5)) / n
    const w = Math.min(2.6, l.largo * 0.6)
    k.caja('liso', x, 2.5, 0.56, w, 3, 0.05, vidrio(rng, 0.7), 'Z').caja('liso', x, 4.15, 0.62, w + 0.4, 0.22, 0.2, CORONA).caja('liso', x, 0.9, 0.62, w + 0.4, 0.16, 0.2, CORONA)
    for (const s of [-1, 1]) k.caja('liso', x + s * (w / 2 + 0.08), 2.5, 0.6, 0.16, 3.1, 0.14, CORONA, 'XxZ')
    k.caja('liso', x, 2.5, 0.6, 0.07, 3, 0.05, HIERRO, 'XxZ').caja('liso', x, 3.3, 0.6, w, 0.07, 0.05, HIERRO, 'ZYy')
  }
}
/** Main door on the flat face of the prow. */
function acceso(k: Kit) {
  k.en(0, 0, 34.55, 0, () => {
    k.tramo('liso', -2.2, 2.2, 0.15, 5.9, 0, 0.35, pintura('#4b4541', 0.2)).tramo('liso', -1.35, 1.35, 0.3, 4.6, 0.35, 0.37, vidrio(() => 0, 1), 'Z')
    for (const x of [-1.35, -0.45, 0.45, 1.35]) k.tramo('liso', x - 0.05, x + 0.05, 0.3, 4.6, 0.36, 0.46, ACERO, 'XxZ')
    for (const y of [0.35, 2.7, 4.6]) k.tramo('liso', -1.4, 1.4, y - 0.05, y + 0.05, 0.36, 0.46, ACERO, 'ZYy')
    k.tramo('liso', -2.7, 2.7, 4.85, 5.15, 0, 2.1, CORONA).tramo('liso', -2.5, 2.5, 4.83, 4.85, 0.3, 2, pintura('#fff2d8', 0.4, 0, '#ffd9a0', 4), 'y').tramo('liso', -2.6, 2.6, 0.1, 0.28, 0, 1.2, GRANITO)
  })
}
/** Garden terraces left by each step back. */
function terrazas(k: Kit, rng: Rng) {
  NIVELES.slice(0, -2).forEach(({ hasta, media }, i) => {
    const arriba = NIVELES[i + 1].media
    const [z0, z1] = [arriba[0][1] + 1.6, media[0][1] - 1.6]
    const [xa, xm] = [arriba.reduce((m, p) => Math.max(m, p[0]), 0), media.reduce((m, p) => Math.max(m, p[0]), 0)]
    const mata = (x: number, z: number, r: number) => k.torno('grass', [[r * 0.7, 0], [r, r * 0.7], [r * 0.7, r * 1.5], [0.01, r * 1.9]], x, hasta + 0.1, z, PASTO, 7, true)
    for (let j = 0; j < 9; j++) mata((rng() - 0.5) * 9, z0 + rng() * (z1 - z0), 0.7 + rng() * 0.8)
    if (xm - xa > 1.5) for (const s of [-1, 1]) for (let j = 0; j < 4; j++) mata(s * (xa + 0.9 + rng() * (xm - xa - 1.7)), -7.5 - rng() * 4, 0.7 + rng() * 0.7)
  })
}
function corona(k: Kit) {
  k.tubo('liso', V(0, 120, -3), V(0, 133, -3), 0.16, HIERRO, 8, 0.05)
  for (const s of [-1, 1]) {
    k.tramo('liso', s > 0 ? 5.22 : -5.9, s > 0 ? 5.9 : -5.22, 110.5, 115.4, -8.6, 1.4, HIERRO)
    for (let i = 0; i < 9; i++) k.tramo('plaster', s > 0 ? 5.8 : -6.3, s > 0 ? 6.3 : -5.8, 109, 116.6, -8.9 + i * 1.25, -8.5 + i * 1.25, CORONA)
  }
  k.tubo('liso', V(1.6, 120, -5), V(1.6, 122.6, -5), 1, HUNDIDO, 12, 1, true)
}

export function kavanagh(city: City): Hito {
  const m = manzanaEn(city, -58.3745, -34.5955)
  const o = { x: m.cx + 4, z: m.cz + 14, giro: 0.02 }
  const borde = contorno(m).map(([x, z]): P2 => [x - o.x, z - o.z])
  const frentes = lados(borde)
  const noche = (_x: number, y: number) => (y > 82 ? 0.34 : y > 0.3 ? 0.03 + 0.15 * Math.exp(-y / 8) : 0)
  return {
    id: 'kavanagh', ...o, radio: 65, manzanas: [m],
    luces: [[-30, 30], [10, 34], [26, 0]].map(([x, z]) => ({ ...alMundo(o, x, z), radius: 15, color: '#ffd2a0', power: 0.9 })),
    lejos(k) {
      k.piso('liso', borde, 0.18, GRANITO)
      k.prisma('liso', encoger([[21.6, 14], borde[2], borde[3], [-47.5, 14]], 0.2), 0.1, 17, pintura('#b5aa98', 1))
      k.en(PROA.x, 0, PROA.z, PROA.giro, () => {
        let y0 = 0.1
        for (const { hasta, media } of NIVELES) {
          const pts = contornoDe(media)
          k.prisma('liso', pts, y0, hasta + 0.9, pintura('#b9b4aa', 1))
          if (hasta < 118) for (const l of lados(pts)) k.en(l.x, 0, l.z, l.giro, () => { for (const g of grupos(l.largo)) k.caja('liso', g.x, (Math.max(5.4, y0 + 1) + hasta - 0.4) / 2, 0.06, g.n * g.paso, hasta - 0.4 - Math.max(5.4, y0 + 1), 0.04, FRANJA, 'Z') })
          y0 = hasta
        }
        k.tubo('liso', V(0, 120, -3), V(0, 133, -3), 0.2, HIERRO, 4)
      })
      k.bano(new Map(), '#ffe0b8', noche)
    },
    *cerca(k) {
      const rng = seeded(1936)
      k.piso('tiles', borde, 0.18, BALDOSA)
      const partes = function* () {
        let y0 = 0.1
        for (const [n, { hasta, media }] of NIVELES.entries()) {
          const pts = contornoDe(media)
          k.prisma('plaster', pts, y0, hasta, HUNDIDO, 'concrete')
          if (n < 5) for (const [i, l] of lados(pts).entries()) {
            k.en(l.x, 0, l.z, l.giro, () => { if (!n) planta(k, l, i, pts.length, rng); lienzo(k, l.largo, n ? y0 : 5.3, hasta, rng, n > 2 ? CORONA : GRIS) })
            yield
          }
          y0 = hasta
        }
        acceso(k); terrazas(k, rng); corona(k)
        yield
      }
      yield* k.enPartes(PROA.x, 0, PROA.z, PROA.giro, partes())
      yield* k.banoPartes(new Map(), '#ffe0b8', noche)
      yield* vecinos(k, borde, rng, { fondo: 10, min: 3, max: 5.4, ancho: 12.5, saltar: (i, x) => frentes[i].z - Math.sin(frentes[i].giro) * x < 14 })
    },
  }
}
