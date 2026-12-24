import { type Rng, seeded } from '../../rules'
import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { encoger } from './fachada'
import { convocar, presentar } from './elenco'
import { PELOS, TELAS } from './figuras'
import { type Kit, type P2, V, pintura } from './kit'
import { BALDOSA, HIERRO, HIERRO_VERDE, MADERA, PASTO } from './paleta'
import { PIEL, farolDoble, gente, guirnalda, persona, puestoFeria, sentado } from './santelmoCalle'
import type { Hito } from './sitios'

const ROJA = pintura('#a06555', 1)
const [LADRILLO, COPETE] = [pintura('#8c5a48', 0.95), pintura('#e6e0d2', 0.85)]
const LOSA = pintura('#c9c7c0', 0.9)
const HOJAS = ['#46592b', '#3d5026', '#516531'].map((c) => pintura(c, 1))
const TRONCO = pintura('#5b4b3a', 1)
const TELA = { azul: pintura('#2b4a78', 0.95), crema: pintura('#e5dcc6', 0.9), roja: pintura('#a3282a', 0.9), negra: pintura('#22242a', 0.9) }
const SOMBRILLAS = [TELA.azul, TELA.azul, TELA.crema, TELA.azul, TELA.roja]
const ARBOLES: readonly P2[] = [[-22, -13.5], [-8.5, -14.5], [8, -14.5], [21, -14.5], [-21.5, 14], [-9, 14.5], [8.5, 14.5], [22, 13.5]]
const FAROLES: readonly P2[] = [[-18, -11], [18, -12], [-18, 12], [19, 12]]
const MESAS: readonly (readonly [number, number, number])[] = [
  [-21.5, -7.5, 0], [-17.5, -6.6, 2], [-13.2, -7.4, 0], [-22, -2.6, 1], [-17.6, -1.8, 0], [-13, -2.4, 0], [-21.4, 2.6, 0], [-17.2, 3.2, 0], [-12.8, 2.6, 2], [-20.8, 7.8, 0], [-16.2, 8, 0],
  [13.4, -7.2, 0], [18.2, -7, 1], [22.4, -5.4, 0], [14, -2, 0], [19.4, -1.4, 0],
]
const PUESTOS: readonly (readonly [number, number, number])[] = [[12.6, 10.4, Math.PI], [16, 10.2, Math.PI], [22.6, 6.4, -Math.PI / 2], [22.8, 2.8, -Math.PI / 2], [-4.4, 11, Math.PI], [-1, 11.1, Math.PI], [2.4, 11, Math.PI]]

function sillaDirector(k: Kit, z: number, tela = TELA.azul): void {
  k.en(0, 0, z, 0, () => {
    k.caja('liso', 0, 0.45, 0, 0.44, 0.03, 0.38, tela).caja('liso', 0, 0.76, 0.2, 0.46, 0.2, 0.02, tela)
    for (const s of [-1, 1]) {
      k.barra('liso', V(s * 0.23, 0.02, 0.19), V(s * 0.23, 0.86, 0.2), 0.028, HIERRO).barra('liso', V(s * 0.23, 0.66, 0.2), V(s * 0.23, 0.66, -0.18), 0.04, MADERA)
      k.barra('liso', V(s * 0.22, 0.02, -0.17), V(-s * 0.22, 0.44, -0.17), 0.025, HIERRO)
    }
  })
}
function mesa(k: Kit, x: number, z: number, gente: number, tela: typeof ROJA, rng: Rng): void {
  k.en(x, 0.2, z, rng() * 3, () => {
    k.torno('liso', [[0.26, 0], [0.24, 0.03], [0.035, 0.06], [0.035, 0.72], [0.36, 0.73], [0.36, 0.76], [0.01, 0.765]], 0, 0, 0, HIERRO_VERDE, 12)
    for (const s of [-1, 1]) k.torno('liso', [[0.028, 0], [0.034, 0.12]], s * 0.13, 0.765, 0.1, TELA.crema, 6)
    for (let i = 0; i < 3; i++) k.en(0, 0, 0, i * 2.1 + 0.2, () => { sillaDirector(k, 0.72); if (i < gente) sentado(k, rng) })
    k.tubo('liso', V(0, 0.76, 0), V(0, 2.75, 0), 0.025, MADERA, 6)
    k.torno('liso', [[1.62, 2.02], [1.6, 2.2], [0.02, 2.72]], 0, 0, 0, tela, 8).torno('liso', [[0.02, 2.69], [1.58, 2.18], [1.6, 2.02]], 0, 0, 0, tela, 8)
  })
}
function muretes(k: Kit, pts: readonly P2[]): void {
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1])
    k.en(a[0], 0.2, a[1], Math.atan2(a[1] - b[1], b[0] - a[0]), () => {
      for (const [p, q] of [[1.5, l * 0.26], [l * 0.36, l * 0.64], [l * 0.74, l - 1.5]]) k.tramo('liso', p, q, 0, 0.4, -0.17, 0.17, LADRILLO, 'XxZz').tramo('liso', p - 0.05, q + 0.05, 0.4, 0.48, -0.23, 0.23, COPETE)
    })
  })
}
const TRAJE = pintura('#0f0d0d', 0.85)
/** The couple holds hands around the origin; near the camera they turn around it. */
function tango(k: Kit): void {
  k.en(0.45, 0.225, 0.475, 1.4, () => {
    gente(k, 0, 0, -0.295, 0, { torso: TRAJE, piernas: TRAJE, piel: PIEL[1], pelo: PELOS[0], sombrero: TELAS[7] }, { papel: 'tango', izq: [-0.12, -0.18, 0.44], der: [0.28, 0, 0.32], paso: 0.2 })
    gente(k, 0, 0, 0.295, Math.PI, { torso: TELA.roja, piernas: TRAJE, piel: PIEL[2], pelo: PELOS[1], pollera: TELA.roja, peinado: 'rodete' }, { papel: 'tangoElla', izq: [0.28, 0, 0.3], der: [0.02, 0.05, 0.42], paso: -0.16 })
  })
}
function bandoneon(k: Kit, x: number, z: number, giro: number): void {
  const caja = (en: Kit) => {
    for (const s of [-1, 1]) en.caja('liso', s * 0.2, 1.14, 0.34, 0.09, 0.24, 0.24, TELA.negra)
    en.caja('liso', 0, 1.14, 0.34, 0.31, 0.21, 0.21, TELA.roja, 'ZzYy')
  }
  k.en(x, 0.225, z, giro, () => {
    sillaDirector(k, 0, TELA.negra)
    gente(k, 0, 0, 0, Math.PI, { torso: COPETE, piernas: TELAS[7], piel: PIEL[0], pelo: PELOS[0], sombrero: TELAS[7], chaleco: TELA.negra }, { papel: 'bandoneon', izq: [0.02, -0.28, 0.34], der: [-0.02, -0.28, 0.34], sentado: true, aparte: caja })
  })
}

export function plazaDorrego(city: City): Hito {
  const m = manzanaEn(city, -58.3716, -34.6205)
  const borde = contorno(m).map(([x, z]): P2 => [x - m.cx, z - m.cz])
  const adentro = encoger(borde, 1.2)
  return {
    id: 'plaza-dorrego', x: m.cx, z: m.cz, giro: 0, radio: 35, manzanas: [m],
    luces: [[-18, -11], [18, -12], [-18, 12], [19, 12], [0, 0]].map(([x, z]) => ({ x: m.cx + x, z: m.cz + z, radius: 12, color: '#ffc98a', power: 0.9 })),
    lejos(k) {
      k.piso('liso', borde, 0.18, pintura('#8d8578', 1)).piso('liso', adentro, 0.2, pintura('#7a5045', 1)).tramo('liso', -6, 6, 0.2, 0.22, -5, 5, pintura('#a3a19b', 1), 'Y')
      ARBOLES.forEach(([x, z], i) => k.torno('liso', [[0.3, 0.2], [0.24, 4]], x, 0, z, TRONCO, 5).torno('liso', [[1.6, 3.4], [4.2, 5.6], [3.5, 8.6], [0.01, 10.4]], x, 0, z, HOJAS[i % 3], 7, true))
      MESAS.forEach(([x, z], i) => k.torno('liso', [[1.6, 2.22], [0.02, 2.92]], x, 0, z, SOMBRILLAS[i % 5], 6).torno('liso', [[0.3, 0.2], [0.36, 0.96]], x, 0, z, HIERRO_VERDE, 5))
      PUESTOS.forEach(([x, z, g], i) => k.en(x, 0.2, z, g, () => k.tramo('liso', -1.45, 1.45, 2.2, 2.5, -0.95, 1.2, i % 3 ? TELA.crema : TELA.azul).tramo('liso', -1.35, 1.35, 0, 0.9, 0.05, 0.75, TELA.crema, 'XxZzY')))
      muretes(k, encoger(borde, 1.7))
    },
    *cerca(k) {
      convocar(k, 'plaza-dorrego')
      const rng = seeded(1586)
      k.piso('cobble', borde, 0.18, BALDOSA).piso('tiles', adentro, 0.2, ROJA).tramo('concrete', -6, 6, 0.1, 0.22, -5, 5, LOSA, 'XxZzY')
      muretes(k, encoger(borde, 1.7))
      yield
      for (const [i, [x, z, g]] of MESAS.entries()) { mesa(k, x, z, g, SOMBRILLAS[i % 5], rng); if (i % 3 === 2 || g) yield }
      yield
      for (const [x, z] of ARBOLES) {
        k.arbol(x, z, 11 + rng() * 3, 'platano')
        for (const s of [-1, 1]) k.tramo('liso', x + s * 1.2 - 0.1, x + s * 1.2 + 0.1, 0.2, 0.42, z - 1.3, z + 1.3, LADRILLO).tramo('liso', x - 1.1, x + 1.1, 0.2, 0.42, z + s * 1.2 - 0.1, z + s * 1.2 + 0.1, LADRILLO)
        k.tramo('grass', x - 1.1, x + 1.1, 0.2, 0.34, z - 1.1, z + 1.1, PASTO, 'Y')
      }
      for (const [x, z] of FAROLES) farolDoble(k, x, z, 0.2, x * z > 0 ? 0.6 : -0.6)
      yield
      for (const [i, [x, z, g]] of PUESTOS.entries()) { puestoFeria(k, rng, x, z, 0.2, g, i % 3 ? TELA.crema : TELA.azul, i % 2 ? TELA.negra : TELA.crema, 'antiguo'); if (i % 2) yield }
      yield
      const postes = [[-6.4, -5.4], [6.4, -5.4], [6.4, 5.4], [-6.4, 5.4]].map(([x, z]) => V(x, 4, z))
      for (const [i, p] of postes.entries()) { k.tubo('liso', V(p.x, 0.2, p.z), p, 0.04, HIERRO_VERDE, 6); guirnalda(k, p, postes[(i + 1) % 4], 9, 0.5); if (i < 2) guirnalda(k, p, postes[i + 2], 12, 0.4) }
      tango(k)
      yield
      bandoneon(k, -4.2, -3.6, 0.8)
      persona(k, rng, 14.4, 0.2, 8.6, 0.1, { der: [0.05, -0.3, 0.36] }); persona(k, rng, 4.9, 0.2, 5.9, -2.4)
      yield
    },
    vivo: presentar,
  }
}
