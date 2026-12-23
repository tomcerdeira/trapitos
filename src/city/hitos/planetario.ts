import * as THREE from 'three'
import { seeded } from '../../rules'
import type { City } from '../city'
import { materialAgua } from '../terrain/agua'
import { contorno, manzanaEn } from '../terrain/lugares'
import { encoger } from './fachada'
import { deUna, type Kit, type P2, type Pintura, V, pintura } from './kit'
import { ACERO, BALDOSA, HORMIGON, PASTO, PIEDRA_OSCURA } from './paleta'
import { arboleda, banco, copasLejos, farol, mancha, sendero } from './parque'
import type { Hito } from './sitios'

const DOMO = pintura('#d7dbdc', 0.42, 0.25, '#8f7bff', 0.35)
const DOMO_B = pintura('#c3c8ca', 0.5, 0.25, '#7a8cff', 0.28)
const NERVIO = pintura('#eef0f0', 0.4, 0.3)
const AROLUZ = pintura('#f4f4f0', 0.35, 0, '#9d8bff', 5)
const VIDRIO = pintura('#10171b', 0.05, 0.2, '#ffcf96', 0.8)
const LAGO = pintura('#4c5240', 0.2)
const CY = 11.6
const R = 10

/** Faceted dome cap: alternating triangles like the real panels. */
function* domo(k: Kit, seg: number, filas: number): Generator<void> {
  const q = (i: number, j: number): [number, number, number] => {
    const [a, e] = [((i + (j % 2) / 2) / seg) * Math.PI * 2, (j / filas) * Math.PI * 0.5]
    return [Math.sin(a) * Math.cos(e) * R, CY + Math.sin(e) * R * 0.96, Math.cos(a) * Math.cos(e) * R]
  }
  const o = k.malla('liso')
  const tri = (a: [number, number, number], b: [number, number, number], c: [number, number, number], p: Pintura) => {
    const n = V(...b).sub(V(...a)).cross(V(...c).sub(V(...a))).normalize()
    const i = [a, b, c].map((v) => k.vert(o, v[0], v[1], v[2], n.x, n.y, n.z, 0, 0, p))
    o.tri(i[0], i[1], i[2])
  }
  for (let j = 0; j < filas; j++) for (let i = 0; i < seg; i++) {
    const s = j % 2
    const [a, b, c, d] = [q(i, j), q(i + 1, j), q(i + s, j + 1), q(i + s + 1, j + 1)]
    if (s) { tri(a, b, c, DOMO); tri(a, c, q(i, j + 1), DOMO_B) } else { tri(a, b, c, DOMO); tri(b, d, c, DOMO_B) }
    if (seg > 30) { k.barra('liso', V(...a), V(...c), 0.06, NERVIO); if (j) k.barra('liso', V(...a), V(...b), 0.06, NERVIO) }
    if (i % 12 === 11) yield
  }
}
function* cuerpo(k: Kit, fino: boolean): Generator<void> {
  const seg = fino ? 72 : 24
  yield* domo(k, fino ? 36 : 18, fino ? 9 : 5)
  k.torno('liso', [[10.1, CY + 0.35], [13.6, CY + 0.15], [14.2, CY - 0.25], [14.2, CY - 0.75], [13.4, CY - 1.1], [9.6, CY - 1.5]], 0, 0, 0, NERVIO, seg)
  k.torno('liso', [[10.3, CY + 0.36], [10.3, CY - 0.1]], 0, 0, 0, AROLUZ, seg)
  k.torno('liso', [[1.5, CY - 6.4], [5.2, CY - 5.2], [8.2, CY - 3.4], [9.6, CY - 1.5]], 0, 0, 0, HORMIGON, seg, true)
  k.torno('liso', [[3.9, 0.3], [3.9, 3.4]], 0, 0, 0, VIDRIO, fino ? 24 : 12).torno(fino ? 'concrete' : 'liso', [[5.4, 3.4], [5.6, 3.7], [5.2, 4.1], [3, 5.6]], 0, 0, 0, HORMIGON, seg)
  for (let i = 0; i < 3; i++) k.en(0, 0, 0, (i * Math.PI * 2) / 3 + 0.4, () => {
    for (const s of [-1, 1]) k.barra(fino ? 'concrete' : 'liso', V(s * 0.9, 0, 12.4), V(s * 3.1, CY - 1.4, 9.2), 0.95, HORMIGON, 1.3)
    k.barra(fino ? 'concrete' : 'liso', V(0, 0.4, 12.4), V(0, 5.6, 4), 0.9, HORMIGON, 0.8)
    k.caja('liso', 0, 0.35, 12.6, 3.6, 0.7, 2.2, HORMIGON)
  })
  if (!fino) return
  yield
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; k.barra('liso', V(Math.sin(a) * 3.95, 0.3, Math.cos(a) * 3.95), V(Math.sin(a) * 3.95, 3.4, Math.cos(a) * 3.95), 0.1, ACERO) }
  for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2; const p = (r: number, y: number) => V(Math.sin(a) * r, y, Math.cos(a) * r); k.barra('liso', p(14, CY + 0.1), p(14, CY + 1.15), 0.05, ACERO).barra('liso', p(10.2, CY + 0.4), p(14, CY + 0.16), 0.05, ACERO); if (i % 24 === 23) yield }
  k.torno('liso', [[14.04, CY + 1.12], [14.04, CY + 1.2]], 0, 0, 0, ACERO, 72)
}

export function planetario(city: City): Hito {
  const m = manzanaEn(city, -58.4117, -34.5697)
  const o = { x: m.cx + 30, z: m.cz + 5 }
  const borde = contorno(m).map(([x, z]): P2 => [x - o.x, z - o.z])
  const lago = mancha(-34, 58, 44, 27, 0.75)
  const claros: [number, number, number][] = [[0, 0, 24], [-34, 58, 46], [-16, 34, 30], [28, 27, 16], [46, 45, 16], [62, 61, 16]]
  return {
    id: 'planetario', x: o.x, z: o.z, giro: 0, radio: 150, manzanas: [m],
    luces: [[0, 14], [13, -8], [-13, -8], [0, 0]].map(([x, z]) => ({ x: o.x + x, z: o.z + z, radius: 20, color: '#a79bff', power: 1.1 })),
    lejos(k) {
      k.piso('liso', borde, 0.18, pintura('#66763f', 1)).piso('liso', lago, 0.17, LAGO)
      deUna(cuerpo(k, false))
      copasLejos(k, encoger(borde, 8), 110, claros, seeded(1967))
    },
    *cerca(k) {
      k.piso('grass', encoger(borde, 0.4), 0.18, PASTO)
      k.piso('concrete', mancha(-34, 58, 45.2, 28.2, 0.75), 0.2, PIEDRA_OSCURA)
      k.torno('tiles', [[24, 0.16], [23.8, 0.24], [4, 0.24]], 0, 0, 0, BALDOSA, 48)
      sendero(k, [[0, 22], [6, 60], [-6, 120], [-14, 160]], 5)
      sendero(k, [[22, -6], [80, -30], [140, -44]], 5)
      sendero(k, [[-22, -6], [-60, -30], [-88, -90]], 5)
      yield
      yield* cuerpo(k, true)
      yield
      const rng = seeded(1967)
      arboleda(k, encoger(borde, 7), 130, claros, ['tipa', 'platano', 'tipa', 'jacaranda'], rng)
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; farol(k, Math.sin(a) * 22.6, Math.cos(a) * 22.6, 0.24); if (i % 2) banco(k, Math.sin(a) * 21, Math.cos(a) * 21, a + Math.PI, 0.24) }
      yield
    },
    vivo(g) {
      const agua = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(lago.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2), materialAgua())
      agua.position.y = 0.23
      agua.receiveShadow = true
      g.add(agua)
      return () => {}
    },
  }
}
