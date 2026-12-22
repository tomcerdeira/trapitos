import * as THREE from 'three'

/** Revelado de la imagen en un momento del día. */
export interface Grade {
  key: number
  min: number
  max: number
  slope: THREE.Color
  power: number
  sat: number
  shadow: THREE.Color
  light: THREE.Color
  bloom: number
}
type Row = [hour: number, key: number, min: number, max: number, slope: number, power: number, sat: number, shadow: number[], light: number[], bloom: number]

const ROWS: Row[] = [
  [0, 0.135, 0.6, 1.7, 1.03, 1.12, 1.2, [0.93, 1.0, 1.1], [1.05, 1.0, 0.92], 0.12],
  [5, 0.135, 0.6, 1.7, 1.03, 1.12, 1.2, [0.93, 1.0, 1.1], [1.04, 1.0, 0.95], 0.055],
  [6, 0.2, 0.5, 2.4, 1.04, 1.18, 1.2, [0.95, 1.0, 1.06], [1.05, 0.99, 0.94], 0.06],
  [8, 0.26, 0.45, 1.7, 1.05, 1.14, 1.2, [0.96, 1.0, 1.04], [1.03, 1.0, 0.96], 0.04],
  [12, 0.36, 0.4, 2.1, 1.05, 1.14, 1.2, [0.97, 1.0, 1.03], [1.01, 1.0, 0.98], 0.03],
  [17, 0.34, 0.45, 2.2, 1.05, 1.14, 1.22, [0.95, 1.0, 1.05], [1.04, 1.0, 0.94], 0.045],
  [18.3, 0.28, 0.5, 2.1, 1.05, 1.13, 1.26, [1.0, 1.0, 1.02], [1.05, 1.0, 0.92], 0.06],
  [19.4, 0.21, 0.5, 2.2, 1.05, 1.14, 1.26, [0.94, 0.99, 1.07], [1.06, 0.99, 0.9], 0.07],
  [20.2, 0.17, 0.6, 1.6, 1.04, 1.18, 1.24, [0.92, 0.99, 1.1], [1.05, 1.0, 0.93], 0.1],
  [21.2, 0.135, 0.6, 1.7, 1.03, 1.12, 1.2, [0.93, 1.0, 1.1], [1.05, 1.0, 0.92], 0.12],
  [24, 0.135, 0.6, 1.7, 1.03, 1.12, 1.2, [0.93, 1.0, 1.1], [1.05, 1.0, 0.92], 0.12],
]

const mix = THREE.MathUtils.lerp
export function gradeAt(hours: number, storm: number, out: Grade): Grade {
  const i = Math.max(0, ROWS.findIndex((r) => r[0] > hours) - 1)
  const [a, b] = [ROWS[i], ROWS[i + 1]]
  const k = (hours - a[0]) / (b[0] - a[0])
  const num = (n: 1 | 2 | 3 | 4 | 5 | 6 | 9) => mix(a[n], b[n], k)
  const rgb = (n: 7 | 8, c: THREE.Color) => c.setRGB(mix(a[n][0], b[n][0], k), mix(a[n][1], b[n][1], k), mix(a[n][2], b[n][2], k))
  out.key = num(1) * mix(1, 0.86, storm)
  out.min = num(2); out.max = num(3)
  out.slope.setScalar(num(4))
  out.power = num(5) * mix(1, 1.03, storm)
  out.sat = num(6) * mix(1, 0.92, storm)
  rgb(7, out.shadow); rgb(8, out.light)
  out.bloom = num(9) * mix(1, 1.5, storm)
  return out
}
export const newGrade = (): Grade => ({ key: 0.2, min: 0.5, max: 2, slope: new THREE.Color(1, 1, 1), power: 1.2, sat: 1.2, shadow: new THREE.Color(1, 1, 1), light: new THREE.Color(1, 1, 1), bloom: 0.05 })
