import * as THREE from 'three'
import { seeded } from '../../rules'
import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { encoger } from './fachada'
import { type Kit, type P2, type Pintura, V, pintura } from './kit'
import { BALDOSA, FOCO, GRANITO, HIERRO, PASTO } from './paleta'
import type { Hito } from './sitios'

const CAL = pintura('#f0ebdf', 1)
const JUNTA = pintura('#b8b0a0', 1)
const HUECO = pintura('#1c1a18', 0.9)
const BASE = 3.4
const HOMBRO = 1.75
const ALTO = 63
const PUNTA = 67.5
const medio = (y: number) => BASE + ((HOMBRO - BASE) * (y - 1.2)) / (ALTO - 1.2)
const LETRAS = 27

/** Tronco de pirámide por hiladas, para que el baño de luz tenga degradé. */
function fuste(k: Kit) {
  const pasos = 24
  for (let i = 0; i < pasos; i++) {
    const [y0, y1] = [1.2 + ((ALTO - 1.2) * i) / pasos, 1.2 + ((ALTO - 1.2) * (i + 1)) / pasos]
    const [a, b] = [medio(y0), medio(y1)]
    for (let q = 0; q < 4; q++) k.en(0, 0, 0, (q * Math.PI) / 2, () => k.quad('concrete', [-a, y0, a], [a, y0, a], [b, y1, b], [-b, y1, b], CAL))
  }
  for (let q = 0; q < 4; q++) k.en(0, 0, 0, (q * Math.PI) / 2, () => {
    k.quad('concrete', [-HOMBRO, ALTO, HOMBRO], [HOMBRO, ALTO, HOMBRO], [0.2, PUNTA, 0.2], [-0.2, PUNTA, 0.2], CAL)
    const c = Math.atan2(HOMBRO - 0.2, PUNTA - ALTO)
    k.con(new THREE.Matrix4().makeRotationX(-c).setPosition(0, ALTO, HOMBRO), () => {
      k.caja('liso', 0, 1.35, 0, 0.62, 1.15, 0.06, HUECO)
      for (const x of [-0.37, 0.37]) k.caja('liso', x, 1.35, 0.04, 0.12, 1.35, 0.12, CAL)
      k.caja('liso', 0, 2, 0.04, 0.86, 0.12, 0.14, CAL)
    })
  })
}

function basamento(k: Kit) {
  k.caja('concrete', 0, 0.55, 0, 8.6, 0.5, 8.6, CAL).caja('concrete', 0, 1, 0, 7.6, 0.42, 7.6, CAL)
  k.caja('tiles', 0, 0.24, 0, 11, 0.16, 11, GRANITO)
  k.en(0, 0, 0, -Math.PI / 2, () => {
    k.caja('liso', 0, 2.35, medio(2.3) + 0.02, 1.15, 2.3, 0.14, HUECO).caja('liso', 0, 3.6, medio(3.6) + 0.1, 1.7, 0.2, 0.3, CAL)
    for (const x of [-0.7, 0.7]) k.caja('liso', x, 2.35, medio(2.3) + 0.08, 0.22, 2.4, 0.24, CAL)
  })
  // Inscripciones: renglones grabados en las cuatro caras
  for (let q = 0; q < 4; q++) k.en(0, 0, 0, (q * Math.PI) / 2, () => {
    for (let i = 0; i < 7; i++) { const y = 9.6 - i * 0.62; k.caja('liso', 0, y, medio(y) + 0.012, 3.6 - (i % 3) * 0.7, 0.2, 0.03, JUNTA, 'Z') }
  })
}

function verja(k: Kit, r: number, q: number) {
  k.en(0, 0, 0, (q * Math.PI) / 2, () => {
    for (const y of [0.35, 1.45]) k.caja('liso', 0, y, r, r * 2, 0.05, 0.05, HIERRO)
    for (let i = 0; i <= 64; i++) k.caja('liso', -r + (r * i) / 32, 0.92, r, 0.025, 1.35, 0.025, HIERRO, 'XxZz')
    for (let i = 0; i <= 4; i++) k.caja('liso', -r + (r * i) / 2, 0.9, r, 0.12, 1.6, 0.12, HIERRO)
  })
}

/** Letra de cerco vivo: miles de hojitas sobre un volumen macizo. */
function* cerco(k: Kit, formas: THREE.Shape[], x: number, z: number, verde: Pintura[]): Generator<void> {
  const rng = seeded(1936)
  let hojas = 0
  const g = new THREE.ExtrudeGeometry(formas, { depth: 1.3, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 2, curveSegments: 10 }).translate(x, 0.75, z)
  k.geo('liso', g, verde[0])
  const p = g.getAttribute('position')
  const n = g.getAttribute('normal')
  const [a, b, c, q, w] = Array.from({ length: 5 }, () => new THREE.Vector3())
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); w.fromBufferAttribute(n, i)
    const area = b.clone().sub(a).cross(c.clone().sub(a)).length() / 2
    for (let h = area * 38 + rng(); h > 1; h--) {
      let [u, v] = [rng(), rng()]
      if (u + v > 1) { u = 1 - u; v = 1 - v }
      q.copy(a).addScaledVector(b, u).addScaledVector(c, v).addScaledVector(a, -u - v)
      const s = 0.07 + rng() * 0.07
      const t = V(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize()
      const e = V(rng() - 0.5, rng() - 0.5, rng() - 0.5).cross(t).normalize()
      const o = q.clone().addScaledVector(w, 0.04 + rng() * 0.08)
      const at = (m: number, l: number): [number, number, number] => [o.x + t.x * m * s + e.x * l * s, o.y + t.y * m * s + e.y * l * s, o.z + t.z * m * s + e.z * l * s]
      k.quad('liso', at(-1, 0), at(0, -0.6), at(1, 0), at(0, 0.6), verde[1 + Math.floor(rng() * (verde.length - 1))])
      if (++hojas % 400 === 0) yield
    }
  }
  g.dispose()
}

function letras(): [THREE.Shape, THREE.Shape] {
  const B = new THREE.Shape()
  B.moveTo(0, 0).lineTo(2.1, 0).absarc(2.1, 1.35, 1.35, -Math.PI / 2, Math.PI / 2 - 0.25, false).absarc(1.9, 3.75, 1.15, -Math.PI / 2 + 0.35, Math.PI / 2, false).lineTo(0, 4.9).closePath()
  B.holes.push(new THREE.Path().moveTo(1, 0.85).lineTo(1, 1.95).lineTo(1.9, 1.95).absarc(1.9, 1.4, 0.55, Math.PI / 2, -Math.PI / 2, true).closePath() as THREE.Path)
  B.holes.push(new THREE.Path().moveTo(1, 3.1).lineTo(1, 4.1).lineTo(1.8, 4.1).absarc(1.8, 3.6, 0.5, Math.PI / 2, -Math.PI / 2, true).closePath() as THREE.Path)
  const pts = (l: P2[]) => l.map(([x, y]) => new THREE.Vector2(x, y))
  const A = new THREE.Shape(pts([[0, 0], [1.1, 0], [1.45, 1.15], [2.75, 1.15], [3.1, 0], [4.2, 0], [2.7, 4.9], [1.5, 4.9]]))
  A.holes.push(new THREE.Path(pts([[1.72, 2], [2.1, 3.5], [2.48, 2]])))
  return [B, A]
}

export function obelisco(city: City): Hito {
  const isla = manzanaEn(city, -58.3816, -34.6037)
  const [norte, sur] = [manzanaEn(city, -58.3816, -34.6033), manzanaEn(city, -58.3816, -34.6042)]
  const local = (b: typeof isla): P2[] => contorno(b).map(([x, z]) => [x - isla.cx, z - isla.cz])
  const [pi, pn, ps] = [local(isla), local(norte), local(sur)]
  const CESPED = pintura('#6f7f45', 1)
  const HOJAS = ['#1f3314', '#2f4a1d', '#3b5a24', '#27401a', '#48692c'].map((c) => pintura(c, 0.85))
  const zs = Math.min(...ps.map((p) => p[1])) + 16
  return {
    id: 'obelisco', x: isla.cx, z: isla.cz, giro: 0, radio: 60, manzanas: [isla, norte, sur],
    luces: [[-9, -9], [9, -9], [-9, 9], [9, 9]].map(([x, z]) => ({ x: isla.cx + x, z: isla.cz + z, radius: 16, color: '#ffe3b0', power: 1.4 })),
    lejos(k) {
      for (const p of [pn, ps]) k.piso('liso', p, 0.18, CESPED)
      k.piso('liso', pi, 0.18, GRANITO)
      for (let q = 0; q < 4; q++) k.en(0, 0, 0, (q * Math.PI) / 2, () => {
        k.quad('liso', [-3.8, 0.2, 3.8], [3.8, 0.2, 3.8], [3.8, 1.2, 3.8], [-3.8, 1.2, 3.8], CAL)
        const m = medio(20)
        k.quad('liso', [-BASE, 1.2, BASE], [BASE, 1.2, BASE], [m, 20, m], [-m, 20, m], CAL).quad('liso', [-m, 20, m], [m, 20, m], [HOMBRO, ALTO, HOMBRO], [-HOMBRO, ALTO, HOMBRO], CAL).quad('liso', [-HOMBRO, ALTO, HOMBRO], [HOMBRO, ALTO, HOMBRO], [0.2, PUNTA, 0.2], [-0.2, PUNTA, 0.2], CAL)
      })
      k.bano(new Map(), '#ffe6bd', (_x, y) => (y > 1 ? 1.5 - y / 75 : 0))
    },
    *cerca(k) {
      k.piso('tiles', pi, 0.18, BALDOSA)
      yield
      for (const p of [pn, ps]) { k.piso('concrete', p, 0.17, GRANITO).piso('grass', encoger(p, 0.7), 0.19, PASTO) }
      yield
      fuste(k)
      yield
      basamento(k)
      yield
      yield
      yield* k.banoPartes(new Map(), '#ffe2b4', (_x, y) => (y > 0.7 ? 1.9 * Math.exp(-y / 48) : 0))
      for (let q = 0; q < 4; q++) { verja(k, 6.4, q); yield }
      yield
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2
        const [x, z] = [Math.sin(a) * 7.6, Math.cos(a) * 7.4]
        k.en(x, 0, z, a + Math.PI, () => k.caja('liso', 0, 0.42, 0, 0.5, 0.42, 0.34, HIERRO).caja('liso', 0, 0.47, 0.18, 0.42, 0.32, 0.03, FOCO))
      }
      yield
      const [B, A] = letras()
      yield* cerco(k, [B], -5.6, zs, HOJAS)
      yield
      yield* cerco(k, [A], 0.9, zs, HOJAS)
      yield
      k.caja('concrete', 0, 0.42, zs + 0.65, 13.4, 0.6, 3, GRANITO).caja('grass', 0, 0.74, zs + 0.65, 12.9, 0.05, 2.5, PASTO, 'Y')
      for (const x of [-4.4, 0, 4.4]) k.caja('liso', x, 0.4, zs + LETRAS / 9, 0.6, 0.3, 0.3, HIERRO).caja('liso', x, 0.55, zs + LETRAS / 9 - 0.05, 0.5, 0.05, 0.25, FOCO)
      yield
    },
  }
}
