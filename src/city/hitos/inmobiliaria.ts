import { type Rng, seeded } from '../../rules'
import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { vano } from './clasico'
import { arqueria, balaustrada, balcon, columna, cornisa, lados } from './fachada'
import { type Kit, type P2, deUna, pintura } from './kit'
import { BALDOSA, HIERRO, PIZARRA, VIDRIO, vidrio } from './paleta'
import type { Hito } from './sitios'
import { vecinos } from './vecinos'

// La Inmobiliaria (1910), next to the Barolo: one long front on Av. de Mayo and a tower with a red dome on each corner.
const MURO = pintura('#cbc2ae', 1)
const CLARO = pintura('#ded7c7', 0.9)
const OSCURO = pintura('#9b8f7d', 1)
const ALERO = pintura('#5d554b', 1)
const ROJA = pintura('#a8322a', 0.55)
const FONDO_ROJO = pintura('#8f3a30', 1)
const HOJA = pintura('#6b5138', 0.7)
const LOCAL = pintura('#2c3230', 0.4, 0.2, '#ffc98a', 0.25)

const FONDO = 24
/** The corner towers cut this much from both streets. */
const OCHAVA = 7
/** Floor heights: shops, mezzanine, arcade, two floors with balconies, open gallery and roof. */
const [ENTREPISO, LOGIA, TERCERO, CUARTO, GALERIA, TECHO] = [5.2, 9.6, 14.4, 18.4, 22.4, 26]

/** One street front, centered on x = 0 and facing +z. */
function* frente(k: Kit, largo: number, fino: boolean, rng: Rng): Generator<void> {
  const [n, r] = [Math.max(3, Math.round(largo / 3.3)), largo / 2]
  const paso = largo / n
  const x = (i: number) => -r + paso * (i + 0.5)
  if (!fino) {
    for (let i = 0; i < n; i++) for (const [y, h] of [[0.3, 4], [ENTREPISO + 0.7, 2.6], [LOGIA + 0.6, 3.2], [TERCERO + 0.4, 2.7], [CUARTO + 0.4, 2.7], [GALERIA + 0.7, 2.2]]) k.caja('liso', x(i), y + h / 2, 0.03, y < 1 ? paso * 0.8 : 1.4, h, 0.06, y > GALERIA && i % 3 === 0 ? FONDO_ROJO : VIDRIO, 'Z')
    for (const [y, v] of [[LOGIA - 0.5, 0.9], [TERCERO, 0.3], [CUARTO, 0.3]]) k.tramo('liso', -r, r, y, y + 0.4, 0, v, CLARO, 'ZYy')
    return
  }
  for (let i = 0; i < n; i++) {
    k.caja('liso', x(i), 2.3, 0.04, paso * 0.78, 4.2, 0.08, LOCAL, 'XxZY').caja('liso', x(i), 3.5, 0.1, paso * 0.78, 0.12, 0.1, HIERRO)
    k.caja('plaster', x(i) - paso / 2, 2.6, 0.12, paso * 0.2, 5, 0.24, OSCURO, 'XxZ')
    vano(k, x(i), ENTREPISO + 0.6, 0, 1.5, 2.9, { hoja: HOJA, piedra: CLARO, vidrio: vidrio(rng, 0.4), arco: i % 3 === 1 })
    // The arcade is open in groups of three arches; a plain window stands between the groups.
    if (i % 4 === 3) vano(k, x(i), LOGIA + 0.8, 0, 1.4, 2.8, { hoja: HOJA, piedra: CLARO, vidrio: vidrio(rng, 0.4), corona: 'recta' })
    else {
      k.caja('liso', x(i), LOGIA + 2, 0.02, paso * 0.9, 3.2, 0.04, OSCURO, 'Z').caja('liso', x(i), LOGIA + 1.7, 0.05, 1.1, 2.6, 0.06, vidrio(rng, 0.5), 'Z')
      columna(k, x(i) - paso / 2, LOGIA + 0.1, 0.42, 0.15, 2.5, CLARO, 8)
    }
    for (const y of [TERCERO, CUARTO]) {
      vano(k, x(i), y + 0.35, 0, 1.25, 2.8, { hoja: HOJA, piedra: CLARO, vidrio: vidrio(rng, 0.45), arco: y === CUARTO, corona: y === TERCERO ? 'recta' : undefined })
      if (i % 2 === 0) balcon(k, x(i), y + 0.2, 0, 2.3, 0.75, 1, HIERRO, CLARO, 0.3)
    }
    k.caja('liso', x(i), GALERIA + 1.95, 0.02, paso, 2.5, 0.04, i % 3 ? OSCURO : FONDO_ROJO, 'Z').caja('liso', x(i), GALERIA + 1.8, 0.05, 1.1, 1.9, 0.06, vidrio(rng, 0.4), 'Z')
    for (const e of [0, 0.5]) columna(k, x(i) - paso / 2 + paso * e, GALERIA + 0.75, 0.3, 0.13, 2.4, CLARO, 8)
    yield
  }
  const grupos = Math.floor((n + 1) / 4)
  for (let g = 0; g < grupos; g++) arqueria(k, 'liso', x(g * 4 + 1), LOGIA + 2.3, 0.6, 3, paso, 2.2, paso * 0.8, 0.35, CLARO, 0.3)
  for (let e = -r + 0.4; e < r; e += 1.1) k.caja('liso', e, LOGIA - 0.55, 0.45, 0.3, 0.55, 0.9, OSCURO, 'XxZy')
  k.tramo('liso', -r, r, LOGIA - 0.3, LOGIA, 0, 1, CLARO).tramo('liso', -r, r, ENTREPISO - 0.1, ENTREPISO + 0.2, 0, 0.4, CLARO)
  k.tramo('liso', -r, r, GALERIA + 0.1, GALERIA + 0.75, 0, 0.45, CLARO)
  for (const y of [TERCERO, CUARTO]) k.tramo('liso', -r, r, y - 0.15, y + 0.12, 0, 0.2, CLARO, 'ZYy')
  cornisa(k, -r, r, TECHO - 0.7, 0, 0.5, 0.6, CLARO)
  yield
}

/** The attic rooms that rise over the long front. */
function mirador(k: Kit, x: number, fino: boolean): void {
  k.tramo(fino ? 'plaster' : 'liso', x - 5, x + 5, TECHO, 32, -9, 0.3, MURO, 'XxZz').tramo('liso', x - 5.7, x + 5.7, 32, 32.6, -9.7, 1, OSCURO)
  for (let i = -2; i <= 2; i++) {
    if (fino) vano(k, x + i * 1.85, TECHO + 1, 0.3, 1.2, 3.6, { arco: true, hoja: HOJA, piedra: CLARO })
    else k.caja('liso', x + i * 1.85, TECHO + 2.8, 0.33, 1.2, 3.4, 0.06, VIDRIO, 'Z')
  }
  if (fino) balaustrada(k, x - 5, x + 5, 32.6, 0.3, CLARO)
  else k.tramo('liso', x - 5, x + 5, 32.6, 33.5, 0.1, 0.4, CLARO)
}

function* torre(k: Kit, fino: boolean, rng: Rng): Generator<void> {
  const [a, seg, muro] = [4.4, fino ? 24 : 12, fino ? 'plaster' : 'liso'] as const
  k.tramo(muro, -a, a, 0.1, 28.4, -a, a, CLARO, 'XxZz').tramo(muro, -a + 0.3, a - 0.3, 28.4, 35, -a + 0.3, a - 0.3, OSCURO, 'XxZz')
  k.tramo('liso', -a - 0.5, a + 0.5, 28, 28.6, -a - 0.5, a + 0.5, CLARO)
  // The wide dark eave, then the open lantern with eight arches.
  k.tramo('liso', -a - 1.7, a + 1.7, 35, 35.5, -a - 1.7, a + 1.7, ALERO).tramo('liso', -a - 1, a + 1, 35.5, 36, -a - 1, a + 1, ALERO).tramo('liso', -3.7, 3.7, 36, 37.6, -3.7, 3.7, CLARO)
  k.torno('liso', [[3.2, 37.6], [3.2, 44.4], [3.6, 44.5], [4.2, 45], [4.2, 45.3], [3.2, 45.6]], 0, 0, 0, CLARO, 8, false, Math.PI / 8, Math.PI * 2 + Math.PI / 8)
  yield
  for (let i = 0; i < 8; i++) k.en(0, 0, 0, (i * Math.PI) / 4, () => {
    const z = 3.2 * Math.cos(Math.PI / 8)
    if (fino) { vano(k, 0, 38.3, z, 1.35, 5, { arco: true, hoja: HOJA, piedra: CLARO, vidrio: vidrio(rng, 0.6), marco: 0.18 }); columna(k, 1.22, 37.7, z + 0.12, 0.17, 6.6, CLARO, 8) } else k.caja('liso', 0, 40.8, z + 0.03, 1.4, 4.8, 0.06, VIDRIO, 'Z')
  })
  k.torno('liso', [[3.05, 45.5], [3.2, 46.6], [3.1, 47.9], [2.7, 49.2], [1.9, 50.3], [0.95, 50.9]], 0, 0, 0, ROJA, seg, true)
  k.torno('liso', [[1.1, 50.8], [0.85, 51.2], [0.75, 52.6], [1, 52.8], [0.5, 53.6], [0.16, 54.4], [0.1, 57.6], [0.01, 58]], 0, 0, 0, HIERRO, fino ? 10 : 6)
  yield
  const cara = () => {
    if (!fino) {
      for (const y of [6, 10.6, 15, 19]) k.caja('liso', 0, y + 1.4, a + 0.03, 1.8, 2.8, 0.06, VIDRIO, 'Z')
      k.caja('liso', 0, 31.6, a - 0.27, 3.6, 4, 0.06, VIDRIO, 'Z')
      return
    }
    k.caja('liso', 0, 2.3, a + 0.03, 3, 4.2, 0.06, LOCAL, 'Z')
    for (const [y, corona] of [[6, undefined], [10.6, 'triangulo'], [15, 'recta'], [19, 'recta']] as const) vano(k, 0, y, a, 1.6, 2.8, { hoja: HOJA, piedra: CLARO, vidrio: vidrio(rng, 0.45), corona })
    balcon(k, 0, 18.85, a, 2.8, 0.8, 1, HIERRO, CLARO, 0.3)
    for (const x of [-1.3, 0, 1.3]) vano(k, x, 23.6, a, 0.9, 2.6, { hoja: HOJA, piedra: CLARO, marco: 0.14 })
    for (const x of [-1.25, 0, 1.25]) vano(k, x, 29.6, a - 0.3, 0.95, x ? 3.4 : 4.2, { arco: true, hoja: HOJA, piedra: CLARO, marco: 0.16 })
    for (const y of [5, LOGIA - 0.3, TERCERO - 0.2, GALERIA + 0.2]) k.tramo('liso', -a - 0.25, a + 0.25, y, y + 0.35, a, a + 0.25, CLARO)
    for (let x = -a - 1.2; x <= a + 1.2; x += 0.8) k.caja('liso', x, 34.75, a + 0.6, 0.25, 0.45, 1.6, OSCURO)
    balaustrada(k, -3.7, 3.7, 36.2, 4.4, CLARO, 1.3)
    // Round window of the dome.
    k.con(k.giro(0, 47.5, 2.95, 0, Math.PI / 2 - 0.25), () => k.torno('liso', [[0.62, 0], [0.55, 0.3], [0.36, 0.3], [0.36, 0.12], [0.01, 0.12]], 0, 0, 0, CLARO, 14))
  }
  for (let i = 0; i < 4; i++) { k.en(0, 0, 0, (i * Math.PI) / 2, cara); yield }
}

function* edificio(k: Kit, W: number, fino: boolean): Generator<void> {
  const rng = seeded(1910)
  const r = W / 2
  const planta: P2[] = [[r, -FONDO], [r, -OCHAVA], [r - OCHAVA, 0], [-r + OCHAVA, 0], [-r, -OCHAVA], [-r, -FONDO]]
  k.prisma(fino ? 'plaster' : 'liso', planta, 0.1, TECHO, MURO, 'liso', PIZARRA)
  const alero: P2[] = [[r + 1.3, -FONDO], [r + 1.3, -OCHAVA], [r - OCHAVA, 1.3], [-r + OCHAVA, 1.3], [-r - 1.3, -OCHAVA], [-r - 1.3, -FONDO]]
  k.prisma('liso', alero, TECHO, TECHO + 0.45, ALERO).piso('liso', alero, TECHO + 0.46, PIZARRA)
  yield
  yield* k.enPartes(0, 0, 0, 0, frente(k, W - OCHAVA * 2, fino, rng))
  for (const s of [-1, 1]) {
    yield* k.enPartes(s * r, 0, -(FONDO + OCHAVA) / 2, (s * Math.PI) / 2, frente(k, FONDO - OCHAVA, fino, rng))
    mirador(k, s * 11, fino)
    yield
    yield* k.enPartes(s * (r - 4.9), 0, -4.9, Math.PI / 4, torre(k, fino, rng))
  }
}

const LUZ = '#ffd3a0'
const foco = (_x: number, y: number) => (y > 45 ? 0.55 : y > 28 ? 0.3 : 0.05 + 0.3 * Math.exp(-y / 8))

export function inmobiliaria(city: City): Hito {
  const m = manzanaEn(city, -58.38671, -34.60974)
  const borde = contorno(m).map(([x, z]): P2 => [x - m.cx, z - m.cz])
  const { l, i: norte } = lados(borde).map((l, i) => ({ l, i })).sort((a, b) => a.l.z - b.l.z)[0]
  const W = l.largo - 1
  // The other half of the block, behind the building, keeps ordinary houses.
  const [a, b, c, d] = [0, 1, 2, 3].map((j) => borde[(norte + j) % borde.length])
  const corte = (p: P2, q: P2): P2 => { const t = (FONDO + 0.5) / Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t] }
  const resto = [corte(a, d), corte(b, c), c, d]
  return {
    id: 'inmobiliaria', x: m.cx, z: m.cz, giro: 0, radio: 50, manzanas: [m],
    lejos(k) {
      k.prisma('liso', resto, 0.1, 15, pintura('#c2b7a4', 1), 'liso', PIZARRA)
      k.en(l.x, 0, l.z, l.giro, () => deUna(edificio(k, W, false)))
      k.bano(new Map(), LUZ, foco)
    },
    *cerca(k) {
      k.piso('tiles', borde, 0.18, BALDOSA)
      yield* vecinos(k, resto, seeded(1912), { fondo: 9, min: 3, max: 5, ancho: 11, saltar: (i) => i === 0 })
      const desde = k.marca()
      yield* k.enPartes(l.x, 0, l.z, l.giro, edificio(k, W, true))
      yield* k.banoPartes(desde, LUZ, foco)
    },
  }
}
