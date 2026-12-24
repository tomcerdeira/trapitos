import * as THREE from 'three'
import { type Rng, seeded } from '../../rules'
import { cancha } from './estadio'
import { type Kit, type P2, type P3, type Pintura, V, pintura } from './kit'
import { HIERRO, MADERA } from './paleta'
import { arboleda, copasLejos } from './parque'

// What surrounds the stadium, in its own axes: training fields, pool club, rail line and square.

const BALASTO = pintura('#7a6a58', 1)
const RIEL = pintura('#a79a8c', 0.4, 0.7)
const ASFALTO = pintura('#56555a', 1)
const RAYA = pintura('#d9d7cf', 0.9)
const AGUA = pintura('#3fa9c9', 0.12)
const BORDE_PILETA = pintura('#e4dfd2', 0.8)
const DECK = pintura('#b98d6a', 1)
const VERDE = pintura('#3f8a68', 0.9)
const TECHO = pintura('#aeb4b6', 0.5, 0.3)
const AZUL = pintura('#123a94', 0.7)
const ORO = pintura('#e3a91a', 0.7)
const MURO = pintura('#c9c1b0', 1)
const SENDERO = pintura('#b9a98d', 1)
const AUTOS = ['#c9ccce', '#2c3036', '#8d2f2a', '#3b5f8c', '#e8e6df', '#6c7378', '#a58b55'].map((c) => pintura(c, 0.35, 0.3))
const JUNTA = pintura('#7f7a72', 1)
const TOLDO = pintura('#b5342b', 0.8)
const LUNA = pintura('#1a2126', 0.15, 0.2)

const VIAS: readonly P2[] = [[295, 77], [190, 75], [106, 77], [0, 71], [-122, 66], [-215, 62], [-290, 54], [-330, 44], [-385, 19], [-470, -28], [-555, -76], [-600, -105], [-645, -138], [-680, -185], [-694, -240]]
/** x, z, turn, scale. */
const CANCHAS = [[-186, 99, 0.05, 0.74], [-258, -75, Math.PI / 2, 0.94], [-334, -72, Math.PI / 2 - 0.18, 0.84], [-455, 30, 0.3, 0.72], [-848, -62, 0, 1]] as const
const PLAZA: readonly P2[] = [[-300, 62], [-380, 40], [-560, -55], [-598, -78], [-620, 30], [-440, 72], [-260, 108]]
const CLUB: readonly P2[] = [[-201, -55], [-115, -55], [-115, 52], [-203, 50]]
const FONDO: readonly P2[] = [[-960, -126], [-700, -248], [-650, -110], [-740, -112], [-775, 0], [-910, 2]]
const PREDIO: readonly P2[] = [[-222, 32], [-222, -190], [-418, -102], [-384, -22], [-362, -10]]
const VEREDA: readonly P2[] = [[100, 81], [292, 83], [292, 71], [100, 67]]

const tira = (k: Kit, pts: readonly P2[], ancho: number, y: number, p: Pintura, corrido = 0) => {
  const borde = pts.map(([x, z], i): [P2, P2] => {
    const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1])
    const [nx, nz] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]
    const q = (d: number): P2 => [x + nx * d, z + nz * d]
    return [q(corrido - ancho / 2), q(corrido + ancho / 2)]
  })
  for (let i = 1; i < borde.length; i++) {
    const [[a, b], [c, d]] = [borde[i - 1], borde[i]]
    const e = ([x, z]: P2): P3 => [x, y, z]
    k.quad('liso', e(c), e(a), e(b), e(d), p)
  }
}

function auto(k: Kit, x: number, z: number, giro: number, rng: Rng) {
  const p = AUTOS[Math.floor(rng() * AUTOS.length)]
  k.en(x, 0.2, z, giro, () => k.caja('liso', 0, 0.62, 0, 1.75, 0.75, 4.2, p, 'XxZzY').caja('liso', 0, 1.2, -0.2, 1.5, 0.5, 2.1, LUNA, 'XxZz').caja('liso', 0, 1.46, -0.2, 1.4, 0.06, 1.8, p))
}

function club(k: Kit, rng: Rng) {
  k.tramo('liso', -201, -160, 0.15, 0.2, -53, 48, ASFALTO, 'Y')
  for (let z = -49; z < 46; z += 2.7) for (const x of [-196, -181, -166]) {
    k.tramo('liso', x - 2.6, x + 2.6, 0.2, 0.215, z - 1.4, z - 1.3, RAYA, 'Y')
    if (rng() < 0.62) auto(k, x, z, Math.PI / 2 + (rng() < 0.5 ? Math.PI : 0), rng)
  }
  k.tramo('liso', -156, -118, 0.15, 0.2, -30, 26, DECK, 'Y')
  for (const [x, z, w, d] of [[-140, -14, 25, 12.5], [-128, 10, 12, 8], [-147, 11, 14, 14]]) k.tramo('liso', x - w / 2 - 0.7, x + w / 2 + 0.7, 0.2, 0.28, z - d / 2 - 0.7, z + d / 2 + 0.7, BORDE_PILETA, 'Y').tramo('liso', x - w / 2, x + w / 2, 0.28, 0.3, z - d / 2, z + d / 2, AGUA, 'Y')
  k.tramo('liso', -157, -118, 0.15, 0.22, 30, 49, VERDE, 'Y').tramo('liso', -137.6, -137.4, 0.22, 1.2, 30, 49, RAYA)
  k.tramo('liso', -156, -132, 0.15, 4.2, -52, -37, MURO, 'XxZz').tramo('liso', -156.6, -131.4, 4.2, 4.6, -52.6, -36.4, TECHO)
}

function gimnasio(k: Kit) {
  k.en(-262, 0, 4, 0.22, () => {
    k.tramo('liso', -23, 23, 0.1, 8, -10, 10, AZUL, 'XxZz').tramo('liso', -23.2, 23.2, 5.4, 6.6, -10.2, 10.2, ORO, 'XxZz')
    for (const s of [-1, 1]) k.quad('liso', [-24 * s, 7.8, 11 * s], [24 * s, 7.8, 11 * s], [24 * s, 11.4, 0], [-24 * s, 11.4, 0], TECHO)
  })
  k.tramo('liso', -224.5, -222.5, 0.1, 3.4, -126, -30, AZUL).tramo('liso', -224.5, -222.5, 3.4, 3.7, -126, -30, ORO)
}

function vias(k: Kit, fino: boolean) {
  tira(k, VIAS, 6.4, 0.2, BALASTO)
  for (const c of [-0.84, 0.84]) tira(k, VIAS, fino ? 0.09 : 0.22, fino ? 0.34 : 0.24, RIEL, c)
  if (!fino) return
  for (let i = 1; i < VIAS.length - 5; i++) {
    const [[ax, az], [bx, bz]] = [VIAS[i - 1], VIAS[i]]
    const l = Math.hypot(bx - ax, bz - az)
    for (let t = 0.4; t < l; t += 0.8) k.en(ax + ((bx - ax) * t) / l, 0, az + ((bz - az) * t) / l, Math.atan2(bx - ax, bz - az), () => k.caja('liso', 0, 0.24, 0, 2.5, 0.12, 0.24, MADERA, 'XxZzY'))
    k.en(ax, 0, az, Math.atan2(bx - ax, bz - az), () => k.barra('liso', V(3.6, 0, 0), V(3.6, 6.8, 0), 0.2, HIERRO))
  }
}

/** Pavement by the curved stands: joints, a painted fence, buses and food stalls. */
function explanada(k: Kit, rng: Rng) {
  for (let x = -94; x < 96; x += 6) k.tramo('liso', x, x + 0.16, 0.18, 0.2, 57.5, 64, JUNTA, 'Y')
  for (let z = -54; z < 64; z += 6) k.tramo('liso', 78, 95.5, 0.18, 0.2, z, z + 0.16, JUNTA, 'Y')
  for (let z = -53, i = 0; z < 62; z += 3.2, i++) if (i % 9 < 7) {
    k.caja('liso', 95, 0.75, z, 0.18, 1.3, 0.18, HIERRO, 'XxZz').caja('liso', 95, 1.1, z + 1.6, 0.08, 0.7, 3, i % 2 ? AZUL : ORO, 'XxY')
  }
  for (const [x, z, giro] of [[88, 50, 0.1], [84, 56, 0.35], [89, -48, 0]]) k.en(x, 0.2, z, giro, () => k.caja('liso', 0, 1.75, 0, 2.5, 2.9, 11, rng() < 0.5 ? RAYA : AZUL, 'XxZzY').caja('liso', 0, 2.3, 0, 2.54, 1, 9.8, LUNA, 'XxZz').caja('liso', 0, 0.9, 0, 2.56, 0.35, 11.04, ORO, 'XxZz'))
  for (const [x, z, p] of [[76, 58, ORO], [70, 61, AZUL], [91, 36, TOLDO], [91, -34, ORO], [64, 61.5, TOLDO]] as const) k.en(x, 0.18, z, rng() * 6, () => {
    k.caja('liso', 0, 0.55, 0, 2, 1.1, 1.2, MURO)
    for (const u of [-1.2, 1.2]) for (const v of [-1, 1]) k.barra('liso', V(u, 0, v), V(u, 2.3, v), 0.07, HIERRO)
    k.quad('liso', [-1.4, 2.3, 1.2], [1.4, 2.3, 1.2], [1.4, 2.75, 0], [-1.4, 2.75, 0], p).quad('liso', [1.4, 2.3, -1.2], [-1.4, 2.3, -1.2], [-1.4, 2.75, 0], [1.4, 2.75, 0], p)
  })
}

export function* barrioXeneize(k: Kit, fino: boolean): Generator<void> {
  const rng = seeded(1905)
  vias(k, fino)
  yield
  for (const [x, z, giro, s] of CANCHAS) {
    k.con(new THREE.Matrix4().makeRotationY(giro).scale(V(s, 1, s)).setPosition(x, 0, z), () => cancha(k, 0.22, fino, 3, 3))
    yield
  }
  club(k, rng)
  gimnasio(k)
  explanada(k, rng)
  tira(k, [[-262, 92], [-330, 76], [-400, 68], [-520, 48], [-600, 20]], 2.6, 0.21, SENDERO)
  tira(k, [[-300, 66], [-400, 34], [-500, -16], [-590, -62]], 2.6, 0.21, SENDERO)
  yield
  const claros = CANCHAS.map(([x, z, , s]): [number, number, number] => [x, z, 48 * s])
  const lugares = [[PLAZA, 62], [CLUB, 0], [FONDO, 64], [PREDIO, 20], [VEREDA, 16]] as const
  for (const [pts, n] of lugares) {
    if (fino) arboleda(k, pts, n, claros, ['platano', 'tipa', 'jacaranda'], rng, [7, 13])
    else copasLejos(k, pts, n, claros, rng)
  }
  if (fino) for (const [x, z] of [[92, 14], [92, -2], [92, -18], [50, 61], [36, 61], [22, 61], [8, 61], [-20, 61], [-50, 61]]) k.arbol(x, z, 8, 'platano')
  for (let z = -52; z < 50; z += 11) { const p: P2[] = [[-159, z], [-157, z], [-157, z + 1], [-159, z + 1]]; if (fino) k.arbol(-158, z, 8, 'platano'); else copasLejos(k, p, 1, [], rng) }
  yield
}
