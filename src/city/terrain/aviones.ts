import * as THREE from 'three'
import { Kit, type P2, V, pintura } from '../hitos/kit'

const BLANCO = pintura('#f2f3f3', 0.32, 0.05)
const CELESTE = pintura('#2f9bd6', 0.4)
const AZUL = pintura('#123a6d', 0.4)
const GRIS = pintura('#b8bdc0', 0.45, 0.3)
const NEGRO = pintura('#14181b', 0.3)
const VIDRIO = pintura('#1a2126', 0.1, 0.1, '#ffe9c4', 0.7)
const BALIZA = pintura('#ff3b2a', 0.4, 0, '#ff2a18', 12)

/** Wing or rudder profile extruded by its thickness: points in plan [across, along]. */
function plano(k: Kit, pts: readonly P2[], y0: number, diedro: number, e: number) {
  const arriba = pts.map(([x, z]): [number, number, number] => [x, y0 + Math.abs(x) * diedro + e / 2, z])
  const abajo = pts.map(([x, z]): [number, number, number] => [x, y0 + Math.abs(x) * diedro - e / 2, z])
  k.quad('liso', arriba[0], arriba[1], arriba[2], arriba[3], GRIS).quad('liso', abajo[3], abajo[2], abajo[1], abajo[0], GRIS)
  pts.forEach((_, i) => { const j = (i + 1) % 4; k.quad('liso', abajo[i], abajo[j], arriba[j], arriba[i], GRIS) })
}

/** 36 m domestic airliner, nose toward +z, wheels at y = 0. */
export function avion(): THREE.BufferGeometry {
  const k = new Kit()
  const Y = 3.5
  k.con(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, Y, 0), () =>
    k.torno('liso', [[0.15, -18.5], [0.7, -16], [1.5, -11], [1.88, -7], [1.88, 11], [1.7, 13.4], [1.2, 15.4], [0.55, 16.7], [0.02, 17.1]], 0, 0, 0, BLANCO, 16, true))
  for (const s of [-1, 1]) {
    k.tramo('liso', s * 1.86 - 0.03, s * 1.86 + 0.03, Y + 0.32, Y + 0.68, -10, 12, VIDRIO, s > 0 ? 'X' : 'x').tramo('liso', s * 1.84 - 0.05, s * 1.84 + 0.05, Y - 0.42, Y - 0.1, -11, 13, CELESTE, s > 0 ? 'X' : 'x')
    const ala: P2[] = [[s * 1.4, 4.6], [s * 17.4, -4.9], [s * 17.4, -6.5], [s * 1.4, -2.8]]
    plano(k, s > 0 ? ala : [...ala].reverse(), Y - 0.9, 0.09, 0.32)
    const cola: P2[] = [[s * 0.4, -13.2], [s * 6.4, -16.4], [s * 6.4, -17.6], [s * 0.4, -16.6]]
    plano(k, s > 0 ? cola : [...cola].reverse(), Y + 0.7, 0.08, 0.2)
    k.tubo('liso', V(s * 5.4, Y - 1.75, -0.8), V(s * 5.4, Y - 1.7, 3.6), 0.86, AZUL, 14, 1.05).tubo('liso', V(s * 5.4, Y - 1.7, 3.5), V(s * 5.4, Y - 1.7, 3.62), 0.98, NEGRO, 14, 0.9, true)
    k.caja('liso', s * 5.4, Y - 0.95, 1, 0.3, 0.9, 2.6, GRIS).caja('liso', s * 2.6, 1.4, -1.4, 0.28, 2, 0.28, GRIS)
    k.tubo('liso', V(s * 2.6 - 0.35, 0.55, -1.4), V(s * 2.6 + 0.35, 0.55, -1.4), 0.55, NEGRO, 10, 0.55, true).caja('liso', s * 17.4, Y + 0.68, -5.6, 0.2, 0.16, 0.5, BALIZA)
  }
  const T: [number, number][] = [[-10.6, Y + 1.5], [-15.6, Y + 7.4], [-17.8, Y + 7.4], [-17, Y + 1.1]]
  for (const s of [-1, 1]) { const p = T.map(([z, y]): [number, number, number] => [s * 0.14, y, z]); if (s > 0) k.quad('liso', p[0], p[3], p[2], p[1], CELESTE); else k.quad('liso', p[0], p[1], p[2], p[3], CELESTE) }
  k.quad('liso', [0.14, T[0][1], T[0][0]], [0.14, T[1][1], T[1][0]], [-0.14, T[1][1], T[1][0]], [-0.14, T[0][1], T[0][0]], CELESTE)
  k.caja('liso', 0, Y + 0.85, 14.1, 1.9, 0.5, 0.7, NEGRO, 'XxZY').caja('liso', 0, 1.3, 12.4, 0.22, 1.9, 0.22, GRIS)
  k.tubo('liso', V(-0.3, 0.42, 12.4), V(0.3, 0.42, 12.4), 0.42, NEGRO, 10, 0.42, true)
  return k.geometria('liso')
}

const CICLO = 150
const RODAJE = 34
const ACEL = 2.3
const suave = (t: number) => { const q = Math.min(1, Math.max(0, t)); return q * q * (3 - 2 * q) }

/** Looping takeoff and landing. Returns meters along the runway from the threshold, height and pitch, or null if not visible. */
export function vuelo(t: number, pista: number): { s: number; y: number; cabeceo: number } | null {
  const c = t % CICLO
  if (c < 80) {
    const v = ACEL * RODAJE
    const s = c < RODAJE ? (ACEL * c * c) / 2 : (ACEL * RODAJE * RODAJE) / 2 + v * (c - RODAJE)
    const a = Math.max(0, c - RODAJE)
    return { s: 60 + s, y: a < 6 ? a * a * 0.9 : 32.4 + (a - 6) * 10.8, cabeceo: 0.2 * suave(a / 4) }
  }
  if (c < 88) return null
  // Lands in the same direction: descends at 3 degrees and brakes on the runway
  const a = c - 88
  const toca = 40
  if (a < toca) return { s: 330 - (toca - a) * 70, y: Math.max(0, (toca - a) * 3.7 - 2 * suave((a - 34) / 6)), cabeceo: 0.05 + 0.04 * suave((a - 34) / 5) }
  const f = Math.min(22, a - toca)
  return { s: Math.min(pista - 120, 330 + 70 * f - (3.1 * f * f) / 2), y: 0, cabeceo: 0.05 * (1 - suave(f / 3)) }
}
