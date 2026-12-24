import * as THREE from 'three'
import { type P3, pintura } from '../city/hitos/kit'
import type { Rng } from '../rules'
import type { Obra } from './obra'
import { ACERO, CRUDO, HIERRO, MADERA, MADERA_OSCURA } from './paleta'

export interface Fogon { x: number; y: number; z: number; ancho: number }
const PALO = pintura('#7a5535', 0.85)
const CENIZA = ['#77716a', '#4a4542', '#8d8880', '#2b2826'].map((c) => pintura(c, 1))
const BRASA = ['#ff5a10', '#ff7a1c', '#e83a08', '#ffa132', '#b02404'].map((c) => pintura(c))

export function brasas(o: Obra, x: number, y: number, z: number, w: number, d: number, n: number, r: Rng) {
  o.arde(new THREE.PlaneGeometry(w * 0.94, d * 0.9).rotateX(-Math.PI / 2), pintura('#5e1503'), [x, y, z])
  for (let i = 0; i < n; i++) {
    const g = new THREE.OctahedronGeometry(0.016 + r() * 0.019, 0).scale(1, 0.7 + r() * 0.5, 1.3)
    const at = [x + (r() - 0.5) * w * 0.94, y + 0.006 + r() * 0.016, z + (r() - 0.5) * d * 0.9, r() * 6, r() * 6] as const
    if (r() < 0.6) o.arde(g, BRASA[Math.floor(r() * BRASA.length)], at)
    else o.pieza(g, 'liso', CENIZA[Math.floor(r() * CENIZA.length)], at)
  }
}
export function rejas(o: Obra, x: number, y: number, z: number, w: number, d: number) {
  const n = Math.round(w / 0.028)
  for (let i = 0; i <= n; i++) o.cano([x - w / 2 + (i * w) / n, y, z - d / 2], [x - w / 2 + (i * w) / n, y, z + d / 2], 0.0032, HIERRO, 'metal', 0.0032, 4, false)
  for (const s of [-1, 1]) o.cano([x - w / 2, y, z + (s * d) / 2], [x + w / 2, y, z + (s * d) / 2], 0.007, HIERRO, 'metal', 0.007, 6)
  for (const s of [-1, 1]) o.cano([x + (s * w) / 2, y, z - d / 2], [x + (s * w) / 2, y, z + d / 2], 0.007, HIERRO, 'metal', 0.007, 6)
}

const CARNE = ['#ffffff', '#e8c4b0', '#d9a78e', '#f6d8c2'].map((c) => pintura(c, 0.95))
export function chorizo(o: Obra, x: number, y: number, z: number, giro: number, r: Rng, largo = 0.15) {
  const g = new THREE.CapsuleGeometry(0.0175, largo - 0.035, 2, 7, 3).rotateX(Math.PI / 2)
  const q = g.getAttribute('position') as THREE.BufferAttribute
  const comba = 0.8 + r() * 1.4
  for (let i = 0; i < q.count; i++) q.setX(i, q.getX(i) + comba * q.getZ(i) ** 2 * 1.6)
  g.computeVertexNormals()
  const p = CARNE[Math.floor(r() * CARNE.length)]
  o.en(x, y, z, giro, () => { o.pieza(g, 'chorizo', p, [0, 0, 0, 0, 0, r() < 0.5 ? 0.15 : Math.PI - 0.15]) })
}
export function morcilla(o: Obra, x: number, y: number, z: number, giro: number) {
  o.pieza(new THREE.CapsuleGeometry(0.021, 0.1, 3, 9).rotateX(Math.PI / 2), 'chorizo', pintura('#4a2a26', 0.8), [x, y, z, giro])
}
export function bondiola(o: Obra, x: number, y: number, z: number, giro: number, r: Rng, s = 1) {
  const g = new THREE.SphereGeometry(0.075 * s, 14, 9).scale(1.7, 0.62, 1)
  const q = g.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < q.count; i++) { const k = 1 + 0.07 * Math.sin(q.getX(i) * 70 + r() * 0.4) * Math.cos(q.getZ(i) * 60); q.setXYZ(i, q.getX(i) * k, q.getY(i) * k, q.getZ(i) * k) }
  g.computeVertexNormals()
  o.pieza(g, 'chorizo', pintura('#f0c9a2', 0.9), [x, y, z, giro])
}
const [CORTEZA, HUESO, GRASA] = [pintura('#b98a6a', 0.8), pintura('#e6d6b4', 0.7), pintura('#e9c894', 0.45)]
export function tira(o: Obra, x: number, y: number, z: number, giro: number) {
  o.en(x, y, z, giro, () => {
    o.caja(0.25, 0.034, 0.058, 'chorizo', CORTEZA, [0, 0, 0], 0.012).caja(0.244, 0.008, 0.05, 'liso', GRASA, [0, -0.012, 0.004])
    for (let i = 0; i < 6; i++) o.pieza(new THREE.SphereGeometry(0.0125, 6, 4).scale(1.1, 0.75, 2.45), 'liso', HUESO, [-0.1 + i * 0.04, 0.002, 0])
  })
}
export function vacio(o: Obra, x: number, y: number, z: number, giro: number) {
  const g = new THREE.SphereGeometry(0.085, 13, 7).scale(1.55, 0.24, 1)
  const q = g.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < q.count; i++) { const [a, b] = [q.getX(i), q.getZ(i)]; q.setXYZ(i, a * (1 + 0.1 * Math.sin(b * 40)), q.getY(i) + 0.004 * Math.sin(a * 55) * Math.cos(b * 60), b * (1 + 0.16 * Math.sin(a * 22 + 1))) }
  g.computeVertexNormals()
  o.pieza(g, 'chorizo', CORTEZA, [x, y, z, giro])
}
export function provoleta(o: Obra, x: number, y: number, z: number) {
  o.torno([[0, 0], [0.058, 0], [0.068, 0.022], [0.064, 0.022], [0.058, 0.01]], 18, 'hollin', HIERRO, [x, y, z]).torno([[0.06, 0.012], [0.052, 0.018], [0.02, 0.0165], [0, 0.018]], 16, 'pan', pintura('#fff0c0', 0.35), [x, y, z])
  o.curva([[x + 0.066, y + 0.018, z], [x + 0.12, y + 0.026, z + 0.01], [x + 0.17, y + 0.03, z + 0.02]], 0.007, HIERRO, 'metal', 5, 6)
}
/** Iron cage where the wood burns down to embers. */
export function brasero(o: Obra, x: number, y: number, z: number, w: number, d: number, r: Rng) {
  for (const h of [0.02, 0.2]) for (const s of [-1, 1]) { o.cano([x - w / 2, y + h, z + (s * d) / 2], [x + w / 2, y + h, z + (s * d) / 2], 0.006, HIERRO, 'hollin', 0.006, 6); o.cano([x + (s * w) / 2, y + h, z - d / 2], [x + (s * w) / 2, y + h, z + d / 2], 0.006, HIERRO, 'hollin', 0.006, 6) }
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const q = z - d / 2 + (i * d) / 7; o.cano([x + (s * w) / 2, y, q], [x + (s * w) / 2, y + 0.21, q], 0.0045, HIERRO, 'hollin', 0.0045, 5, false) }
  for (const [i, a] of [0.12, -0.1, 0.05].entries()) o.cano([x - 0.03 + i * 0.03, y + 0.06 + i * 0.05, z - d * 0.4], [x + 0.03 - i * 0.02 + a * 0.2, y + 0.075 + i * 0.05, z + d * 0.4], 0.026, PALO, 'hollin', 0.022, 8)
  brasas(o, x, y + 0.025, z, w, d, 26, r)
  for (let i = 0; i < 9; i++) o.arde(new THREE.OctahedronGeometry(0.02 + r() * 0.012, 0), BRASA[i % 5], [x + (r() - 0.5) * w * 0.6, y + 0.05 + r() * 0.1, z + (r() - 0.5) * d * 0.8, r() * 6, r() * 6])
}
export function pan(o: Obra, x: number, y: number, z: number, giro: number, inclina = 0, s = 1) {
  const g = new THREE.SphereGeometry(0.04 * s, 8, 5).rotateZ(Math.PI / 2).scale(2.45, 0.86, 1.08)
  o.pieza(g, 'pan', CRUDO, [x, y, z, giro, 0, inclina])
}
export function choripan(o: Obra, x: number, y: number, z: number, giro: number, r: Rng) {
  o.en(x, y, z, giro, () => {
    for (const s of [-1, 1]) o.pieza(new THREE.SphereGeometry(0.036, 9, 6).rotateZ(Math.PI / 2).scale(2.3, 0.8, 0.62), 'pan', CRUDO, [0, 0.03, s * 0.021, 0, s * 0.35])
    chorizo(o, 0, 0.052, 0, Math.PI / 2, r, 0.17)
    for (let i = 0; i < 7; i++) o.bola(0.005, 'liso', pintura('#4f7a26', 0.4), [(i - 3) * 0.02, 0.069, (r() - 0.5) * 0.012], 0.6, 4)
  })
}
export function pinza(o: Obra, x: number, y: number, z: number, giro: number) {
  o.en(x, y, z, giro, () => { for (const s of [-1, 1]) o.curva([[0, 0, 0], [0.12, 0.004, s * 0.022], [0.28, 0.003, s * 0.016], [0.34, 0, s * 0.006]], 0.0045, ACERO, 'metal', 10, 5) })
}

function tambor(o: Obra, r: Rng) {
  const [R, L, eje] = [0.285, 0.92, 0.86]
  o.en(0, eje, 0.42, 0, () => {
    const media = (radio: number, dentro: boolean) => {
      const g = new THREE.CylinderGeometry(radio, radio, L, 28, 1, true, 0, Math.PI).rotateZ(Math.PI / 2)
      if (dentro) { const ix = g.index!; for (let i = 0; i < ix.count; i += 3) { const v = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, v) } const n = g.getAttribute('normal'); for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)) }
      return g
    }
    const boca = Math.PI
    o.pieza(media(R, false), 'hollin', CRUDO, [0, 0, 0, 0, boca]).pieza(media(R - 0.008, true), 'hollin', pintura('#5a514c'), [0, 0, 0, 0, boca])
    for (const s of [-1, 1]) o.pieza(new THREE.CircleGeometry(R, 28, Math.PI, Math.PI), 'hollin', CRUDO, [s * (L / 2), 0, 0, (s * Math.PI) / 2]).pieza(new THREE.CircleGeometry(R - 0.004, 28, Math.PI, Math.PI), 'hollin', pintura('#5a514c'), [s * (L / 2 - 0.006), 0, 0, (-s * Math.PI) / 2])
    for (const s of [-1, 1]) { o.cano([-L / 2, 0, s * R], [L / 2, 0, s * R], 0.011, HIERRO, 'metal'); for (const t of [-0.22, 0.22]) o.pieza(new THREE.TorusGeometry(R + 0.003, 0.009, 6, 28, Math.PI).rotateZ(Math.PI), 'hollin', CRUDO, [t, 0, 0, Math.PI / 2]) }
    brasas(o, 0, -0.13, 0, L - 0.08, 0.44, 170, r)
    rejas(o, 0, 0.012, 0, L - 0.03, R * 2 - 0.04)
    for (let i = 0; i < 9; i++) chorizo(o, -0.36 + i * 0.068, 0.034, -0.08 + (i % 2) * 0.012, (r() - 0.5) * 0.25, r)
    for (let i = 0; i < 6; i++) chorizo(o, -0.34 + i * 0.074, 0.034, 0.13, (r() - 0.5) * 0.35, r)
    for (let i = 0; i < 3; i++) morcilla(o, 0.16 + i * 0.062, 0.036, 0.13, 0.1)
    for (let i = 0; i < 3; i++) pan(o, 0.35, 0.045, -0.12 + i * 0.105, 0.05 * i, 0, 0.9)
    pinza(o, 0.12, 0.05, 0.25, 0.05)
  })
  for (const s of [-1, 1]) { o.cano([s * 0.36, 0.72, 0.18], [s * 0.42, 0, 0.7], 0.015, HIERRO, 'metal'); o.cano([s * 0.36, 0.72, 0.66], [s * 0.42, 0, 0.14], 0.015, HIERRO, 'metal'); o.cano([s * 0.395, 0.28, 0.33], [s * 0.395, 0.28, 0.51], 0.009, HIERRO, 'metal') }
  o.cano([-0.395, 0.28, 0.42], [0.395, 0.28, 0.42], 0.009, HIERRO, 'metal')
}
export function bolsaCarbon(o: Obra, x: number, z: number, giro: number, r: Rng) {
  o.en(x, 0, z, giro, () => {
    const g = new THREE.CylinderGeometry(0.15, 0.17, 0.42, 20, 5, true)
    const q = g.getAttribute('position') as THREE.BufferAttribute
    for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getZ(i), q.getX(i)); const k = 1 + 0.05 * Math.sin(a * 5 + q.getY(i) * 14) + 0.03 * Math.sin(a * 9); q.setXYZ(i, q.getX(i) * k, q.getY(i) + Math.sin(a * 3) * 0.012, q.getZ(i) * k * 0.7) }
    g.computeVertexNormals()
    o.pieza(g, 'carton', pintura('#f3ead8', 1), [0, 0.21, 0], [0, 0.1, 1, 0.95])
    for (let i = 0; i < 26; i++) o.pieza(new THREE.OctahedronGeometry(0.03 + r() * 0.02, 0), 'liso', pintura('#17161a', 0.85), [(r() - 0.5) * 0.22, 0.385 + r() * 0.03, (r() - 0.5) * 0.14, r() * 6, r() * 6])
  })
}
export function tabla(o: Obra, x: number, y: number, z: number, giro: number, r: Rng) {
  o.en(x, y, z, giro, () => {
    o.caja(0.36, 0.022, 0.22, 'madera', MADERA, [0, 0.011, 0], 0.006)
    choripan(o, -0.07, 0.022, -0.045, 0.1, r); choripan(o, -0.06, 0.022, 0.045, -0.06, r)
    o.caja(0.12, 0.002, 0.026, 'metal', ACERO, [0.11, 0.024, 0.02, 1.35]).caja(0.08, 0.014, 0.018, 'madera', MADERA_OSCURA, [0.13, 0.029, -0.075, 1.35], 0.005)
  })
}
export function hacerParrillita(o: Obra, r: Rng): Fogon {
  tambor(o, r)
  bolsaCarbon(o, -0.76, 0.42, 0.3, r)
  o.caja(0.44, 0.03, 0.34, 'madera', MADERA, [0.82, 0.52, 0.42], 0.006)
  for (const s of [-1, 1]) for (const t of [-1, 1]) o.cano([0.82 + s * 0.17, 0.51, 0.42 + t * 0.12], [0.82 + s * 0.2, 0, 0.42 + t * 0.15], 0.016, PALO, 'liso', 0.013)
  tabla(o, 0.82, 0.535, 0.42, 0.04, r)
  o.curva([[-0.3, 0.6, 0.72], [-0.29, 0.5, 0.735], [-0.32, 0.42, 0.73]] as P3[], 0.004, HIERRO)
  o.hoja(0.2, 0.26, 'mantel', CRUDO, [-0.3, 0.71, 0.722, 0, -0.06, 0.05])
  return { x: 0, y: 0.75, z: 0.42, ancho: 0.8 }
}
