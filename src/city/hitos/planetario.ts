import * as THREE from 'three'
import { type Rng, seeded } from '../../rules'
import type { City } from '../city'
import { materialAgua } from '../terrain/agua'
import { contorno, manzanaEn } from '../terrain/lugares'
import { encoger } from './fachada'
import { Kit, type P2, V, deUna, pintura } from './kit'
import { ACERO, HIERRO, HORMIGON, PASTO, PIEDRA_OSCURA } from './paleta'
import { araucaria, arboleda, banco, camino, copasLejos, farol, mancha, mata, palmera, roca } from './parque'
import { VIOLETA, cascara, cuerpo, iluminado, materiales, moverLed } from './planetarioCuerpo'
import type { Hito } from './sitios'

const LAGO = pintura('#4c5240', 0.2)
const PLAZA = pintura('#dcd8cd', 0.9)
const BORDE_AZUL = pintura('#8d9fa9', 0.9)
const LAJA = pintura('#cbc3b2', 1)
const PILETA = pintura('#3b6a84', 0.15)
const BARANDA = pintura('#d9dbd8', 0.5, 0.2)
const METEORITO = pintura('#4a3a2f', 0.6, 0.35)
const PIEDRA = pintura('#a39a8a', 0.95)
const CELESTE = pintura('#7fb2dd', 0.85)
const BLANCO = pintura('#f2f1ec', 0.85)
/** The entrance looks at the corner from which the player arrives. */
const EJE = Math.PI / 4
const HEX = 32.4
const REJA = 27.5

const hexagono = (z: number, r: number): P2[] => Array.from({ length: 6 }, (_, i): P2 => { const a = -((i + 0.5) * Math.PI) / 3; return [Math.sin(a) * r, z + Math.cos(a) * r] })

function* reja(k: Kit, a: P2, b: P2): Generator<void> {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1])
  const n = Math.round(l / 0.15)
  k.en((a[0] + b[0]) / 2, 0.2, (a[1] + b[1]) / 2, Math.atan2(a[1] - b[1], b[0] - a[0]), () => {
    for (const y of [0.22, 1.5]) k.caja('liso', 0, y, 0, l, 0.045, 0.04, HIERRO, 'ZzYy')
    for (let i = 0; i <= n; i++) k.caja('liso', -l / 2 + (i * l) / n, 0.9, 0, 0.028, 1.7, 0.02, HIERRO, i % 2 ? 'Zz' : 'XxZz')
    for (const x of [-l / 2, l / 2]) k.caja('liso', x, 0.95, 0, 0.09, 1.9, 0.09, HIERRO)
  })
  yield
}
/** Bridge railing with its pattern of linked rectangles. */
function baranda(k: Kit, x: number, z0: number, z1: number) {
  const n = Math.round((z1 - z0) / 1.1)
  const w = (z1 - z0) / n
  k.en(x, 0.28, (z0 + z1) / 2, Math.PI / 2, () => {
    for (const y of [0.12, 0.98]) k.caja('liso', 0, y, 0, z1 - z0, 0.05, 0.05, BARANDA)
    for (let i = 0; i < n; i++) {
      const c = -(z1 - z0) / 2 + (i + 0.5) * w
      for (const s of [-1, 1]) k.caja('liso', c + s * w * 0.27, 0.55, 0, 0.035, 0.46, 0.035, BARANDA, 'XxZz').caja('liso', c, 0.55 + s * 0.23, 0, w * 0.56, 0.035, 0.035, BARANDA, 'ZzYy')
      k.caja('liso', c - w / 2, 0.55, 0, 0.05, 1.1, 0.05, BARANDA, 'XxZz').caja('liso', c - w * 0.385, 0.55, 0, w * 0.23, 0.035, 0.035, BARANDA, 'ZzYy').caja('liso', c + w * 0.385, 0.55, 0, w * 0.23, 0.035, 0.035, BARANDA, 'ZzYy')
    }
  })
}
function relojes(k: Kit) {
  for (const s of [-1, 1]) k.torno('concrete', [[2.1, 0.18], [2.1, 0.3], [0.01, 0.31]], s * 8.4, 0, 25.2, HORMIGON, 28)
  k.geo('concrete', new THREE.SphereGeometry(1.05, 24, 16).translate(-8.4, 1.3, 25.2), HORMIGON, 3)
  k.geo('liso', new THREE.TorusGeometry(1.1, 0.05, 6, 28).rotateY(0.5).rotateX(0.5).translate(8.4, 1.5, 25.2), ACERO)
  k.geo('liso', new THREE.TorusGeometry(1.1, 0.04, 6, 28).rotateX(1.5).translate(8.4, 1.5, 25.2), ACERO)
  k.tubo('liso', V(8.4, 0.3, 24.6), V(8.4, 2.5, 25.9), 0.04, ACERO, 6)
}
function mastil(k: Kit, x: number, z: number) {
  k.tubo('liso', V(x, 0.2, z), V(x, 10.4, z), 0.07, BLANCO, 8, 0.04)
  const n = 8
  const q = (i: number, j: number): [number, number, number] => [x + 0.05 + (i / n) * 2.3, 9.9 - j * 0.48 - (i / n) ** 2 * 0.7, z + Math.sin(i * 0.95) * 0.16 * (i / n)]
  for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [q(i, j + 1), q(i + 1, j + 1), q(i + 1, j), q(i, j)]
    k.quad('liso', a, b, c, d, j === 1 ? BLANCO : CELESTE).quad('liso', b, a, d, c, j === 1 ? BLANCO : CELESTE)
  }
}
/** Bridge, hexagonal plaza, fence and what stands around the entrance, with +z towards the visitor. */
function* entrada(k: Kit, rng: Rng): Generator<void> {
  k.torno('liso', [[15.2, 0.21], [9, 0.21]], 0, 0, 0, PILETA, 48).torno('concrete', [[15.5, 0.17], [15.5, 0.34], [15.2, 0.34], [15.2, 0.2]], 0, 0, 0, HORMIGON, 48)
  k.tramo('tiles', -3.35, 3.35, 0.16, 0.34, 9.4, HEX - 7, PLAZA)
  k.piso('concrete', hexagono(HEX, 13), 0.23, BORDE_AZUL).piso('tiles', hexagono(HEX, 8.5), 0.3, PLAZA)
  for (const s of [-1, 1]) baranda(k, s * 3.25, 11.5, HEX - 7.6)
  relojes(k)
  mastil(k, -6.2, 36)
  yield
  const h = hexagono(HEX, 13)
  const v = [...h].sort((a, b) => b[1] - a[1])
  const [i0, d0] = v[0][0] < v[1][0] ? [v[0], v[1]] : [v[1], v[0]]
  yield* reja(k, i0, [-2.6, i0[1]])
  yield* reja(k, [2.6, d0[1]], d0)
  const a0 = Math.atan2(13, HEX)
  yield* reja(k, [-13, HEX], i0)
  yield* reja(k, d0, [13, HEX])
  const n = 26
  const r = (t: number) => { const a = a0 + (Math.PI * 2 - 2 * a0) * t; const q = Math.hypot(13, HEX) - (Math.hypot(13, HEX) - REJA) * Math.min(1, Math.min(t, 1 - t) * 9); return [Math.sin(a) * q, Math.cos(a) * q] as P2 }
  for (let i = 0; i < n; i++) yield* reja(k, r(i / n), r((i + 1) / n))
  for (const [x, z, t] of [[-4.9, 22.6, 0.95], [4.9, 21.8, 0.8], [5.6, 24, 0.55]]) roca(k, x, 0.2, z, t, METEORITO, rng, 'liso')
  yield
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + 0.3 + rng() * 0.15
    if (Math.cos(a) < 0.92) mata(k, Math.sin(a) * (18 + rng() * 7), Math.cos(a) * (18 + rng() * 7), 1.4 + rng() * 0.9, rng)
    if (i % 4 === 3) yield
  }
}

const ARAUCARIAS: readonly [number, number, number][] = [[-25, 16, 17], [27, 14, 18], [-31, -6, 15]]
export function planetario(city: City): Hito {
  const m = manzanaEn(city, -58.4117, -34.5697)
  const o = { x: m.cx + 30, z: m.cz + 5 }
  const borde = contorno(m).map(([x, z]): P2 => [x - o.x, z - o.z])
  const lago = mancha(-6, 68, 42, 24, 0.75)
  const claros: [number, number, number][] = [[0, 0, 41], [-34, 58, 30], [-8, 66, 30], [18, 88, 27], [-16, 34, 30], [28, 27, 20], [46, 45, 18], [62, 61, 18]]
  const obra: { cupula: Kit; led: Kit } = { cupula: new Kit(), led: new Kit() }
  return {
    id: 'planetario', x: o.x, z: o.z, giro: 0, radio: 150, manzanas: [m],
    luces: [[0, 14], [13, -8], [-13, -8], [0, 0]].map(([x, z]) => ({ x: o.x + x, z: o.z + z, radius: 20, color: '#a79bff', power: 1.1 })),
    lejos(k) {
      k.piso('liso', borde, 0.18, pintura('#66763f', 1)).piso('liso', lago, 0.2, LAGO)
      k.en(0, 0, 0, EJE, () => {
        deUna(cuerpo(k, false))
        deUna(iluminado(k, false, VIOLETA))
        k.piso('liso', hexagono(HEX, 13), 0.21, PLAZA)
        for (const [x, z, h] of ARAUCARIAS) deUna(araucaria(k, x, z, h, seeded(h), false))
      })
      copasLejos(k, encoger(borde, 8), 110, claros, seeded(1967))
    },
    *cerca(k) {
      obra.cupula = new Kit(); obra.led = new Kit()
      k.piso('grass', encoger(borde, 0.4), 0.18, PASTO)
      k.piso('concrete', mancha(-6, 68, 43.4, 25.4, 0.75), 0.2, PIEDRA_OSCURA)
      camino(k, 'cobble', [[31, 31], [44, 45], [62, 63]], [15, 8, 13], LAJA)
      camino(k, 'cobble', Array.from({ length: 33 }, (_, i): P2 => { const [a, r] = [EJE + 0.36 + i * 0.1739, 31.5 + 8 * Math.max(0, 1 - Math.min(i, 32 - i) / 5)]; return [Math.sin(a) * r, Math.cos(a) * r] }), [4.4], LAJA)
      camino(k, 'cobble', [[32, -8], [60, -26], [92, -34], [128, -44]], [4.4], LAJA)
      camino(k, 'cobble', [[-30, -14], [-56, -30], [-72, -56], [-80, -84]], [4.4], LAJA)
      camino(k, 'cobble', [[-33, 4], [-64, 14], [-92, 40], [-112, 66]], [4.4], LAJA)
      yield
      yield* k.enPartes(0, 0, 0, EJE, cuerpo(k, true))
      yield* cascara(obra.cupula, 96, 24)
      yield* iluminado(obra.led, true)
      const rng = seeded(1967)
      yield* k.enPartes(0, 0, 0, EJE, entrada(k, rng))
      for (const [x, z, h] of ARAUCARIAS) yield* k.enPartes(0, 0, 0, EJE, araucaria(k, x, z, h, seeded(h), true))
      arboleda(k, encoger(borde, 7), 130, claros, ['tipa', 'platano', 'tipa', 'jacaranda'], rng)
      const orilla = mancha(-6, 68, 42.7, 24.7, 0.75, 88)
      for (const [i, [x, z]] of orilla.entries()) { roca(k, x + rng() * 1.6 - 0.8, 0.12, z + rng() * 1.6 - 0.8, 0.2 + rng() ** 2 * 0.6, PIEDRA, rng); if (i % 20 === 19) yield }
      for (const i of [4, 6, 30, 32, 35, 56, 58, 61, 63]) { mata(k, orilla[i][0], orilla[i][1], 1.5 + rng() * 0.6, rng, true); if (i > 40) yield }
      for (const [x, z] of [[27, 98], [-34, 38], [-44, 54], [14, 108], [-38, 86]]) { palmera(k, x, z, 8 + rng() * 3, rng); yield }
      for (let i = 0; i < 26; i++) { const [a, r] = [EJE + 1.1 + rng() * 1.2, 38 + rng() * 26]; roca(k, Math.sin(a) * r, 0.14, Math.cos(a) * r, 0.4 + rng() * 0.6, PIEDRA, rng) }
      yield
      for (let i = 1; i < 14; i++) { const a = EJE + 0.42 + (i / 14) * 5.5; farol(k, Math.sin(a) * 36, Math.cos(a) * 36, 0.18); if (i % 2) banco(k, Math.sin(a + 0.09) * 36, Math.cos(a + 0.09) * 36, a + Math.PI, 0.18); if (i % 4 === 3) yield }
      for (const [x, z] of [[41, 53], [53, 41], [56, 68], [68, 56]]) farol(k, x, z, 0.18)
      yield
    },
    vivo(g) {
      const mat = materiales()
      for (const [k, q] of [[obra.cupula, mat.cascara], [obra.led, mat.led]] as const) {
        const malla = new THREE.Mesh(k.geometria('liso'), q)
        malla.rotation.y = EJE
        malla.castShadow = malla.receiveShadow = true
        g.add(malla)
      }
      const agua = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(lago.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2), materialAgua())
      agua.position.y = 0.23
      agua.receiveShadow = true
      g.add(agua)
      return (f) => moverLed(f.t)
    },
  }
}
