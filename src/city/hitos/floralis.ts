import * as THREE from 'three'
import type { Frame } from '../../core/types'
import { U } from '../../core/uniforms'
import { seeded } from '../../rules'
import type { City } from '../city'
import { materialAgua } from '../terrain/agua'
import { contorno, manzanaEn } from '../terrain/lugares'
import { encoger } from './fachada'
import { Kit, type P2, V, pintura } from './kit'
import { material } from './materiales'
import { ACERO, BALDOSA, HORMIGON, PASTO } from './paleta'
import { arboleda, banco, copasLejos, farol, sendero } from './parque'
import type { Hito } from './sitios'

const PETALO = pintura('#e6e9ea', 0.2, 0.82)
const DORSO = pintura('#c9ced0', 0.3, 0.75)
const COSTILLA = pintura('#8d9497', 0.35, 0.9)
const JUNTA = pintura('#737b7f', 0.5, 0.6)
const PISTILO = pintura('#c9a65c', 0.28, 0.9, '#ff9a52', 0.8)
const BORDE = pintura('#8f897d', 0.8)
const LARGO = 19
const BISAGRA = 3.1
const CERRADA = 0.12
const ABIERTA = 0.66

/** Petal point: u across (-1..1), v from base to tip. */
function hoja(u: number, v: number): [number, number, number] {
  const ancho = 5.3 * Math.sin(Math.PI * Math.min(1, 0.13 + v * 0.87)) ** 0.72 * (1 - 0.25 * v) + 0.35
  const punta = v > 0.62 ? Math.sqrt(Math.max(0.004, 1 - ((v - 0.62) / 0.38) ** 2)) : 1
  const x = u * ancho * punta
  return [x, v * LARGO * (1 - 0.06 * u * u), 1.9 * Math.sin(v * 2.5) - (x * x) / 13.5 + v * v * 1.6]
}
function petalo(k: Kit, nu: number, nv: number, fino: boolean) {
  const o = k.malla('liso')
  const e = 0.02
  for (const cara of [1, -1]) {
    const base = o.nv
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const [u, v] = [(i / nu) * 2 - 1, j / nv]
      const p = hoja(u, v)
      const [a, b] = [V(...hoja(u + e, v)).sub(V(...hoja(u - e, v))), V(...hoja(u, Math.min(1, v + e))).sub(V(...hoja(u, Math.max(0, v - e))))]
      const n = a.cross(b).normalize().multiplyScalar(cara)
      k.vert(o, p[0] + n.x * 0.09, p[1] + n.y * 0.09, p[2] + n.z * 0.09, n.x, n.y, n.z, u, v, cara > 0 ? PETALO : DORSO)
      if (!i || !j) continue
      const q = base + j * (nu + 1) + i
      if (cara > 0) { o.tri(q - nu - 2, q - nu - 1, q); o.tri(q - nu - 2, q, q - 1) } else { o.tri(q - nu - 2, q, q - nu - 1); o.tri(q - nu - 2, q - 1, q) }
    }
  }
  const linea = (f: (t: number) => [number, number], w: number, n = 14, z = -0.16, p = COSTILLA) => { for (let i = 0; i < n; i++) { const [a, b] = [hoja(...f(i / n)), hoja(...f((i + 1) / n))]; k.barra('liso', V(a[0], a[1], a[2] + z), V(b[0], b[1], b[2] + z), w, p) } }
  linea((t) => [0, t * 0.97], 0.4)
  if (!fino) return
  for (const s of [-0.55, 0.55]) linea((t) => [s, 0.04 + t * 0.86], 0.16)
  for (let j = 1; j < 9; j++) linea((t) => [(t * 2 - 1) * 0.94, j / 9.6], 0.12, 10)
  // Joints of the metal sheets, on the outer side
  for (const q of [-0.66, -0.33, 0, 0.33, 0.66]) linea((t) => [q, 0.03 + t * 0.9], 0.04, 18, 0.1, JUNTA)
  for (let j = 1; j < 12; j++) linea((t) => [(t * 2 - 1) * 0.97, j / 12.4], 0.04, 12, 0.1, JUNTA)
}
const abertura = (a: number, i: number) => new THREE.Matrix4().makeRotationY((i / 6) * Math.PI * 2 + 0.3).multiply(new THREE.Matrix4().makeRotationX(a)).setPosition(Math.sin((i / 6) * Math.PI * 2 + 0.3) * 0.9, BISAGRA, Math.cos((i / 6) * Math.PI * 2 + 0.3) * 0.9)

function centro(k: Kit) {
  k.torno('liso', [[2.6, 0.2], [2.2, 0.9], [1.25, 1.5], [1.1, 2.7], [1.7, 3.3], [0.01, 3.6]], 0, 0, 0, ACERO, 32, true)
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + 0.4
    const p = V(Math.sin(a) * 1.7, 9.6 + (i % 2) * 0.7, Math.cos(a) * 1.7)
    k.tubo('liso', V(0, 3.2, 0), p, 0.13, PISTILO, 10, 0.1).torno('liso', [[0.1, 0], [0.32, 0.5], [0.26, 1.3], [0.01, 1.55]], p.x, p.y - 0.1, p.z, PISTILO, 14, true)
  }
}

export function floralis(city: City): Hito {
  const m = manzanaEn(city, -58.3939, -34.5816)
  const o = { x: 3676, z: -3722 }
  const borde = contorno(m).map(([x, z]): P2 => [x - o.x, z - o.z])
  const claros: [number, number, number][] = [[0, 0, 42], [-38, 48, 16], [-52, 66, 16], [-62, 79, 14]]
  return {
    id: 'floralis', x: o.x, z: o.z, giro: 0, radio: 130, manzanas: [m],
    luces: [[0, 0], [16, 0], [-16, 0], [0, 17], [0, -17]].map(([x, z]) => ({ x: o.x + x, z: o.z + z, radius: 18, color: '#ff8f7a', power: 1 })),
    lejos(k) {
      k.piso('liso', borde, 0.18, pintura('#66763f', 1))
      k.torno('liso', [[21.5, 0.2], [21.5, 0.6], [20.6, 0.6], [20.6, 0.35], [0.01, 0.35]], 0, 0, 0, BORDE, 32)
      for (let i = 0; i < 6; i++) k.con(abertura(0.72, i), () => petalo(k, 5, 7, false))
      k.bano(new Map(), '#ff9c86', (_x, y, _z) => (y > 1 ? 0.7 : 0))
      copasLejos(k, encoger(borde, 7), 90, claros, seeded(2002))
    },
    *cerca(k) {
      k.piso('grass', encoger(borde, 0.4), 0.18, PASTO)
      k.torno('concrete', [[21.6, 0.16], [21.6, 0.66], [20.5, 0.66], [20.5, 0.2], [0.01, 0.2]], 0, 0, 0, HORMIGON, 72)
      yield
      k.torno('tiles', [[30, 0.16], [29.9, 0.22], [21.6, 0.22]], 0, 0, 0, BALDOSA, 64)
      sendero(k, [[0, 30], [10, 80], [30, 130]], 5)
      sendero(k, [[-29, 4], [-90, 10], [-150, 8]], 5)
      sendero(k, [[26, -14], [70, -50]], 5)
      yield
      centro(k)
      yield
      const rng = seeded(2002)
      arboleda(k, encoger(borde, 6), 90, claros, ['tipa', 'platano', 'jacaranda', 'tipa'], rng)
      yield
      for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; farol(k, Math.sin(a) * 28.6, Math.cos(a) * 28.6, 0.22); if (i % 2) banco(k, Math.sin(a) * 27, Math.cos(a) * 27, a + Math.PI, 0.22) }
      yield
    },
    vivo(g) {
      const k = new Kit()
      petalo(k, 20, 28, true)
      k.bano(new Map(), '#ff8d78', (_x, y) => 1.1 - y * 0.045)
      const flor = new THREE.InstancedMesh(k.geometria('liso'), material('liso'), 6)
      flor.castShadow = flor.receiveShadow = true
      flor.frustumCulled = false
      const agua = new THREE.Mesh(new THREE.CircleGeometry(20.55, 64).rotateX(-Math.PI / 2), materialAgua())
      agua.position.y = 0.52
      agua.receiveShadow = true
      g.add(flor, agua)
      let a = -1
      return (f: Frame) => {
        const meta = THREE.MathUtils.lerp(ABIERTA, CERRADA, THREE.MathUtils.smoothstep(U.uNight.value, 0.15, 0.85))
        const nuevo = a < 0 ? meta : THREE.MathUtils.damp(a, meta, 0.6, f.dt)
        if (Math.abs(nuevo - a) < 1e-4) return
        a = nuevo
        for (let i = 0; i < 6; i++) flor.setMatrixAt(i, abertura(a, i))
        flor.instanceMatrix.needsUpdate = true
      }
    },
  }
}
