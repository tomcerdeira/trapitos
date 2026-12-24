import * as THREE from 'three'
import { pintura } from '../city/hitos/kit'
import { seeded } from '../rules'
import { cajon, mate, mesa } from './muebles'
import type { Obra } from './obra'
import { ACERO, CROMO, CRUDO, HIERRO, MADERA_OSCURA, NEGRO } from './paleta'

export interface Bocina { x: number; y: number; z: number; r: number }
export interface Faro { x: number; y: number; z: number; color: string }
export interface Sonido { bocinas: Bocina[]; faros: Faro[]; bola: { x: number; y: number; z: number } | null; dial: number | null }
const SIN: Sonido = { bocinas: [], faros: [], bola: null, dial: 0 }
const DIAL = pintura('#ffffff', 0.5, 0, '#ffd27a', 2.2)
const LED_ROJO = pintura('#5a0d08', 0.3, 0, '#ff2a18', 9)
const LED_VERDE = pintura('#0b4a1a', 0.3, 0, '#35ff62', 7)

function radio(o: Obra) {
  o.en(0, 0.25, 0.42, 0.08, () => cajon(o, 0, 0, 0, 0, seeded(37), null), Math.PI)
  o.en(0.02, 0.25, 0.43, 0.16, () => {
    o.caja(0.38, 0.2, 0.11, 'liso', pintura('#b9ad93', 0.5), [0, 0.1, 0], 0.016).pieza(new THREE.PlaneGeometry(0.365, 0.1), 'radio', CRUDO, [0, 0.1, 0.0562]).caja(0.365, 0.01, 0.004, 'liso', CROMO, [0, 0.155, 0.0555]).caja(0.365, 0.01, 0.004, 'liso', CROMO, [0, 0.045, 0.0555])
    o.curva([[-0.15, 0.19, 0], [-0.14, 0.25, 0], [0, 0.262, 0], [0.14, 0.25, 0], [0.15, 0.19, 0]], 0.009, NEGRO, 'liso', 14).cano([0.17, 0.19, -0.035], [0.34, 0.6, -0.09], 0.003, CROMO, 'liso', 0.0018, 6).bola(0.006, 'liso', CROMO, [0.34, 0.6, -0.09])
    o.pieza(new THREE.PlaneGeometry(0.1255, 0.0344), 'radio', DIAL, [0.0668, 0.119, 0.0568], [0.5117, 0.516, 0.8555, 0.86])
    o.caja(0.012, 0.012, 0.004, 'liso', LED_ROJO, [0.155, 0.17, 0.057])
  })
  mate(o, 0.42, 0, 0.42)
}

function ficha(o: Obra, x: number, y: number, z: number) {
  o.caja(0.16, 0.12, 0.008, 'metal', HIERRO, [x, y, z - 0.003])
  for (const s of [-1, 1]) o.torno([[0, 0.012], [0.017, 0.012], [0.019, 0]], 8, 'liso', NEGRO, [x + s * 0.035, y + 0.02, z - 0.006, 0, -Math.PI / 2]).cano([x + s * 0.035, y - 0.03, z - 0.006], [x + s * 0.035, y - 0.03, z - 0.018], 0.007, s > 0 ? CROMO : LED_ROJO, 'liso', 0.007, 6)
  for (const s of [-1, 1]) o.curva([[x + s * 0.13, y + 0.16, z], [x + s * 0.13, y + 0.16, z - 0.035], [x + s * 0.13, y + 0.02, z - 0.035], [x + s * 0.13, y + 0.02, z]], 0.008, NEGRO, 'liso', 6, 4)
}
function bafle(o: Obra, x: number, y: number, z: number, w: number, h: number, d: number, conos: readonly (readonly [number, number])[], lista: Bocina[]) {
  o.caja(w, h, d, 'pelo', pintura('#232326', 0.95), [x, y + h / 2, z], 0.012)
  o.pieza(new THREE.PlaneGeometry(w - 0.05, h - 0.05), 'rejilla', pintura('#8a8b8e', 0.8), [x, y + h / 2, z + d / 2 + 0.002])
  for (const sx of [-1, 1]) {
    for (const sy of [0, 1]) for (const sz of [-1, 1]) o.caja(0.05, 0.05, 0.05, 'metal', ACERO, [x + sx * (w / 2 - 0.02), y + 0.02 + sy * (h - 0.04), z + sz * (d / 2 - 0.02)])
    o.caja(0.006, 0.07, 0.17, 'liso', HIERRO, [x + sx * (w / 2 + 0.001), y + h * 0.62, z], 0.002)
    o.curva([[x + sx * (w / 2), y + h * 0.62, z - 0.06], [x + sx * (w / 2 + 0.028), y + h * 0.62, z - 0.045], [x + sx * (w / 2 + 0.028), y + h * 0.62, z + 0.045], [x + sx * (w / 2), y + h * 0.62, z + 0.06]], 0.008, NEGRO, 'liso', 6, 5)
  }
  ficha(o, x, y + h * 0.4, z - d / 2)
  for (const [v, r] of conos) {
    const c = { x, y: y + h * v, z: z + d / 2 + 0.006, r }
    o.pieza(new THREE.TorusGeometry(r * 1.03, r * 0.075, 5, 18), 'metal', pintura('#55575b', 0.5, 0.7), [c.x, c.y, c.z])
    lista.push(c)
  }
}

function equipo(o: Obra): Sonido {
  const bocinas: Bocina[] = []
  cajon(o, 0.4, 0, 0.42, 0.06, seeded(8), null)
  bafle(o, -0.32, 0, 0.4, 0.5, 0.82, 0.42, [[0.33, 0.185], [0.76, 0.085]], bocinas)
  const [x, y, z] = [0.36, 0.25, 0.42]
  o.caja(0.74, 0.3, 0.2, 'metal', pintura('#a9aeb3', 0.4, 0.5), [x, y + 0.15, z], 0.022).pieza(new THREE.PlaneGeometry(0.72, 0.288), 'casetera', CRUDO, [x, y + 0.15, z + 0.1015])
  for (const s of [-1, 1]) { const c = { x: x + s * 0.245, y: y + 0.144, z: z + 0.108, r: 0.098 }; o.pieza(new THREE.TorusGeometry(0.104, 0.009, 6, 24), 'liso', CROMO, [c.x, c.y, c.z]); bocinas.push(c) }
  o.curva([[x - 0.3, y + 0.29, z], [x - 0.29, y + 0.37, z], [x, y + 0.385, z], [x + 0.29, y + 0.37, z], [x + 0.3, y + 0.29, z]], 0.012, CROMO, 'liso', 16)
  o.cano([x + 0.2, y + 0.29, z - 0.07], [x + 0.42, y + 0.8, z - 0.12], 0.0035, CROMO, 'liso', 0.002, 6)
  for (let i = 0; i < 5; i++) o.caja(0.011, 0.007, 0.003, 'liso', i > 3 ? LED_ROJO : LED_VERDE, [x - 0.03 + i * 0.016, y + 0.232, z + 0.104])
  o.curva([[-0.1, 0.2, 0.18], [0.02, 0.012, 0.16], [0.2, 0.012, 0.2], [0.3, 0.27, 0.3]], 0.006, NEGRO, 'liso', 18)
  o.caja(0.34, 0.03, 0.3, 'carton', CRUDO, [-0.32, 0.835, 0.4, 0.2]); mate(o, -0.27, 0.85, 0.4)
  o.pieza(new THREE.PlaneGeometry(0.252, 0.045), 'casetera', DIAL, [x, y + 0.2505, z + 0.1022], [0.325, 0.773, 0.675, 0.93])
  return { ...SIN, bocinas, dial: x }
}

const COLORES = ['#ff2f6d', '#2fa8ff', '#ffb01f', '#7dff4a']
function boliche(o: Obra): Sonido {
  const bocinas: Bocina[] = []
  for (const s of [-1, 1]) { bafle(o, s * 0.63, 0, 0.4, 0.6, 0.64, 0.56, [[0.5, 0.25]], bocinas); bafle(o, s * 0.63, 0.645, 0.4, 0.5, 0.78, 0.44, [[0.34, 0.19], [0.8, 0.075]], bocinas) }
  mesa(o, 0.58, 0.42, 0.86, 0, 0.4, MADERA_OSCURA)
  o.en(0, 0.86, 0.4, 0, () => { o.caja(0.52, 0.06, 0.3, 'metal', NEGRO, [0, 0.03, 0], 0.012).pieza(new THREE.PlaneGeometry(0.5, 0.27).rotateX(-Math.PI / 2), 'consola', CRUDO, [0, 0.062, 0]) }, 0.12)
  for (let i = 0; i < 6; i++) o.caja(0.014, 0.008, 0.003, 'liso', i > 4 ? LED_ROJO : LED_VERDE, [0.09 + i * 0.022, 0.9, 0.552])
  o.pieza(new THREE.PlaneGeometry(0.58, 0.5), 'panel', CRUDO, [0, 0.58, 0.612]).caja(0.6, 0.52, 0.012, 'madera', MADERA_OSCURA, [0, 0.58, 0.603])
  const alto = 2.42
  for (const s of [-1, 1]) { o.cano([s * 0.62, 1.42, 0.3], [s * 0.62, alto, 0.3], 0.02, ACERO, 'metal', 0.02, 10); o.caja(0.16, 0.012, 0.16, 'metal', HIERRO, [s * 0.62, 1.432, 0.3]) }
  for (const [y, z] of [[alto, 0.3], [alto - 0.16, 0.3], [alto - 0.08, 0.42]]) o.cano([-0.86, y, z], [0.86, y, z], 0.014, ACERO, 'metal', 0.014, 8)
  for (let i = 0; i < 12; i++) { const a = -0.86 + i * 0.1433; o.cano([a, alto - (i % 2) * 0.16, 0.3], [a + 0.1433, alto - ((i + 1) % 2) * 0.16, 0.3], 0.006, ACERO, 'liso', 0.006, 5, false); o.cano([a, alto - (i % 2) * 0.16, 0.3], [a + 0.1433, alto - 0.08, 0.42], 0.006, ACERO, 'liso', 0.006, 5, false) }
  const faros = COLORES.map((color, i): Faro => {
    const x = [-0.72, -0.36, 0.36, 0.72][i]
    o.en(x, alto - 0.3, 0.38, 0, () => { o.torno([[0.05, -0.12], [0.074, -0.09], [0.082, 0.06], [0.092, 0.075], [0.088, 0.08], [0.074, 0.06]], 16, 'metal', NEGRO, [0, 0, 0]).curva([[-0.085, 0, 0], [-0.09, -0.11, 0], [0, -0.14, 0], [0.09, -0.11, 0], [0.085, 0, 0]], 0.007, HIERRO) }, Math.PI / 2 + 0.55)
    return { x, y: alto - 0.3, z: 0.38, color }
  })
  o.cano([0, alto - 0.16, 0.36], [0, alto - 0.3, 0.36], 0.003, HIERRO)
  o.curva([[-0.62, 1.44, 0.2], [-0.66, 1.0, 0.1], [-0.4, 0.03, 0.12], [0, 0.02, 0.15], [0.4, 0.03, 0.12], [0.62, 0.3, 0.1]], 0.008, NEGRO, 'liso', 18, 5)
  return { bocinas, faros, bola: { x: 0, y: alto - 0.42, z: 0.36 }, dial: null }
}

export function hacerParlante(o: Obra, nivel: number): Sonido {
  if (nivel === 1) { radio(o); return SIN }
  return nivel === 2 ? equipo(o) : boliche(o)
}
