import { seeded } from '../../rules'
import { type City, toMeters } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { type Bandeja, FOCOS, cancha, cinta, grada, herradura, losa } from './estadio'
import { encoger, ventana } from './fachada'
import { deUna, type Kit, type P2, V, pintura } from './kit'
import { ACERO, GRAVA, HIERRO, HORMIGON, PASTO, vidrio } from './paleta'
import type { Hito } from './sitios'

const AZUL = pintura('#123a86', 0.62)
const AZUL_MURO = pintura('#17428f', 0.85)
const ORO = pintura('#f0b31c', 0.6)
const CEMENTO = pintura('#b5b0a4', 1)
const BLANCO = pintura('#e9e7df', 0.8)
const BANDEJAS: Bandeja[] = [{ d0: 0, y0: 1.6, d1: 10.5, y1: 8.4, filas: 17 }, { d0: 5.4, y0: 10.4, d1: 14, y1: 20.4, filas: 18 }, { d0: 9.4, y0: 22.2, d1: 17.4, y1: 34, filas: 19 }]
const C = herradura(57, 39, 17)
const BORDE = 17.8
const PALCOS = 30

/** Muro exterior con costillas, banda dorada y ventanas de circulación. */
function* muro(k: Kit): Generator<void> {
  cinta(k, C, [BORDE, 0.1], [BORDE, 13], AZUL_MURO, true, 'concrete')
  cinta(k, C, [BORDE, 13], [BORDE, 17.6], ORO, true, 'concrete')
  cinta(k, C, [BORDE, 17.6], [BORDE, 35.4], AZUL_MURO, true, 'concrete')
  cinta(k, C, [BORDE, 35.4], [BORDE - 0.5, 35.4], CEMENTO)
  cinta(k, C, [BORDE - 0.5, 34], [BORDE - 0.5, 35.4], AZUL, false)
  yield
  for (const [i, p] of C.entries()) {
    if (i % 2) continue
    if (i % 12 === 0) yield
    const q = (d: number, y: number) => V(p.x + p.nx * d, y, p.z + p.nz * d)
    k.barra('concrete', q(BORDE + 0.45, 0.1), q(BORDE + 0.45, 34.4), 0.9, CEMENTO, 0.7)
    k.en(p.x + p.nx * BORDE, 0, p.z + p.nz * BORDE, Math.atan2(p.nx, p.nz), () => {
      for (const y of [4.6, 8.8, 19.4, 24, 28.6]) k.caja('liso', 2.05, y + 1, 0.03, 2.5, 1.5, 0.08, HIERRO, 'Z')
      if (i % 4 === 0) k.caja('liso', 2.05, 1.7, 0.06, 2.9, 3.1, 0.12, HIERRO, 'XxZY')
    })
  }
}

/** Lado recto: torre de palcos vidriados. */
function* palcos(k: Kit, fino: boolean): Generator<void> {
  const [z0, z1] = [-56, -43]
  k.tramo(fino ? 'concrete' : 'liso', -74, 74, 0.1, PALCOS, z0, z1, AZUL_MURO).tramo('liso', -75, 75, 13, 17.4, z0 - 0.15, z1 + 0.02, ORO)
  k.tramo('liso', -74.6, 74.6, PALCOS, PALCOS + 1.3, z0 - 0.4, z1 + 2.4, BLANCO)
  if (!fino) return
  const rng = seeded(1940)
  for (const y of [5, 9.4, 18.6, 23.2]) {
    k.tramo('liso', -73, 73, y - 0.35, y, z1, z1 + 2.1, CEMENTO).tramo('liso', -73, 73, y, y + 0.9, z1 + 2, z1 + 2.12, ORO)
    for (let i = 0; i < 36; i++) { const x = -71 + i * 4.06; ventana(k, x, y + 0.2, z1, 3.3, 2.7, { vidrio: vidrio(rng, 0.7), marco: BLANCO }); k.tramo('liso', x + 1.9, x + 2.1, y, y + 3.6, z1, z1 + 2, AZUL); if (i % 9 === 8) yield }
  }
  k.en(0, 0, z0, Math.PI, () => {
    for (let i = 0; i < 24; i++) { const x = -69 + i * 6; k.caja('concrete', x, 15, 0.4, 0.8, PALCOS, 0.9, CEMENTO, 'XxZ'); for (const y of [4.4, 8.6, 18.6, 23]) k.caja('liso', x + 3, y + 1, 0.04, 3.6, 1.5, 0.08, vidrio(rng, 0.4), 'Z') }
  })
}

function luminarias(k: Kit) {
  for (const x of [-44, -15, 15, 44]) {
    k.en(x, PALCOS + 1.3, -44, 0, () => torreta(k, 9))
    k.en(x * 0.9, 35.4, 39 + BORDE - 1, Math.PI, () => torreta(k, 9))
  }
}
function torreta(k: Kit, w: number) {
  for (const x of [-w / 2 + 0.5, w / 2 - 0.5]) k.barra('liso', V(x, 0, 0), V(x, 5, 0.9), 0.22, HIERRO).barra('liso', V(x, 0, -1.8), V(x, 5, 0.9), 0.14, HIERRO)
  for (let j = 0; j < 3; j++) {
    k.barra('liso', V(-w / 2, 2.4 + j * 1.2, 0.6 + j * 0.16), V(w / 2, 2.4 + j * 1.2, 0.6 + j * 0.16), 0.12, HIERRO)
    for (let i = 0; i < 9; i++) k.caja('liso', -w / 2 + 0.5 + i * ((w - 1) / 8), 2.5 + j * 1.2, 0.85 + j * 0.16, 0.72, 0.72, 0.26, ACERO).caja('liso', -w / 2 + 0.5 + i * ((w - 1) / 8), 2.5 + j * 1.2, 0.99 + j * 0.16, 0.62, 0.62, 0.02, FOCOS, 'Z')
  }
}

export function bombonera(city: City): Hito {
  const m = manzanaEn(city, -58.3648, -34.6356)
  const o = { x: m.cx + 135, z: m.cz + 322 }
  const giro = Math.atan2(-0.895, 0.445)
  const [c, s] = [Math.cos(giro), Math.sin(giro)]
  const local = ([x, z]: P2): P2 => { const [dx, dz] = [x - o.x, z - o.z]; return [c * dx - s * dz, s * dx + c * dz] }
  const borde = contorno(m).map(local)
  const verde = pintura('#6c7c44', 1)
  const entrena = toMeters(-58.3672, -34.6318)
  const [ex, ez] = local([entrena.x, entrena.z])
  return {
    id: 'bombonera', x: o.x, z: o.z, giro, radio: 105, cercania: 0.5, manzanas: [m],
    luces: [[-60, 62], [0, 64], [60, 62], [-60, -62], [0, -64], [60, -62]].map(([x, z]) => ({ x: o.x + c * x + s * z, z: o.z - s * x + c * z, radius: 26, color: '#dfe8ff', power: 1.1 })),
    lejos(k) {
      k.piso('liso', borde, 0.18, verde)
      cancha(k, 0.25, false)
      for (const b of BANDEJAS) { cinta(k, C, [b.d0, b.y0], [b.d1, b.y1], b.filas === 18 ? ORO : AZUL, false); cinta(k, C, [b.d0, b.y0 - 1.1], [b.d0, b.y0], ORO, false) }
      cinta(k, C, [BORDE, 0.1], [BORDE, 13], AZUL_MURO); cinta(k, C, [BORDE, 13], [BORDE, 17.6], ORO); cinta(k, C, [BORDE, 17.6], [BORDE, 35], AZUL_MURO); cinta(k, C, [17.4, 34], [BORDE, 35], AZUL, false)
      deUna(palcos(k, false))
      k.bano(new Map(), '#dfe6ff', (_x, y) => (y > 0.2 ? 0.45 : 0))
    },
    *cerca(k) {
      k.piso('grass', encoger(borde, 0.5), 0.18, PASTO)
      k.tramo('concrete', -80, 80, 0.16, 0.2, -62, 62, HORMIGON, 'Y')
      yield
      cancha(k, 0.25, true)
      yield
      for (const [i, b] of BANDEJAS.entries()) {
        losa(k, C, b, CEMENTO, ORO)
        yield* grada(k, C, b, (f, t) => (t % 9 === 4 ? CEMENTO : i === 1 ? (f % 9 < 3 ? ORO : AZUL) : f % 12 > 9 ? ORO : AZUL), CEMENTO)
        yield
      }
      for (const [d, y0, y1] of [[10.5, 8.4, 11], [14, 20.4, 23]]) cinta(k, C, [d, y0], [d, y1], AZUL, false)
      yield
      yield* muro(k)
      yield
      yield* palcos(k, true)
      yield
      const luz = new Map(k.marca())
      luminarias(k)
      yield* k.banoPartes(new Map([...luz].map(([q]) => [q, 0])), '#e6ecff', (x, y, z) => (Math.abs(x) < 76 && z > -44 && z < 57.5 && y > 0.22 ? 0.95 : y > 0.2 ? 0.3 * Math.exp(-y / 14) : 0))
      yield
      k.en(ex, 0, ez, 0.4, () => { k.tramo('grass', -48, 48, 0.18, 0.2, -31, 31, { ...PASTO, c: PASTO.c.clone().multiplyScalar(0.8) }, 'Y') })
      const rng = seeded(1905)
      for (let i = 0; i < 46; i++) { const l = borde[Math.floor(rng() * borde.length)]; k.arbol(l[0] * 0.93 + (rng() - 0.5) * 8, l[1] * 0.93 + (rng() - 0.5) * 8, 7 + rng() * 5, rng() < 0.8 ? 'platano' : 'jacaranda') }
      k.caja('tiles', 0, 0.18, -60, 150, 0.06, 7, GRAVA)
      yield
    },
  }
}
