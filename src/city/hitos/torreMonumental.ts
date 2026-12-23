import * as THREE from 'three'
import { seeded } from '../../rules'
import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { letrero } from './estadio'
import { balaustrada, encoger, fronton } from './fachada'
import { type Kit, type P2, V, pintura } from './kit'
import { GRANITO, HIERRO, PASTO, VIDRIO, vidrio } from './paleta'
import { arboleda, banco, copasLejos, farol, sendero } from './parque'
import { type Hito, alMundo } from './sitios'

const LADRILLO = pintura('#e9c3ac', 1)
const LADRILLO_LEJOS = pintura('#7f4433', 0.95)
const PIEDRA = pintura('#ece7da', 0.85)
const JUNTA = pintura('#c4bdad', 0.95)
const COBRE = pintura('#86aa90', 0.7, 0.15)
const ESFERA = pintura('#f4efdf', 0.45, 0, '#fff0c8', 2.6)
const NUMERO = pintura('#17191b', 0.5)
const BRONCE_VELETA = pintura('#6a5a34', 0.4, 0.7)
const PLAZA = pintura('#697a42', 1)
const GRANZA = pintura('#c98d68', 1)
const PALMA = ['#41522a', '#4d5e30', '#6b6a3c'].map((c) => pintura(c, 0.9))
const RELOJ = 45.2
const MURO = { basa: 6.3, atico: 5.95, fuste: 5.1, reloj: 4.4 }

/** The shaft in short pieces: the night light is per vertex. */
const TRAMOS = [15.6, 17, 18.8, 21, 24, 28, 33, 38.6].flatMap((y, i, l): P2[] => i ? [[l[i - 1], y]] : [])

/** Four equal sides, with +z as the outside. */
const cuatro = (k: Kit, f: (lado: number) => void) => { for (let q = 0; q < 4; q++) k.en(0, 0, 0, (q * Math.PI) / 2, () => f(q)) }
/** Square stone band that sticks out `v` from half width `r`. */
const faja = (k: Kit, r: number, y0: number, y1: number, v: number, p = PIEDRA) => k.tramo('liso', -r - v, r + v, y0, y1, -r - v, r + v, p)
const enPared = (k: Kit, x: number, y: number, z: number, f: () => void) => k.con(k.giro(x, y, z, 0, Math.PI / 2), f)

function reloj(k: Kit, z: number, fino: boolean) {
  const n = fino ? 40 : 12
  enPared(k, 0, RELOJ, z, () => {
    k.torno('liso', [[2.62, 0], [2.62, 0.18], [2.4, 0.26], [2.22, 0.12]], 0, 0, 0, PIEDRA, n).torno('liso', [[2.22, 0.1], [0.01, 0.1]], 0, 0, 0, ESFERA, n)
    if (fino) for (const [a, b] of [[2.22, 2.14], [1.62, 1.56], [0.98, 0.94]]) k.torno('liso', [[a, 0.115], [b, 0.115]], 0, 0, 0, NUMERO, n)
  })
  const palo = (t: number, r0: number, r1: number, g: number, e: number) => k.barra('liso', V(Math.sin(t) * r0, RELOJ + Math.cos(t) * r0, z + e), V(Math.sin(t) * r1, RELOJ + Math.cos(t) * r1, z + e), 0.03, NUMERO, g)
  palo(0.62, -0.5, 2, fino ? 0.13 : 0.2, 0.16); palo(-1.05, -0.35, 1.25, fino ? 0.2 : 0.3, 0.15)
  if (!fino) return
  const trazos = [3, 1, 2, 3, 3, 2, 2, 3, 4, 3, 2, 3]
  for (let i = 0; i < 12; i++) for (let j = 0; j < trazos[i]; j++) palo((i / 12) * Math.PI * 2 + (j - (trazos[i] - 1) / 2) * 0.075, 1.68, 2.08, 0.07, 0.125)
  for (let i = 0; i < 60; i++) if (i % 5) palo((i / 60) * Math.PI * 2, 2.13, 2.2, 0.03, 0.125)
  for (let i = 0; i < 12; i++) palo(((i + 0.5) / 12) * Math.PI * 2, 0.98, 1.56, 0.03, 0.12)
}
/** White cross window of the brick shaft. */
function vano(k: Kit, y: number, z: number, luz: ReturnType<typeof vidrio>, w = 1.35, h = 2.3) {
  k.caja('liso', 0, y + h / 2, z + 0.02, w, h, 0.04, luz, 'Z')
  for (const s of [-1, 1]) k.caja('liso', s * (w / 2 + 0.17), y + h / 2, z + 0.08, 0.34, h + 0.5, 0.18, PIEDRA, 'XxZ')
  k.caja('liso', 0, y + h + 0.17, z + 0.1, w + 1, 0.36, 0.24, PIEDRA).caja('liso', 0, y - 0.14, z + 0.12, w + 1, 0.26, 0.3, PIEDRA)
  k.caja('liso', 0, y + h / 2, z + 0.07, 0.14, h, 0.1, PIEDRA, 'XxZ').caja('liso', 0, y + h * 0.56, z + 0.07, w, 0.14, 0.1, PIEDRA, 'ZYy')
}
function ovalo(k: Kit, y: number, z: number, a: number, b: number, p: readonly P2[], seg = 22) {
  k.con(new THREE.Matrix4().makeTranslation(0, y, z).multiply(new THREE.Matrix4().makeScale(a, b, 1)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)), () => k.torno('liso', p, 0, 0, 0, PIEDRA, seg, true))
}
/** Carved arms: Argentine oval with sun and flags, or British shield with crown and supporters. */
function escudo(k: Kit, y: number, z: number, britanico: boolean) {
  const palo = (x0: number, y0: number, x1: number, y1: number, g: number, e = 0.16) => k.barra('liso', V(x0, y + y0, z + e), V(x1, y + y1, z + e), 0.2, PIEDRA, g)
  k.tramo('liso', -2.1, 2.1, y - 2.05, y - 1.75, z, z + 0.4, PIEDRA)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) palo(s * 0.5, -1.3 + i * 0.12, s * (1.98 - i * 0.16), -1 + i * 0.5, 0.42, 0.06 + (i % 2) * 0.09)
    for (let i = 0; i < 4; i++) palo(s * (1.55 - i * 0.2), 0.2 + i * 0.42, s * (2.15 - i * 0.24), 0.62 + i * 0.5, 0.09, 0.2)
    k.tubo('liso', V(s * 0.3, y - 1.55, z + 0.25), V(s * 1.8, y - 1.3, z + 0.2), 0.26, PIEDRA, 7, 0.14, true)
  }
  if (britanico) {
    const f = new THREE.Shape().moveTo(-0.85, 0.9).lineTo(0.85, 0.9).lineTo(0.85, -0.2).quadraticCurveTo(0.75, -0.95, 0, -1.25).quadraticCurveTo(-0.75, -0.95, -0.85, -0.2).closePath()
    k.recorte('liso', f, 0.34, 0, y - 0.15, z, PIEDRA, 6)
    palo(0, -1.2, 0, 0.75, 0.07, 0.3); palo(-0.85, 0, 0.85, 0, 0.07, 0.3)
    for (const [sx, sy] of [[-0.42, 0.38], [0.42, 0.38], [-0.4, -0.45], [0.4, -0.45]]) k.caja('liso', sx, y + sy, z + 0.37, 0.4, 0.28, 0.1, PIEDRA)
    for (const s of [-1, 1]) { k.tubo('liso', V(s * 1.05, y - 1.2, z + 0.25), V(s * 1.3, y + 0.35, z + 0.3), 0.26, PIEDRA, 7, 0.2); k.tubo('liso', V(s * 1.3, y + 0.35, z + 0.3), V(s * 1.05, y + 0.95, z + 0.34), 0.24, PIEDRA, 7, 0.12, true); k.tubo('liso', V(s * 1.25, y + 0.2, z + 0.35), V(s * 0.85, y + 0.35, z + 0.42), 0.09, PIEDRA, 5) }
    ovalo(k, y + 1.12, z, 1, 1, [[0.62, 0], [0.62, 0.3], [0.4, 0.4], [0.01, 0.42]]); k.caja('liso', 0, y + 1.75, z + 0.2, 0.2, 0.5, 0.2, PIEDRA).caja('liso', 0, y + 1.72, z + 0.2, 0.44, 0.16, 0.2, PIEDRA)
  } else {
    ovalo(k, y, z, 0.95, 1.2, [[1.12, 0], [1.12, 0.22], [1, 0.34], [0.86, 0.3], [0.8, 0.2], [0.01, 0.24]])
    k.tramo('liso', -0.74, 0.74, y - 0.05, y + 0.02, z + 0.2, z + 0.3, PIEDRA).tramo('liso', -0.45, 0.45, y - 0.34, y - 0.12, z + 0.2, z + 0.36, PIEDRA).tramo('liso', -0.04, 0.04, y - 0.2, y + 0.62, z + 0.2, z + 0.34, PIEDRA)
    ovalo(k, y + 0.62, z + 0.2, 0.18, 0.2, [[1, 0], [0.7, 0.12], [0.01, 0.16]], 10)
    ovalo(k, y + 1.5, z, 0.42, 0.42, [[1, 0], [0.9, 0.3], [0.01, 0.4]], 14)
    for (let i = 0; i < 13; i++) { const a = (i / 12 - 0.5) * 2.7; palo(Math.sin(a) * 0.45, 1.5 + Math.cos(a) * 0.45, Math.sin(a) * 0.82, 1.5 + Math.cos(a) * 0.82, 0.09, 0.12) }
  }
}
function basa(k: Kit, lado: number, luz: () => ReturnType<typeof vidrio>) {
  const z = MURO.basa
  for (let y = 1.95; y < 9; y += 0.6) for (const s of [-1, 1]) k.tramo('liso', s > 0 ? 2.1 : -z, s > 0 ? z : -2.1, y, y + 0.05, z, z + 0.006, JUNTA, 'Z')
  const [alto, ancho] = [6.1, 2.9]
  const arco = new THREE.Shape().moveTo(-ancho / 2 - 0.4, 0).lineTo(ancho / 2 + 0.4, 0).lineTo(ancho / 2 + 0.4, alto - ancho / 2).absarc(0, alto - ancho / 2, ancho / 2 + 0.4, 0, Math.PI, false).closePath()
  arco.holes.push(new THREE.Path().moveTo(-ancho / 2, 0.01).lineTo(-ancho / 2, alto - ancho / 2).absarc(0, alto - ancho / 2, ancho / 2, Math.PI, 0, true).lineTo(ancho / 2, 0.01).closePath())
  k.recorte('liso', arco, 0.3, 0, 1.7, z, PIEDRA, 12)
  const vidriera = new THREE.Shape().moveTo(-ancho / 2, 0).lineTo(ancho / 2, 0).lineTo(ancho / 2, alto - ancho / 2).absarc(0, alto - ancho / 2, ancho / 2, 0, Math.PI, false).closePath()
  k.recorte('liso', vidriera, 0.03, 0, 1.7, z, lado ? luz() : VIDRIO, 12)
  k.caja('liso', 0, 1.7 + alto + 0.35, z + 0.25, 0.5, 0.9, 0.5, PIEDRA)
  if (lado) {
    for (const x of [-0.72, 0, 0.72]) k.tramo('liso', x - 0.05, x + 0.05, 1.7, 1.7 + alto - (x ? 0.3 : 0.02), z + 0.03, z + 0.12, PIEDRA, 'XxZ')
    for (const y of [2.9, 4.1, 5.3, 6.4]) k.tramo('liso', -ancho / 2, ancho / 2, y, y + 0.1, z + 0.03, z + 0.12, PIEDRA, 'ZYy')
  } else {
    k.tramo('liso', -1.45, 1.45, 5.7, 6.5, z + 0.03, z + 0.3, PIEDRA)
    k.tramo('liso', -1.05, 1.05, 1.7, 5.6, z + 0.03, z + 0.08, pintura('#2f3a33', 0.5, 0.3), 'Z')
    for (const s of [-1, 1]) { k.tramo('liso', s > 0 ? 1.05 : -1.45, s > 0 ? 1.45 : -1.05, 1.7, 5.7, z + 0.03, z + 0.24, PIEDRA, 'XxZ'); for (const y of [2, 3.2, 4.4]) k.tramo('liso', s > 0 ? 0.12 : -0.92, s > 0 ? 0.92 : -0.12, y, y + 0.95, z + 0.08, z + 0.13, HIERRO) }
    letrero(k, '1810  1910', 0, 5.93, z + 0.31, 0.34, pintura('#6d6455', 0.8))
  }
  for (const x of [-5.55, -3.95, -2.35, 2.35, 3.95, 5.55]) {
    if (Math.abs(x) === 3.95) continue
    k.caja('liso', x, 2.05, z + 0.42, 1.12, 0.7, 0.84, PIEDRA).torno('liso', [[0.5, 0], [0.5, 0.15], [0.42, 0.25], [0.42, 3], [0.36, 5.7], [0.5, 5.9], [0.5, 6.15]], x, 2.4, z + 0.42, PIEDRA, 14)
    for (let i = 0; i < 4; i++) k.torno('liso', [[0.41, 0], [0.49, 0.03], [0.48, 0.5], [0.4, 0.53]], x, 3.1 + i * 1.05, z + 0.42, PIEDRA, 12)
  }
  for (let i = 0; i < 17; i++) {
    const x = -6.2 + i * 0.775
    for (const e of [-0.14, 0, 0.14]) k.caja('liso', x + e, 9.55, z + 0.9, 0.1, 0.8, 0.1, PIEDRA, 'XxZ')
    if (i < 16) enPared(k, x + 0.39, 9.55, z + 0.85, () => k.torno('liso', i % 2 ? [[0.2, 0], [0.17, 0.08], [0.01, 0.1]] : [[0.21, 0], [0.2, 0.08], [0.1, 0.05], [0.01, 0.1]], 0, 0, 0, PIEDRA, 8))
    k.caja('liso', x, 10.08, z + 1.15, 0.42, 0.12, 0.6, PIEDRA, 'XxZy')
  }
}
function atico(k: Kit, lado: number) {
  const z = MURO.atico
  for (const x of [-5.3, -2.75, 2.75, 5.3]) k.tramo('liso', x - 0.4, x + 0.4, 10.9, 15.1, z, z + 0.22, PIEDRA, 'XxZ').tramo('liso', x - 0.5, x + 0.5, 14.5, 14.7, z, z + 0.3, PIEDRA)
  k.con(new THREE.Matrix4().makeTranslation(0, 13.2, z).scale(V(1.12, 1.12, 1.3)), () => escudo(k, 0, 0, lado % 2 === 1))
  k.tramo('liso', -1.55, 1.55, 15.6, 15.85, 5.1, z + 0.75, PIEDRA)
  balaustrada(k, -1.45, 1.45, 15.85, z + 0.55, PIEDRA, 1.05)
  for (const s of [-1, 1]) k.caja('liso', s * 4.2, 15.95, 5.9, 0.6, 0.34, 0.45, HIERRO)
}
function fuste(k: Kit, luz: () => ReturnType<typeof vidrio>) {
  const z = MURO.fuste
  for (const s of [-1, 1]) for (const [y0, y1] of TRAMOS) k.tramo('brick', s > 0 ? 3.35 : -z - 0.12, s > 0 ? z + 0.12 : -3.35, y0, y1, z, z + 0.12, LADRILLO, 'XxZ')
  vano(k, 17.1, z, luz(), 1.4, 2.9)
  for (const s of [-1, 1]) k.tramo('liso', s > 0 ? 1.1 : -1.5, s > 0 ? 1.5 : -1.1, 15.9, 20.6, z, z + 0.34, PIEDRA, 'XxZ')
  k.tramo('liso', -1.75, 1.75, 20.5, 20.8, z, z + 0.55, PIEDRA)
  const s = new THREE.Shape().moveTo(-1.6, 0).lineTo(1.6, 0).absarc(0, -0.55, 1.7, 0.33, Math.PI - 0.33, false).closePath()
  k.recorte('liso', s, 0.45, 0, 20.8, z, PIEDRA, 8).torno('liso', [[0.2, 0], [0.1, 0.2], [0.24, 0.5], [0.01, 0.85]], 0, 21.95, z + 0.2, PIEDRA, 8)
  for (const y of [24.9, 30.1, 35.1]) vano(k, y, z, luz())
  for (let i = 0; i < 13; i++) k.caja('liso', -5.4 + i * 0.9, 39.25, z + 0.55, 0.34, 0.75, 1.1, PIEDRA, 'XxZy')
}
function balconReloj(k: Kit, luz: () => ReturnType<typeof vidrio>) {
  const z = 6.05
  for (const y of [40.55, 40.95, 41.55]) k.tramo('liso', -z, z, y - 0.03, y + 0.03, z - 0.04, z + 0.04, HIERRO)
  for (let i = 0; i <= 44; i++) k.caja('liso', -z + (i * 2 * z) / 44, 41, z, 0.035, 1.1, 0.035, HIERRO, 'XxZz')
  for (const x of [-z, -2.1, 2.1]) k.caja('liso', x, 41.1, z, 0.14, 1.4, 0.14, HIERRO)
  const w = MURO.reloj
  for (const s of [-1, 1]) {
    k.tramo('liso', s > 0 ? 3.55 : -w - 0.12, s > 0 ? w + 0.12 : -3.55, 40.4, 48, w, w + 0.16, PIEDRA, 'XxZ')
    k.torno('liso', [[0.34, 0], [0.42, 0.5], [0.26, 1.4], [0.2, 2.6], [0.3, 3], [0.01, 3.2]], s * 3.15, 41.6, w + 0.1, PIEDRA, 8, true)
    for (let i = 0; i < 4; i++) k.caja('liso', s * 3.95, 42 + i * 1.5, w + 0.2, 0.42, 0.9, 0.12, PIEDRA)
  }
  k.tramo('liso', -0.6, 0.6, 40.4, 42.1, w + 0.02, w + 0.06, luz(), 'Z').tramo('liso', -0.85, 0.85, 42.1, 42.35, w, w + 0.3, PIEDRA)
  reloj(k, w, true)
  for (let i = 0; i < 12; i++) k.caja('liso', -4.4 + i * 0.8, 48.25, w + 0.3, 0.26, 0.3, 0.5, PIEDRA, 'XxZy')
  balaustrada(k, -4.2, 4.2, 49.1, 4.3, PIEDRA, 1)
  k.caja('liso', 4.3, 49.8, 4.3, 0.8, 1.5, 0.8, PIEDRA).torno('liso', [[0.34, 0], [0.12, 0.25], [0.3, 0.7], [0.26, 1], [0.05, 1.5], [0.04, 2.6], [0.01, 2.7]], 4.3, 50.5, 4.3, PIEDRA, 8)
}
function linterna(k: Kit, fino: boolean) {
  const c8 = Math.PI / 8
  const prisma8 = (perfil: readonly P2[], y: number, p = PIEDRA) => k.torno('liso', perfil, 0, y, 0, p, 8, false, c8, c8 + Math.PI * 2)
  prisma8([[3.3, 0], [3.3, 1.2], [3.05, 1.3], [0.1, 1.3]], 49)
  k.torno('liso', [[1.5, 0], [1.5, 3.8]], 0, 50.2, 0, pintura('#4a4a46', 1), 8)
  for (let i = 0; i < 8; i++) k.en(0, 0, 0, i * (Math.PI / 4), () => {
    const z = 2.62
    if (fino) {
      const s = new THREE.Shape().moveTo(-1.08, 0).lineTo(1.08, 0).lineTo(1.08, 3.6).lineTo(-1.08, 3.6).closePath()
      s.holes.push(new THREE.Path().moveTo(-0.62, 0.35).lineTo(-0.62, 2.2).absarc(0, 2.2, 0.62, Math.PI, 0, true).lineTo(0.62, 0.35).closePath())
      k.recorte('liso', s, 0.5, 0, 50.3, z - 0.5, PIEDRA, 8)
      k.caja('liso', 0, 53.25, z + 0.06, 0.26, 0.45, 0.2, PIEDRA)
    } else k.tramo('liso', -1.08, 1.08, 53, 53.9, z - 0.4, z, PIEDRA, 'Zz')
    k.en(0, 0, 0, c8, () => k.torno('liso', [[0.3, 0], [0.24, 0.2], [0.2, 2.9], [0.32, 3.2], [0.32, 3.6]], 0, 50.3, 3.02, PIEDRA, fino ? 10 : 4))
  })
  prisma8([[3.1, 0], [3.4, 0.25], [3.55, 0.5], [3.55, 0.65], [2.75, 0.75]], 53.8)
  prisma8([[2.75, 0], [2.66, 0.5], [2.3, 1.15], [1.65, 1.75], [0.8, 2.12], [0.5, 2.2], [0.5, 2.55], [0.62, 2.62], [0.2, 2.95], [0.06, 3.2]], 54.5, COBRE)
  k.tubo('liso', V(0, 57.6, 0), V(0, 60.4, 0), fino ? 0.06 : 0.12, BRONCE_VELETA, 6, 0.03)
  if (!fino) return
  for (let i = 0; i < 8; i++) k.en(0, 0, 0, c8 + (i * Math.PI) / 4, () => { const p: P2[] = [[2.8, 54.5], [2.7, 55], [2.34, 55.67], [1.68, 56.28], [0.8, 56.66]]; for (let j = 1; j < p.length; j++) k.barra('liso', V(0, p[j - 1][1], p[j - 1][0]), V(0, p[j][1], p[j][0]), 0.14, COBRE) })
  k.torno('liso', [[0.01, -0.22], [0.2, -0.1], [0.2, 0.1], [0.01, 0.22]], 0, 58.3, 0, BRONCE_VELETA, 10, true)
  k.en(0, 59.05, 0, 0.7, () => {
    k.recorte('liso', new THREE.Shape().moveTo(-0.95, 0.28).lineTo(-0.7, 0).lineTo(0.6, 0).lineTo(0.95, 0.42).lineTo(0.6, 0.2).lineTo(-0.6, 0.2).closePath(), 0.12, 0, 0, -0.06, BRONCE_VELETA)
    for (const [x, h] of [[-0.55, 0.95], [0, 1.25], [0.5, 1]]) { k.barra('liso', V(x, 0.2, 0), V(x, h + 0.15, 0), 0.03, BRONCE_VELETA); for (let i = 0; i < 2; i++) k.caja('liso', x + 0.05, 0.42 + i * (h - 0.35) * 0.5, 0, 0.36 - i * 0.08, (h - 0.35) * 0.42, 0.04, BRONCE_VELETA) }
  })
}
function terraza(k: Kit, fino: boolean) {
  k.tramo(fino ? 'concrete' : 'liso', -11, 11, 0.1, 1.55, -11, 11, GRANITO)
  k.tramo('liso', -MURO.basa - 1.1, MURO.basa + 1.1, 1.55, 1.75, -MURO.basa - 1.1, MURO.basa + 1.1, PIEDRA)
  cuatro(k, () => {
    if (!fino) { k.tramo('liso', -3, 3, 0.1, 0.8, 11, 12.4, GRANITO); return }
    for (let i = 0; i < 9; i++) k.tramo('concrete', -3, 3, 0.1, 1.55 - i * 0.16, 11 + i * 0.34, 11.34 + i * 0.34, PIEDRA, 'XxZY')
    for (const s of [-1, 1]) {
      k.tramo('liso', s > 0 ? 3 : -3.6, s > 0 ? 3.6 : -3, 0.1, 1.75, 11, 14.2, PIEDRA)
      balaustrada(k, s > 0 ? 3.3 : -10.8, s > 0 ? 10.8 : -3.3, 1.55, 10.75, PIEDRA, 1)
      k.tubo('liso', V(s * 3.3, 1.75, 13.8), V(s * 3.3, 4.6, 13.8), 0.09, HIERRO, 8, 0.06).torno('liso', [[0.1, 0], [0.24, 0.2], [0.24, 0.42], [0.01, 0.6]], s * 3.3, 4.6, 13.8, pintura('#fff4de', 0.4, 0, '#ffd49a', 7), 10, true)
    }
  })
}
function torre(k: Kit, fino: boolean) {
  const [ladrillo, clave] = fino ? [LADRILLO, 'brick'] as const : [LADRILLO_LEJOS, 'liso'] as const
  const { basa: b, atico: a, fuste: f, reloj: r } = MURO
  k.tramo('liso', -b, b, 1.55, 8.9, -b, b, PIEDRA, 'XxZz')
  faja(k, b, 8.55, 8.95, 0.85); faja(k, b, 8.95, 10.15, 0.84); faja(k, b, 10.15, 10.4, 1.3); faja(k, b, 10.4, 10.65, 1.5); faja(k, a, 10.65, 10.95, 0.45)
  k.tramo('liso', -a, a, 10.9, 15.2, -a, a, PIEDRA, 'XxZz'); faja(k, a, 15.1, 15.35, 0.35); faja(k, a, 15.35, 15.62, 0.6)
  for (const [y0, y1] of TRAMOS) k.tramo(clave, -f, f, y0, y1, -f, f, ladrillo, 'XxZz')
  faja(k, f, 38.35, 38.75, 0.25); faja(k, f, 38.75, 39.65, 0.35); faja(k, f, 39.65, 40.05, 1.15); faja(k, f, 40.05, 40.4, 1.4)
  k.tramo('liso', -r, r, 40.4, 48.2, -r, r, PIEDRA, 'XxZz'); faja(k, r, 40.4, 40.9, 0.25); faja(k, r, 48, 48.4, 0.3); faja(k, r, 48.4, 48.75, 0.65); faja(k, r, 48.75, 49.05, 0.85)
}
/** Tall fan palm: thin trunk, round crown and a skirt of dry leaves. */
function palmera(k: Kit, x: number, z: number, h: number) {
  k.torno('liso', [[0.42, 0], [0.26, 0.8], [0.2, h * 0.6], [0.24, h]], x, 0.15, z, pintura('#6d5f4c', 1), 9)
  for (let i = 0; i < 54; i++) {
    const [a, e] = [i * 2.4, 1.35 - (i / 54) * 2.35]
    const [dx, dz, L] = [Math.sin(a), Math.cos(a), 1.7 - 0.5 * Math.max(0, -e)]
    const at = (t: number, lado: number, w: number): [number, number, number] => [x + dx * Math.cos(e) * L * t + dz * lado * w, h + 0.1 + Math.sin(e) * L * t - t * t * 0.7, z + dz * Math.cos(e) * L * t - dx * lado * w]
    const p = e < -0.55 ? pintura('#8a744c', 1) : PALMA[i % 2]
    for (const s of [1, -1]) k.quad('liso', at(0.1, -s, 0.05), at(0.1, s, 0.05), at(0.62, s, 0.5), at(0.62, -s, 0.5), p).quad('liso', at(0.62, -s, 0.5), at(0.62, s, 0.5), at(1.05, s, 0.12), at(1.05, -s, 0.12), p)
  }
}
const circulo = (r: number, n = 48): P2[] => Array.from({ length: n }, (_, i): P2 => [Math.sin((i / n) * Math.PI * 2) * r, Math.cos((i / n) * Math.PI * 2) * r])
const [CANTERO, EXPLANADA] = [24, 36]
const PALMERAS: P2[] = [[16.5, 9], [-16.5, 9], [16.5, -9], [-16.5, -9]]
function cantero(k: Kit) {
  k.piso('concrete', circulo(EXPLANADA), 0.2, GRANZA, [circulo(CANTERO)]).piso('grass', circulo(CANTERO), 0.21, PASTO)
  cuatro(k, (q) => { sendero(k, [[0, 14], [0, CANTERO]], 5, 0.23); if (q % 2) sendero(k, [[0, EXPLANADA - 1], [0, 58]], 5, 0.23) })
  const n = 150
  const en = (i: number, y: number) => V(Math.sin((i / n) * Math.PI * 2) * CANTERO, y, Math.cos((i / n) * Math.PI * 2) * CANTERO)
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2
    if (Math.min(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))) * CANTERO < 2.6) continue
    k.barra('liso', en(i, 1.15), en(i + 1, 1.15), 0.05, HIERRO).barra('liso', en(i, 0.35), en(i + 1, 0.35), 0.04, HIERRO)
    for (let j = 0; j < 4; j++) k.barra('liso', en(i + j / 4, 0.2), en(i + j / 4, 1.32), j ? 0.03 : 0.08, HIERRO)
  }
  const rng = seeded(16)
  for (let i = 0; i < 26; i++) {
    const a = ((i + 0.5) / 26) * Math.PI * 2
    if (Math.min(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))) < 0.22) continue
    const [x, z, r] = [Math.sin(a) * (17.5 + rng() * 2.5), Math.cos(a) * (17.5 + rng() * 2.5), 0.7 + rng() * 0.7]
    k.torno('grass', [[r * 0.8, 0], [r * 1.05, r * 0.45], [r * 0.8, r], [r * 0.3, r * 1.3], [0.01, r * 1.35]], x, 0.2, z, PASTO, 9, true)
  }
  for (const [x, z] of PALMERAS) palmera(k, x, z, 13.5 + ((x + z) % 3) * 0.7)
}

export function torreMonumental(city: City): Hito {
  const m = manzanaEn(city, -58.3739, -34.5923)
  const o = { x: m.cx, z: m.cz, giro: 0.99 }
  const [c, s] = [Math.cos(o.giro), Math.sin(o.giro)]
  const borde = contorno(m).map(([x, z]): P2 => { const [dx, dz] = [x - o.x, z - o.z]; return [c * dx - s * dz, s * dx + c * dz] })
  const claros: [number, number, number][] = [[0, 0, EXPLANADA + 5], [46, 0, 7], [-46, 0, 7]]
  const noche = (_x: number, y: number, _z: number, ny: number) => (y < 0.4 ? 0 : (y < 15.7 ? 0.22 + 0.26 * Math.exp(-y / 7) : y < 38.4 ? 0.18 + 0.5 * Math.exp(-(y - 15.6) / 5) : 0.3 + 0.25 * Math.exp(-(y - 38.4) / 5)) * (1 - 0.65 * ny))
  return {
    id: 'torre-monumental', ...o, radio: 120, manzanas: [m],
    luces: [[12, 12], [-12, 12], [12, -12], [-12, -12]].map(([x, z]) => ({ ...alMundo(o, x, z), radius: 16, color: '#ffd7a4', power: 1 })),
    lejos(k) {
      k.piso('liso', borde, 0.18, PLAZA).piso('liso', circulo(EXPLANADA, 20), 0.22, pintura('#9c7055', 1))
      const luz = k.marca()
      terraza(k, false); torre(k, false); linterna(k, false)
      cuatro(k, () => { reloj(k, MURO.reloj, false); for (const y of [17.1, 24.9, 30.1, 35.1]) k.caja('liso', 0, y + 1.2, 5.12, 1.9, 2.7, 0.1, PIEDRA, 'XxZ').caja('liso', 0, y + 1.15, 5.18, 1.1, 2, 0.02, VIDRIO, 'Z'); k.caja('liso', 0, 4.6, 6.32, 2.9, 5.6, 0.06, VIDRIO, 'Z'); k.caja('liso', 0, 13, 6, 3, 3.4, 0.5, PIEDRA, 'XxZY') })
      k.bano(luz, '#ffe0b0', noche)
      copasLejos(k, encoger(borde, 8), 58, claros, seeded(1916))
    },
    *cerca(k) {
      const rng = seeded(1916)
      const luz = () => vidrio(rng, 0.5)
      k.piso('grass', encoger(borde, 0.4), 0.18, PASTO)
      sendero(k, [[0, EXPLANADA - 1], [0, 62]], 7, 0.23); sendero(k, [[0, -EXPLANADA + 1], [0, -62]], 7, 0.23)
      cantero(k)
      yield
      const desde = k.marca()
      terraza(k, true); torre(k, true); linterna(k, true)
      yield
      for (let q = 0; q < 4; q++) {
        for (const f of [() => basa(k, q, luz), () => atico(k, q), () => { fuste(k, luz); balconReloj(k, luz) }]) { k.en(0, 0, 0, (q * Math.PI) / 2, f); yield }
        k.en(0, 0, 0, (q * Math.PI) / 2, () => fronton(k, 0, 48.95, 4.7, 2.6, 0.8, 0.4, PIEDRA))
      }
      const piedra = new Map(desde).set('brick', k.malla('brick').nv)
      const ladrillo = k.marca().set('brick', 0)
      yield* k.banoPartes(piedra, '#ffe0b0', noche)
      yield* k.banoPartes(ladrillo, '#8a4a2e', noche)
      arboleda(k, encoger(borde, 6), 75, [...claros, [0, 45, 7], [0, -45, 7], [0, 60, 7], [0, -60, 7]], ['tipa', 'platano', 'jacaranda'], rng)
      for (const q of [0, 1, 2, 3]) for (const t of [0.35, 0.8, 1.22]) { const a = q * (Math.PI / 2) + t; farol(k, Math.sin(a) * (EXPLANADA - 1), Math.cos(a) * (EXPLANADA - 1)); banco(k, Math.sin(a + 0.09) * (EXPLANADA - 1.2), Math.cos(a + 0.09) * (EXPLANADA - 1.2), a + Math.PI) }
      yield
    },
  }
}
