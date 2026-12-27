import { type Rng, seeded } from '../../rules'
import { type Kit, type P2, type Pintura, pintura } from './kit'
import { arboleda, copasLejos } from './parque'

// The land behind the arcades: park, sports club and the old cattle pens, today full of parked cars. Meters from the square: x along the avenue, -z to the back.
const [TIERRA, PASTO, ASFALTO, CORDON, CHAPA, OXIDO, MURO, BLANCO] = ['#a4937a', '#6f8a3e', '#6d6a66', '#bdb6a8', '#a8a49a', '#76503f', '#b9ac9b', '#e2dfd6'].map((c) => pintura(c, 1))
const [CANCHA, SINTETICO, HOCKEY, SECA] = ['#4f7f33', '#2c4a34', '#a8a268', '#a98a5e'].map((c) => pintura(c, 1))
const AUTOS = ['#e4e4e2', '#b9bcbf', '#3a3d42', '#8a1f1f', '#2f4a73', '#c9c4b8'].map((c) => pintura(c, 0.4, 0.2))
const PINO = pintura('#8f8a84', 1)

/** Center, half size and turn. */
const CANCHAS: readonly (readonly [number, number, number, number, number, Pintura])[] = [
  [-50, -150, 48, 30, Math.PI / 4, CANCHA], [1.4, -108, 25, 15.5, 0, SINTETICO], [63, -141, 27, 46, 0, HOCKEY], [741, -182, 50, 40, 0, SECA],
]
const EDIFICIOS: readonly (readonly [number, number, number, number, number, number, Pintura])[] = [
  [-93, -168, 42, 17, 8, Math.PI / 4, BLANCO], [-277, -318, 42, 40, 9, 0, BLANCO], [-157, -308, 60, 24, 8, 0, BLANCO], [582, -34, 60, 45, 8, 0, CHAPA], [181, -175, 166, 40, 7.5, 0, OXIDO],
]
const PARQUE: readonly P2[] = [[-355, -12], [-125, -12], [-125, -285], [-355, -285]]
const FONDO: readonly P2[] = [[-30, -47], [62, -47], [62, -88], [-30, -88]]
const MONTE: readonly P2[] = [[540, -70], [690, -70], [690, -330], [540, -330]]
const BORDE: readonly P2[] = [[-355, -10], [-70, -10], [-70, -15], [-355, -15]]
const ESQUINA: readonly P2[] = [[67, -14], [94, -14], [94, -84], [67, -84]]
const VEREDA: readonly P2[] = [[70, -6], [800, -6], [800, -11], [70, -11]]
const ARBOLEDAS: readonly (readonly [readonly P2[], number])[] = [[PARQUE, 85], [FONDO, 22], [MONTE, 60], [ESQUINA, 12], [BORDE, 24], [VEREDA, 44]]
const CORRALES = { x0: 98, x1: 540, z0: -330, z1: -14 }
const FUENTE = [-274, -86, 26] as const

function auto(k: Kit, rng: Rng, x: number, z: number, fino: boolean): void {
  const p = AUTOS[Math.floor(rng() * AUTOS.length)]
  if (!fino) return void k.tramo('liso', x - 0.85, x + 0.85, 0.3, 1.25, z - 2, z + 2, p, 'Y')
  k.caja('liso', x, 0.75, z, 1.7, 0.7, 4.1, p, 'XxZzY').caja('liso', x, 1.3, z - 0.2, 1.5, 0.5, 2, p, 'XxZzY')
}
function* corrales(k: Kit, fino: boolean): Generator<void> {
  const rng = seeded(1901)
  const { x0, x1, z0, z1 } = CORRALES
  const galpon = (x: number, z: number, m: number) => x > 98 - m && x < 264 + m && z > -195 - m && z < -155 + m
  for (let x = x0; x < x1; x += 29) {
    for (let z = z0; z < z1 - 40; z += 46) {
      if (galpon(x, z + 20, 22)) continue
      // A long roof over the fence, then the pens on both sides.
      k.tramo('liso', x - 1.6, x + 1.6, 3.4, 3.65, z, z + 40, rng() < 0.6 ? OXIDO : CHAPA)
      if (fino) for (let i = 0; i <= 5; i++) k.caja('liso', x, 1.8, z + i * 8, 0.2, 3.4, 0.2, PINO, 'XxZz').caja('liso', x + 13, 1, z + i * 8, 23, 0.16, 0.12, MURO, 'YZz').caja('liso', x + 13, 1.5, z + i * 8, 23, 0.16, 0.12, MURO, 'YZz')
      for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) if (rng() < 0.42) auto(k, rng, x + 4.5 + j * 2.9, z + 4 + i * 8, fino)
    }
    yield
  }
}

/** Near and far draw the same places; far away the cars, fences and trees are simpler. `borde` is the outline of the block. */
export function* predio(k: Kit, borde: readonly P2[], fino: boolean): Generator<void> {
  k.piso('liso', borde, 0.18, TIERRA)
  k.tramo('liso', -372, -122, 0.2, 0.42, -345, -6, PASTO, 'Y').tramo('liso', -122, 72, 0.2, 0.42, -345, -46, PASTO, 'Y').tramo('liso', -112, -66, 0.2, 0.62, -100, -5, ASFALTO, 'Y').tramo('liso', 545, 690, 0.2, 0.42, -345, -62, PASTO, 'Y')
  for (const [x, z, a, l, giro, p] of CANCHAS) k.en(x, 0, z, giro, () => {
    k.tramo('liso', -a, a, 0.2, 0.7, -l, l, p, 'Y')
    const raya = (x0: number, x1: number, z0: number, z1: number) => k.tramo('liso', x0, x1, 0.2, 0.95, z0, z1, BLANCO, 'Y')
    for (const s of [-1, 1]) { raya(-a + 2, a - 2, s * (l - 2) - 0.15, s * (l - 2) + 0.15); raya(s * (a - 2) - 0.15, s * (a - 2) + 0.15, -l + 2, l - 2) }
    if (a > l) raya(-0.15, 0.15, -l + 2, l - 2); else raya(-a + 2, a - 2, -0.15, 0.15)
  })
  for (const [x, z, a, l, h, giro, p] of EDIFICIOS) k.en(x, 0, z, giro, () => {
    k.tramo('liso', -a / 2, a / 2, 0.2, h, -l / 2, l / 2, p === OXIDO ? MURO : p).tramo('liso', -a / 2 - 0.6, a / 2 + 0.6, h, h + 0.4, -l / 2 - 0.6, l / 2 + 0.6, p === BLANCO ? CORDON : p)
  })
  const [fx, fz, fr] = FUENTE
  k.torno('liso', [[fr, 0], [fr, 0.4], [0.01, 0.4]], fx, 0.42, fz, CORDON, 28).torno('liso', [[fr * 0.62, 0], [fr * 0.62, 0.3], [0.01, 0.3]], fx, 0.82, fz, pintura('#6f93a3', 0.3), 28)
  yield
  const rng = seeded(1889)
  for (let x = -108; x < -68; x += 3) for (const z of [-55, -66, -80, -92]) if (rng() < 0.75) auto(k, rng, x, z, fino)
  yield
  yield* corrales(k, fino)
  // The wall on the street, in short pieces and open in front of the square.
  for (let i = 0; i < borde.length; i++) {
    const [a, b] = [borde[i], borde[(i + 1) % borde.length]]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1])
    const n = Math.max(1, Math.round(l / 12))
    for (let j = 0; j < n; j++) {
      const [x, z] = [a[0] + ((b[0] - a[0]) * (j + 0.5)) / n, a[1] + ((b[1] - a[1]) * (j + 0.5)) / n]
      if (Math.abs(x) > 66 || z < -60) k.en(x, 0, z, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), () => k.caja('liso', 0, 1.35, 0, l / n + 0.1, 2.4, 0.25, MURO, 'XxZzY').caja('liso', 0, 2.6, 0, l / n + 0.1, 0.12, 0.4, CORDON))
    }
  }
  yield
  const claros = [[fx, fz, fr + 4]] as const
  for (const [i, [pts, n]] of ARBOLEDAS.entries()) {
    if (fino) arboleda(k, pts, n, claros, ['tipa', 'platano', 'tipa'], seeded(77 + i))
    else copasLejos(k, pts, n, claros, seeded(77 + i))
  }
  yield
}
