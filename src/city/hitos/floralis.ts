import * as THREE from 'three'
import type { Frame } from '../../core/types'
import { U } from '../../core/uniforms'
import { type Rng, seeded } from '../../rules'
import type { City } from '../city'
import { materialAgua } from '../terrain/agua'
import { contorno, manzanaEn } from '../terrain/lugares'
import { encoger } from './fachada'
import { Kit, type P2, type P3, type Pintura, V, deUna, pintura } from './kit'
import { material } from './materiales'
import { ACERO, HIERRO_VERDE, HORMIGON, PASTO } from './paleta'
import { arboleda, banco, camino, copasLejos, mata } from './parque'
import type { Hito } from './sitios'

const ROJO = '#ff2606'
const CARAS = [
  { cielo: new THREE.Color('#f4f7fa'), suelo: new THREE.Color('#97a184'), r: 0.07, luz: null },
  { cielo: new THREE.Color('#e3ebf4'), suelo: new THREE.Color('#c6cfd6'), r: 0.12, luz: new THREE.Color(ROJO) },
]
const ARBOLES = new THREE.Color('#5a6355')
const JUNTA = pintura('#565e62', 0.5, 0.7)
const CANTO = pintura('#f3f5f6', 0.22, 0.9)
const PISTILO = pintura('#b9bec0', 0.2, 0.9, ROJO, 0.5)
const ANTERA = pintura('#4a4038', 0.4, 0.6, '#ff6a30', 1.2)
const EMBUDO = [0.2, 0.06].map((f) => pintura('#dfe3e4', 0.16, 0.92, '#ffd98a', f))
const MURO = pintura('#a29c8e', 1)
const SENDA = pintura('#a57f72', 1)
const ARBUSTO = [pintura('#4d6334', 1), pintura('#71894a', 1), pintura('#35461f', 1)]
const CERCO_LEJOS = pintura('#3c4a29', 1)
const FOCO = pintura('#f2f4ee', 0.4, 0, '#ffe6bd', 9)
const FOCO_VERDE = pintura('#8fa89a', 0.4, 0, '#18ff70', 3)

const { smoothstep } = THREE.MathUtils
const LARGO = 18
const BISAGRA = 4.75
const RADIO = 1.9
const CERRADA = 0.15
const ABIERTA = 0.72
const PILETA = 20
const GIRO = 0.3
/** The main path and its fan-shaped plaza look at the corner from which the player arrives. */
const EJE = Math.atan2(-90, 78)

/** Middle skin of the petal, closed: u across (-1..1), v from the hinge to the blunt top. */
function hoja(u: number, v: number): THREE.Vector3 {
  const punta = Math.max(0, (v - 0.9) / 0.1)
  const x = u * (0.85 + 3.15 * Math.sin((Math.PI * v) / 1.2) ** 0.95) * (1 - 0.1 * punta * punta)
  const panza = 6.1 * Math.sin(Math.PI * Math.min(1, v * 0.86) ** 0.82) ** 0.92 + v * 0.6
  return V(x, v * LARGO - 1.1 * Math.abs(u) ** 3 * v ** 8 - 0.35 * u * u * v, panza - (x * x) / 13)
}
function normal(u: number, v: number): THREE.Vector3 {
  const e = 0.01
  const [v0, v1] = [Math.max(0, v - e), Math.min(1, v + e)]
  return hoja(u + e, v).sub(hoja(u - e, v)).cross(hoja(u, v1).sub(hoja(u, v0))).normalize()
}
const espesor = (u: number, v: number) => 0.07 + 0.2 * (1 - u ** 6) * Math.min(1, v * 6) * Math.min(1, (1 - v) * 14)

function* petalo(k: Kit, nu: number, nv: number, fino: boolean): Generator<void> {
  const o = k.malla('liso')
  for (const [cara, c] of CARAS.entries()) {
    const s = cara ? -1 : 1
    const base = o.nv
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const [u, v] = [(i / nu) * 2 - 1, j / nv]
      const n = normal(u, v).multiplyScalar(s)
      const p = hoja(u, v).addScaledVector(n, espesor(u, v))
      // Sheet metal is never flat: the reflection waves from panel to panel
      const onda = fino ? 0.035 : 0
      const m = V(n.x + onda * Math.sin(p.x * 2.6 + p.y * 1.3), n.y + onda * Math.sin(p.y * 2.1 + p.x * 0.9 + 1), n.z + onda * Math.sin(p.y * 1.7 - p.x * 2.2)).normalize()
      const alto = n.y * Math.cos(ABIERTA) - n.z * Math.sin(ABIERTA) + 0.035 * Math.sin(p.x * 3.1 + p.y) + 0.035 * Math.sin(p.x * 6.3 + 2)
      const tinte = c.suelo.clone()
      if (cara) tinte.lerp(c.cielo, smoothstep(alto, -0.75, 0.1))
      else tinte.lerp(ARBOLES, smoothstep(alto, -0.46, -0.36)).lerp(c.cielo, smoothstep(alto, -0.24, -0.16))
      const w: Pintura = { c: tinte, r: c.r, m: 0.95, g: c.luz && c.luz.clone().multiplyScalar(0.22 + 0.4 * v - 0.1 * u * u) }
      k.vert(o, p.x, p.y, p.z, m.x, m.y, m.z, u, v, w)
      if (!i || !j) continue
      const q = base + j * (nu + 1) + i
      const b = q - nu - 1
      if (cara) { o.tri(b - 1, q, b); o.tri(b - 1, q - 1, q) } else { o.tri(b - 1, b, q); o.tri(b - 1, q, q - 1) }
      if (i === nu && j % 5 === 0) yield
    }
  }
  const n = fino ? 30 : 8
  const canto = [...Array.from({ length: n + 1 }, (_, i) => [-1, i / n]), ...Array.from({ length: fino ? 9 : 2 }, (_, i, l = fino ? 10 : 3) => [((i + 1) / l) * 2 - 1, 1]), ...Array.from({ length: n + 1 }, (_, i) => [1, 1 - i / n])].map(([u, v]) => hoja(u, v))
  for (let i = 1; i < canto.length; i++) k.tubo('liso', canto[i - 1], canto[i], 0.13, CANTO, fino ? 7 : 4)
  yield
  if (!fino) return
  const junta = (cara: number, f: (t: number) => P2, m: number) => {
    const p = (t: number) => { const [u, v] = f(t); return hoja(u, v).addScaledVector(normal(u, v), cara * (espesor(u, v) + 0.006)) }
    for (let i = 0; i < m; i++) k.barra('liso', p(i / m), p((i + 1) / m), 0.03, JUNTA, 0.02)
  }
  for (const cara of [1, -1]) {
    for (const u of [-0.5, 0, 0.5]) junta(cara, (t) => [u, 0.03 + t * 0.94], 20)
    yield
    for (let j = 1; j < 9; j++) junta(cara, (t) => [(t * 2 - 1) * 0.98, j / 9], 10)
    yield
  }
}
const abertura = (a: number, i: number) => { const g = (i / 6) * Math.PI * 2 + GIRO; return new THREE.Matrix4().makeRotationY(g).multiply(new THREE.Matrix4().makeRotationX(a)).setPosition(Math.sin(g) * RADIO, BISAGRA, Math.cos(g) * RADIO) }

/** Round stem and fluted funnel that holds the hinges. */
function tallo(k: Kit, seg: number) {
  k.torno('liso', [[1.5, 0.4], [1.5, 0.85], [0.7, 0.95], [0.66, 2.7]], 0, 0, 0, ACERO, 24)
  const p = (i: number, t: number): P3 => { const a = (i / seg) * Math.PI * 2; const r = 0.75 + 1.85 * t ** 0.85 + (i % 2 ? -0.09 : 0.09) * (0.35 + t); return [Math.sin(a) * r, 2.6 + t * 2.3, Math.cos(a) * r] }
  for (let i = 0; i < seg; i++) for (const [a, b] of [[0, 0.45], [0.45, 1]]) k.quad('liso', p(i, a), p(i + 1, a), p(i + 1, b), p(i, b), EMBUDO[i % 2])
  k.torno('liso', [[2.6, 4.9], [0.01, 5.05]], 0, 0, 0, ACERO, 24)
}
function estambres(k: Kit) {
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4
    const alto = 8.6 + (i % 2) * 1.1
    const q = (t: number) => V(Math.sin(a) * (0.35 + 2.3 * t * t), 4.9 + alto * t - 0.5 * t ** 4, Math.cos(a) * (0.35 + 2.3 * t * t))
    for (let j = 0; j < 8; j++) k.tubo('liso', q(j / 8), q((j + 1) / 8), 0.17 - j * 0.008, PISTILO, 9, 0.162 - j * 0.008)
    const p = q(1)
    k.con(k.giro(p.x, p.y, p.z, a, 0.35), () => k.torno('liso', [[0.1, -0.1], [0.3, 0.25], [0.34, 0.8], [0.22, 1.5], [0.01, 1.75]], 0, 0, 0, ANTERA, 14, true))
  }
}
function* pileta(k: Kit): Generator<void> {
  k.torno('concrete', [[PILETA + 0.8, 0.1], [PILETA + 0.8, 0.88], [PILETA + 0.65, 0.95], [PILETA, 0.95], [PILETA, 0.4]], 0, 0, 0, MURO, 96)
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; k.en(Math.sin(a) * (PILETA + 0.4), 0.95, Math.cos(a) * (PILETA + 0.4), a, () => k.caja('concrete', 0, 0.09, 0, 1.1, 0.18, 0.5, HORMIGON).caja('liso', 0, 0.1, -0.26, 0.9, 0.1, 0.02, pintura('#dfe6e2', 0.3, 0, '#fff0c8', 3), 'z')) }
  yield
}
/** Ring of shrubs against the wall, open where the main path arrives. */
function* cerco(k: Kit, rng: Rng): Generator<void> {
  const [n, m] = [220, 8]
  const o = k.malla('grass')
  const abre = 0.14
  const alto = (i: number, j: number) => (j === 0 || j === m ? 0 : Math.sin((j / m) * Math.PI) ** 0.5 * (0.74 + 0.16 * Math.sin(i * 1.9 + j * 2.3) + 0.12 * Math.sin(i * 0.7 - j * 1.4) + 0.17 * Math.sin(i * 4.1 + j * 3.7)))
  const q = (i: number, j: number) => { const a = EJE + abre + ((Math.PI * 2 - abre * 2) * i) / n; const r = 21 + (j / m) * 4.6 + 0.2 * Math.sin(i * 2.7 + j); return V(Math.sin(a) * r, 0.17 + alto(i, j), Math.cos(a) * r) }
  const base = o.nv
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    const p = q(i, j)
    const u = q(i, Math.min(m, j + 1)).sub(q(i, Math.max(0, j - 1)))
    const v = q(i + 1, j).sub(q(i - 1, j))
    const w = u.cross(v).normalize()
    if (w.y < 0) w.negate()
    k.vert(o, p.x, p.y, p.z, w.x, w.y, w.z, p.x / 2, p.z / 2, ARBUSTO[(i * 5 + j * 7 + ((i * j) % 5)) % 3])
    if (!i || !j) continue
    const e = base + i * (m + 1) + j
    const d = e - m - 1
    o.tri(d - 1, d, e); o.tri(d - 1, e, e - 1)
  }
  yield
  for (let i = 0; i < 90; i++) {
    const a = EJE + abre + 0.03 + rng() * (Math.PI * 2 - abre * 2 - 0.06)
    const r = 21.8 + rng() * 3
    mata(k, Math.sin(a) * r, Math.cos(a) * r, 0.7 + rng() * 0.4, rng)
    if (i % 5 === 4) yield
  }
}
function columna(k: Kit, x: number, z: number) {
  k.tubo('liso', V(x, 0.15, z), V(x, 9, z), 0.1, HIERRO_VERDE, 8, 0.06)
  for (let i = 0; i < 3; i++) k.en(x, 9, z, i * 2.094, () => k.barra('liso', V(0, 0, 0), V(0, 0.25, 0.8), 0.05, HIERRO_VERDE).caja('liso', 0, 0.27, 1, 0.34, 0.12, 0.55, ACERO, 'XxZzY').caja('liso', 0, 0.21, 1, 0.3, 0.02, 0.5, FOCO, 'y'))
}

const anillo = (r: number, n = 73): P2[] => Array.from({ length: n }, (_, i): P2 => [Math.sin((i / (n - 1)) * 6.2832) * r, Math.cos((i / (n - 1)) * 6.2832) * r])
const rumbo = (a: number, r: number): P2 => [Math.sin(a) * r, Math.cos(a) * r]
export function floralis(city: City): Hito {
  const m = manzanaEn(city, -58.3939, -34.5816)
  const o = { x: 3676, z: -3722 }
  const borde = contorno(m).map(([x, z]): P2 => [x - o.x, z - o.z])
  const claros: [number, number, number][] = [[0, 0, 42], [-38, 48, 16], [-52, 66, 16], [-62, 79, 14]]
  let petalos = new Kit()
  return {
    id: 'floralis', x: o.x, z: o.z, giro: 0, radio: 130, manzanas: [m],
    luces: [[0, 0], [16, 0], [-16, 0], [0, 17], [0, -17]].map(([x, z]) => ({ x: o.x + x, z: o.z + z, radius: 18, color: '#ff8f7a', power: 1 })),
    lejos(k) {
      k.piso('liso', borde, 0.18, pintura('#66763f', 1))
      k.torno('liso', [[25.6, 0.2], [24, 0.8], [21, 0.8]], 0, 0, 0, CERCO_LEJOS, 32).torno('liso', [[PILETA + 0.8, 0.2], [PILETA + 0.8, 0.95], [PILETA, 0.95], [PILETA, 0.74], [0.01, 0.74]], 0, 0, 0, MURO, 32)
      k.torno('liso', [[PILETA, 0.76], [0.01, 0.76]], 0, 0, 0, pintura('#3d4a3c', 0.15), 32)
      tallo(k, 18)
      for (let i = 0; i < 6; i++) k.con(abertura(ABIERTA, i), () => deUna(petalo(k, 6, 10, false)))
      copasLejos(k, encoger(borde, 7), 90, claros, seeded(2002))
    },
    *cerca(k) {
      const rng = seeded(2002)
      k.piso('grass', encoger(borde, 0.4), 0.18, PASTO)
      yield* pileta(k)
      petalos = new Kit()
      yield* petalo(petalos, 16, 44, true)
      camino(k, 'tiles', anillo(27.4), [3.4], SENDA)
      camino(k, 'tiles', [rumbo(EJE, 20.8), rumbo(EJE, 29), rumbo(EJE, 40), rumbo(EJE, 52), rumbo(EJE, 72), rumbo(EJE, 91)], [5, 5, 5, 17, 6, 6], SENDA, 0.21)
      for (const [a, l] of [[1.9, 62], [3.3, 70], [4.4, 62], [0.6, 62]]) camino(k, 'tiles', [rumbo(a, 28), rumbo(a + 0.12, l * 0.6), rumbo(a + 0.1, l)], [3.2], SENDA, 0.21)
      yield
      yield* cerco(k, seeded(23))
      tallo(k, 48)
      estambres(k)
      yield
      arboleda(k, encoger(borde, 6), 90, claros, ['tipa', 'platano', 'jacaranda', 'tipa'], rng)
      yield
      for (let i = 0; i < 10; i++) { const a = EJE + 0.32 + (i / 10) * Math.PI * 2; const [x, z] = rumbo(a, 30.4); banco(k, x, z, a + Math.PI, 0.18); if (i % 2) columna(k, ...rumbo(a + 0.2, 33)) }
      yield
      for (let i = 0; i < 28; i++) { const [x, z] = rumbo((i / 28) * Math.PI * 2 + 0.05, 25.9); k.torno('liso', [[0.16, 0], [0.16, 0.16], [0.12, 0.18]], x, 0.17, z, HIERRO_VERDE, 8).torno('liso', [[0.14, 0.18], [0.01, 0.2]], x, 0.17, z, FOCO_VERDE, 8) }
      const [x, z] = rumbo(EJE, 21.8)
      k.en(x, 0.2, z, EJE, () => k.caja('concrete', 2.9, 0.45, 0.4, 1.3, 0.9, 0.35, HORMIGON).caja('liso', 2.9, 0.5, 0.58, 1, 0.6, 0.02, pintura('#5a5146', 0.35, 0.8), 'Z'))
      yield
    },
    vivo(g) {
      const flor = new THREE.InstancedMesh(petalos.geometria('liso'), material('liso'), 6)
      flor.castShadow = flor.receiveShadow = true
      flor.frustumCulled = false
      const agua = new THREE.Mesh(new THREE.CircleGeometry(PILETA + 0.02, 64).rotateX(-Math.PI / 2), materialAgua())
      agua.position.y = 0.76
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
