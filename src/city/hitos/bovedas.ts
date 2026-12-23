import * as THREE from 'three'
import type { Rng } from '../../rules'
import { type Kit, type Pintura, V, pintura } from './kit'
import type { Clave } from './materiales'
import { BRONCE, COBRE, HIERRO } from './paleta'

/** Everything faces +z with the front on plane 0 and goes back to -d. */
export interface Lote { w: number; d: number; h: number }
interface Piedra { k: Clave; p: Pintura }
const PIEDRAS: Piedra[] = [
  { k: 'plaster', p: pintura('#f1ede3', 0.8) }, { k: 'concrete', p: pintura('#e4e0d6', 0.8) }, { k: 'concrete', p: pintura('#bdb8ad', 0.9) }, { k: 'plaster', p: pintura('#d8cbb0', 0.9) },
  { k: 'concrete', p: pintura('#8d8982', 0.9) }, { k: 'plaster', p: pintura('#c9c4ba', 0.9) }, { k: 'concrete', p: pintura('#6a6560', 0.6) },
]
const MARMOL = pintura('#e9e5db', 0.45)
const GRANITO = pintura('#7d7973', 0.4)
const NEGRO = pintura('#26262a', 0.14)
const VERDIN = pintura('#3f4a42', 0.55, 0.45)
const VITRAL = pintura('#171d20', 0.12, 0.1)
const TECHOS = ['#d9d6ce', '#b4b0a7', '#928e86', '#c8bfae', '#a56a52', '#7c8476'].map((c) => pintura(c, 1))
const uno = <T>(rng: Rng, l: readonly T[]): T => l[Math.floor(rng() * l.length)]

/** Gable roof with its front and back triangles. */
function tejado(k: Kit, w: number, y: number, alto: number, z0: number, z1: number, p: Pintura, key: Clave = 'liso') {
  const [a, c] = [w / 2, y + alto]
  k.quad(key, [a, y, z1], [a, y, z0], [0, c, z0], [0, c, z1], p).quad(key, [-a, y, z0], [-a, y, z1], [0, c, z1], [0, c, z0], p)
  k.quad(key, [-a, y, z1], [a, y, z1], [0, c, z1], [0, c, z1], p).quad(key, [a, y, z0], [-a, y, z0], [0, c, z0], [0, c, z0], p)
}
export function cruz(k: Kit, x: number, y: number, z: number, h: number, p: Pintura, key: Clave = 'liso'): void {
  const g = h * 0.13
  k.caja(key, x, y + h / 2, z, g, h, g, p, 'XxZz').caja(key, x, y + h * 0.68, z, h * 0.56, g, g, p, 'XxZzYy')
}
function cupulita(k: Kit, x: number, y: number, z: number, r: number, p: Pintura, seg: number, key: Clave = 'liso') {
  k.torno(key, [[r, 0], [r * 0.92, r * 0.42], [r * 0.62, r * 0.8], [r * 0.16, r * 0.98], [r * 0.12, r * 1.25], [0.01, r * 1.35]], x, y, z, p, seg, true)
}
function urna(k: Kit, x: number, y: number, z: number, h: number, p: Pintura, seg = 10) {
  k.torno('liso', [[0.24, 0], [0.24, 0.1], [0.09, 0.2], [0.13, 0.28], [0.34, 0.6], [0.36, 0.72], [0.2, 0.8], [0.1, 0.92], [0.01, 1]].map(([r, e]) => [r * h, e * h] as const), x, y, z, p, seg, true)
}
const CABEZA = new THREE.SphereGeometry(0.115, 8, 6)
/** Draped statue, 1.75 m; with wings it is an angel. */
export function estatua(k: Kit, x: number, y: number, z: number, giro: number, p: Pintura, o: { alas?: boolean; escala?: number; brazo?: number } = {}): void {
  const s = o.escala ?? 1
  k.con(new THREE.Matrix4().makeRotationY(giro).scale(V(s, s, s)).setPosition(x, y, z), () => {
    k.con(new THREE.Matrix4().makeScale(1, 1, 0.8), () => k.torno('liso', [[0.36, 0], [0.3, 0.12], [0.25, 0.5], [0.21, 0.92], [0.17, 1.05], [0.21, 1.28], [0.19, 1.42], [0.07, 1.5], [0.06, 1.56]], 0, 0, 0, p, 11, true))
    k.con(new THREE.Matrix4().makeScale(0.92, 1.2, 1).setPosition(0, 1.66, 0.03), () => k.geo('liso', CABEZA, p))
    const mano = o.brazo ?? 0.1
    k.tubo('liso', V(0.2, 1.38, 0), V(0.3, 1.12, 0.14), 0.065, p, 6).tubo('liso', V(0.3, 1.12, 0.14), V(0.26 - mano, 1.12 + mano * 2.6, 0.34), 0.055, p, 6, 0.04)
    k.tubo('liso', V(-0.2, 1.38, 0), V(-0.3, 1.1, 0.12), 0.065, p, 6).tubo('liso', V(-0.3, 1.1, 0.12), V(-0.06, 1.02, 0.28), 0.055, p, 6, 0.04)
    for (let i = 0; i < 4; i++) k.barra('liso', V(-0.16 + i * 0.1, 0.95, 0.15), V(-0.24 + i * 0.16, 0.04, 0.27), 0.035, p)
    if (o.alas) for (const q of [-1, 1]) for (let i = 0; i < 4; i++) k.barra('liso', V(q * 0.08, 1.38 - i * 0.07, -0.16), V(q * (0.62 - i * 0.1), 1.78 - i * 0.42, -0.36), 0.05, p, 0.2)
  })
}

/** Silhouette of an ordinary vault: slab roof, door and a crown, about 30 triangles. */
export function boveda(k: Kit, l: Lote, rng: Rng): void {
  const { w, d, h } = l
  const q = uno(rng, PIEDRAS)
  k.tramo(q.k, -w / 2, w / 2, 0.18, h, -d, 0, q.p, 'XxZz').tramo('concrete', -w / 2, w / 2, h, h + 0.26, -d, 0.2, rng() < 0.6 ? q.p : uno(rng, TECHOS), 'XxZzY')
  k.quad('liso', [-w * 0.2, 0.4, 0.02], [w * 0.2, 0.4, 0.02], [w * 0.2, 2.5, 0.02], [-w * 0.2, 2.5, 0.02], rng() < 0.3 ? VERDIN : HIERRO)
  const [y, r] = [h + 0.26, rng()]
  if (r < 0.24) tejado(k, w, y, w * 0.26, -d, 0.2, q.p, q.k)
  else if (r < 0.33) cupulita(k, 0, y, -d / 2, w * 0.34, rng() < 0.35 ? COBRE : q.p, 8, 'concrete')
  else if (r < 0.47) cruz(k, 0, y, -0.2, 0.9 + rng() * 0.5, q.p, 'concrete')
  else if (r < 0.6) k.tramo('liso', -w * 0.22, w * 0.22, y, y + 0.35, -d * 0.7, -d * 0.35, VITRAL, 'XxZzY')
  else if (r < 0.65) k.torno('concrete', [[0.34, 0], [0.22, 2.1], [0.01, 2.5]], 0, y, -d * 0.4, q.p, 4)
  else if (r < 0.69) k.torno('concrete', [[0.36, 0], [0.24, 0.8], [0.27, 1.4], [0.1, 1.6], [0.13, 1.8], [0.01, 1.95]], 0, y, -0.5, MARMOL, 6, true)
  else if (r < 0.86) k.tramo(q.k, -w * 0.36, w * 0.36, y, y + 0.55, -0.45, 0.05, q.p, 'XxZzY')
}

const arcoDe = (w: number, h: number, punta: boolean): THREE.Shape => {
  const [s, r] = [new THREE.Shape(), w / 2]
  s.moveTo(-r, 0).lineTo(r, 0).lineTo(r, h - (punta ? w * 0.86 : r))
  if (punta) s.quadraticCurveTo(r, h - w * 0.3, 0, h).quadraticCurveTo(-r, h - w * 0.3, -r, h - w * 0.86)
  else s.absarc(0, h - r, r, 0, Math.PI, false)
  return s.closePath()
}
type Remate = 'recta' | 'arco' | 'punta'
/** Iron and glass door with stone frame, bars, rails and a cross. */
function entrada(k: Kit, w: number, y: number, h: number, p: Pintura, metal: Pintura, forma: Remate = 'recta') {
  if (forma === 'recta') {
    k.quad('liso', [-w / 2, y, 0.03], [w / 2, y, 0.03], [w / 2, y + h, 0.03], [-w / 2, y + h, 0.03], VITRAL)
    for (const s of [-1, 1]) k.caja('liso', s * (w / 2 + 0.09), y + h / 2, 0.07, 0.18, h, 0.14, p, 'XxZ')
    k.caja('liso', 0, y + h + 0.1, 0.09, w + 0.5, 0.2, 0.18, p, 'XxZYy')
  } else {
    const s = arcoDe(w + 0.36, h + 0.2, forma === 'punta')
    s.holes.push(new THREE.Path(arcoDe(w, h, forma === 'punta').getPoints(6)))
    k.recorte('liso', s, 0.16, 0, y, 0, p, 6).recorte('liso', arcoDe(w, h, forma === 'punta'), 0.03, 0, y, 0, VITRAL, 6)
  }
  const alto = forma === 'recta' ? h : h - w * (forma === 'punta' ? 0.6 : 0.4)
  for (let i = 0; i <= 6; i++) k.caja('liso', -w / 2 + 0.03 + ((w - 0.06) * i) / 6, y + alto / 2, 0.07, i % 3 ? 0.025 : 0.06, alto, 0.05, metal, 'XxZ')
  for (const t of [0.02, 0.34, 0.7, 0.98]) k.caja('liso', 0, y + alto * t, 0.075, w, 0.06, 0.05, metal, 'ZYy')
  k.caja('liso', 0, y + alto * 0.17, 0.06, w * 0.92, alto * 0.3, 0.04, metal, 'Z')
  cruz(k, 0, y + alto * 0.4, 0.1, 0.55, metal)
}
/** Blank bronze plaques and a wreath next to the door. */
function placas(k: Kit, w: number, rng: Rng) {
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) if (rng() < 0.7) k.caja('liso', s * w * 0.37, 1.35 + i * 0.55, 0.03, w * 0.13, 0.34, 0.05, BRONCE, 'XxZYy')
  if (rng() < 0.5) k.con(k.giro((rng() < 0.5 ? -1 : 1) * w * 0.37, 2.6, 0.05, 0, Math.PI / 2), () => k.torno('liso', [[0.2, 0], [0.17, 0.05], [0.12, 0.05], [0.09, 0]], 0, 0, 0, VERDIN, 9, true))
}
const moldura = (k: Kit, w: number, y: number, d: number, p: Pintura) => { for (const [e, v] of [[0, 0.1], [0.12, 0.2], [0.26, 0.32]] as const) k.tramo('liso', -w / 2, w / 2, y + e, y + e + 0.15, -d, v, p, 'XxZzYy') }
const zocalo = (k: Kit, w: number, d: number) => k.tramo('concrete', -w / 2, w / 2, 0.18, 0.5, -d, 0.16, GRANITO, 'XxZzY').tramo('concrete', -w * 0.32, w * 0.32, 0.18, 0.34, 0.16, 0.42, GRANITO, 'XxZY')

const TIPOS: ((k: Kit, l: Lote, q: Piedra, rng: Rng) => void)[] = [
  function templo(k, { w, d, h }, q) {
    k.tramo(q.k, -w / 2, w / 2, 0.5, h, -d, -0.7, q.p, 'XxZz').tramo('liso', -w / 2, w / 2, h - 0.5, h, -0.75, 0.05, q.p, 'XxZy')
    for (const x of w > 3.2 ? [-0.42, -0.2, 0.2, 0.42] : [-0.4, 0.4]) k.torno('liso', [[0.2, 0], [0.2, 0.12], [0.15, 0.18], [0.125, h - 1.25], [0.2, h - 1.1], [0.2, h - 1]], x * w, 0.5, -0.14, q.p, 9)
    k.en(0, 0, -0.7, 0, () => entrada(k, 1, 0.5, 2.3, q.p, VERDIN))
    moldura(k, w, h, d, q.p)
    tejado(k, w, h + 0.41, w * 0.24, -d, 0.3, q.p)
    cruz(k, 0, h + 0.38 + w * 0.24, 0.1, 0.9, q.p)
  },
  function domo(k, { w, d, h }, q, rng) {
    k.tramo(q.k, -w / 2, w / 2, 0.5, h, -d, 0, q.p, 'XxZz')
    for (const s of [-1, 1]) k.caja('liso', s * (w / 2 - 0.2), (h + 0.5) / 2, 0.06, 0.34, h - 0.5, 0.14, q.p, 'XxZ')
    entrada(k, 1, 0.5, 2.5, MARMOL, HIERRO, 'arco'); moldura(k, w, h, d, q.p)
    const r = Math.min(w, d) * 0.4
    k.tramo('liso', -w / 2, w / 2, h + 0.4, h + 0.41, -d, 0.2, q.p, 'Y').torno('liso', [[r * 1.05, 0], [r * 1.05, 0.2], [r * 0.92, 0.25], [r * 0.92, 0.95], [r * 1.12, 1.05], [r * 1.12, 1.2]], 0, h + 0.4, -d / 2, q.p, 20)
    for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * Math.PI * 2; k.en(Math.sin(a) * r * 0.92, h + 0.75, -d / 2 + Math.cos(a) * r * 0.92, a, () => k.caja('liso', 0, 0.22, 0, 0.3, 0.5, 0.08, VITRAL, 'Z')) }
    cupulita(k, 0, h + 1.6, -d / 2, r, rng() < 0.6 ? COBRE : q.p, 20)
    cruz(k, 0, h + 1.55 + r * 1.3, -d / 2, 0.8, HIERRO)
  },
  function gotica(k, { w, d, h }, q) {
    k.tramo(q.k, -w / 2, w / 2, 0.5, h, -d, 0, q.p, 'XxZz')
    entrada(k, 0.95, 0.5, 2.7, q.p, HIERRO, 'punta')
    tejado(k, w, h, w * 0.75, -d, 0, q.p)
    for (const s of [-1, 1]) for (const z of [0.05, -d + 0.2]) {
      k.caja('liso', s * (w / 2 - 0.17), h / 2 + 0.45, z, 0.36, h + 0.3, 0.36, q.p, 'XxZz').torno('liso', [[0.3, 0], [0.01, 1.3]], s * (w / 2 - 0.17), h + 0.6, z, q.p, 4)
      if (z > 0) k.barra('liso', V(s * w * 0.5, h + 0.05, 0.1), V(0, h + w * 0.75 + 0.1, 0.1), 0.2, q.p)
    }
    k.con(k.giro(0, h + w * 0.2, 0.02, 0, Math.PI / 2), () => k.torno('liso', [[0.42, 0], [0.42, 0.1], [0.32, 0.1], [0.3, 0.02]], 0, 0, 0, q.p, 14).torno('liso', [[0.3, 0.03], [0.01, 0.03]], 0, 0, 0, VITRAL, 14))
    k.torno('liso', [[0.34, 0], [0.3, 0.5], [0.02, 2.3]], 0, h + w * 0.7, -d * 0.45, q.p, 8); cruz(k, 0, h + w * 0.7 + 2.2, -d * 0.45, 0.55, HIERRO)
  },
  function deco(k, { w, d, h }, _q, rng) {
    const p = rng() < 0.6 ? NEGRO : pintura('#6d4a43', 0.18)
    k.tramo('liso', -w / 2, w / 2, 0.5, h * 0.86, -d, 0, p, 'XxZzY').tramo('liso', -w * 0.36, w * 0.36, h * 0.86, h, -d, 0.1, p, 'XxZzYy').tramo('liso', -w * 0.24, w * 0.24, h, h + 0.35, -d * 0.8, 0.16, p, 'XxZzYy')
    entrada(k, 1.1, 0.5, 2.4, p, BRONCE)
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.caja('liso', s * (w * 0.27 + i * 0.17), h * 0.45, 0.05, 0.08, h * 0.76, 0.1, p, 'XxZY')
    cruz(k, 0, h * 0.86 - 0.75, 0.16, 1.2, MARMOL)
  },
  function nouveau(k, { w, d, h }, q) {
    k.tramo(q.k, -w / 2, w / 2, 0.5, h, -d, 0, q.p, 'XxZzY')
    entrada(k, 1.05, 0.5, 2.6, q.p, VERDIN, 'arco')
    const s = new THREE.Shape().moveTo(-w / 2, 0).lineTo(w / 2, 0).bezierCurveTo(w * 0.42, w * 0.12, w * 0.3, w * 0.05, w * 0.24, w * 0.2).bezierCurveTo(w * 0.15, w * 0.36, -w * 0.15, w * 0.36, -w * 0.24, w * 0.2).bezierCurveTo(-w * 0.3, w * 0.05, -w * 0.42, w * 0.12, -w / 2, 0)
    moldura(k, w, h - 0.3, d, q.p); k.recorte('liso', s, 0.5, 0, h + 0.1, -0.3, q.p, 5)
    for (const x of [-0.42, 0.42]) { k.torno('liso', [[0.17, 0], [0.13, 0.12], [0.12, h - 1], [0.19, h - 0.85]], x * w, 0.5, 0.08, q.p, 8); urna(k, x * w, h + 0.1, 0, 0.8, q.p) }
    for (let i = 0; i < 7; i++) { const t = i / 6; k.caja('liso', (t - 0.5) * w * 0.5, h - 0.45 - Math.sin(t * Math.PI) * 0.22, 0.1, 0.15, 0.15, 0.1, q.p, 'XxZYy') }
    estatua(k, 0, h + 0.1 + w * 0.28, -0.05, 0, MARMOL, { alas: true, escala: 0.8, brazo: 0.24 })
  },
  function monumento(k, { w, d, h }, q, rng) {
    const [z, p] = [-d / 2, rng() < 0.4 ? NEGRO : GRANITO]
    k.tramo('concrete', -w / 2, w / 2, 0.18, 0.75, -d, 0, q.p, 'XxZzY').tramo('liso', -w * 0.3, w * 0.3, 0.75, 1.05, z - w * 0.3, z + w * 0.3, p, 'XxZzY').tramo('liso', -w * 0.22, w * 0.22, 1.05, h * 0.62, z - w * 0.22, z + w * 0.22, p, 'XxZzY').tramo('liso', -w * 0.27, w * 0.27, h * 0.62, h * 0.62 + 0.2, z - w * 0.27, z + w * 0.27, p, 'XxZzYy')
    k.caja('liso', 0, 1.8, z + w * 0.22 + 0.02, w * 0.28, 0.6, 0.05, BRONCE, 'XxZY')
    if (rng() < 0.6) estatua(k, 0, h * 0.62 + 0.2, z, 0, rng() < 0.5 ? VERDIN : MARMOL, { alas: rng() < 0.6, escala: 1.15, brazo: 0.2 })
    else k.torno('liso', [[0.42, 0], [0.26, 3.4], [0.01, 3.9]], 0, h * 0.62 + 0.2, z, p, 4)
    for (const x of [-1, 1]) { urna(k, x * w * 0.4, 0.75, -0.3, 0.7, q.p); k.barra('liso', V(x * w * 0.4, 1.1, -0.3), V(x * w * 0.4, 1.1, -d + 0.2), 0.05, HIERRO) }
  },
]
/** Vault to be seen from the avenue. */
export function bovedaFina(k: Kit, l: Lote, n: number, rng: Rng): void {
  zocalo(k, l.w, l.d)
  const tipo = TIPOS[n % TIPOS.length]
  tipo(k, l, uno(rng, PIEDRAS), rng)
  if (n % TIPOS.length !== 5) placas(k, l.w, rng)
}
const CIPRES = ['#4c5a30', '#435229', '#566334'].map((c) => pintura(c, 1))
/** Cemetery cypress: narrow column with an uneven outline. */
export function cipres(k: Kit, x: number, z: number, h: number, rng: Rng, fino = true): void {
  const tono = uno(rng, CIPRES)
  if (!fino) { k.torno('liso', [[h * 0.05, 0.6], [h * 0.09, h * 0.3], [h * 0.065, h * 0.7], [0.01, h]], x, 0.18, z, pintura('#28331b', 1), 5, true); return }
  k.tubo('liso', V(x, 0.18, z), V(x, 1.6, z), 0.17, pintura('#4a3d30', 1), 7)
  const [filas, seg, o] = [22, 14, k.malla('grass')]
  const p = Array.from({ length: 9 }, (_, i) => pintura(tono.c.clone().multiplyScalar(0.45 + i * 0.1), 1))
  const base = o.nv
  const mechas = Array.from({ length: seg }, () => rng())
  for (let j = 0; j <= filas; j++) for (let i = 0; i <= seg; i++) {
    const t = j / filas
    const a = ((i + (j % 2) * 0.5) / seg) * Math.PI * 2
    const mecha = 0.88 + 0.13 * Math.sin(mechas[i % seg] * 6 + j * (1.1 + mechas[i % seg])) + (rng() - 0.5) * 0.12
    const q = h * 0.088 * Math.min(1, 0.3 + t * 4.5) * (1 - t ** 2.4) ** 0.85 * mecha + 0.01
    k.vert(o, x + Math.sin(a) * q, 0.8 + (h - 0.8) * t, z + Math.cos(a) * q, Math.sin(a), 0.25 + (mecha - 0.88) * 3, Math.cos(a), i * 0.33, t * h * 0.35, p[Math.max(0, Math.min(8, Math.round((mecha - 0.68) * 20)))])
    if (!i || !j) continue
    const v = base + j * (seg + 1) + i
    o.tri(v - seg - 2, v - seg - 1, v); o.tri(v - seg - 2, v, v - 1)
  }
}
