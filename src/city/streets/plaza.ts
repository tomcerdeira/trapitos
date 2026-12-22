import type { Vec2 } from '../../core/types'
import type { Block } from '../city'
import { sampleNoise } from './noise'
import type { Outline } from './outline'
import { mainAxis } from './outline'

/** Ejes de una plaza: `u` a lo largo del lado mayor, medias medidas hx, hz y centro propio. */
export interface PlazaFrame { ax: Vec2; cx: number; cz: number; hx: number; hz: number; strip: boolean }
const LARGE = 95
const STRIP = 19

export function plazaFrame(b: Block, o: Outline): PlazaFrame {
  const ax = mainAxis(o)
  let [u0, u1, v0, v1] = [Infinity, -Infinity, Infinity, -Infinity]
  for (let i = 0; i < b.pts.length; i += 2) {
    const u = b.pts[i] * ax.x + b.pts[i + 1] * ax.z
    const v = -b.pts[i] * ax.z + b.pts[i + 1] * ax.x
    u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v)
  }
  const [cu, cv] = [(u0 + u1) / 2, (v0 + v1) / 2]
  const [hx, hz] = [(u1 - u0) / 2, (v1 - v0) / 2]
  return { ax, cx: cu * ax.x - cv * ax.z, cz: cu * ax.z + cv * ax.x, hx, hz, strip: Math.min(hx, hz) < STRIP }
}
export const toPlaza = (f: PlazaFrame, x: number, z: number): Vec2 => {
  const [px, pz] = [x - f.cx, z - f.cz]
  return { x: px * f.ax.x + pz * f.ax.z, z: -px * f.ax.z + pz * f.ax.x }
}
export const fromPlaza = (f: PlazaFrame, u: number, v: number): Vec2 => ({ x: f.cx + u * f.ax.x - v * f.ax.z, z: f.cz + u * f.ax.z + v * f.ax.x })

const big = (f: PlazaFrame) => Math.max(f.hx, f.hz) > LARGE
/** Metros hasta el borde del sendero más cercano; negativo adentro. Tiene que coincidir con PLAZA_GLSL. */
export function pathDistance(f: PlazaFrame, u: number, v: number): number {
  const [x, y] = [Math.abs(u), Math.abs(v)]
  if (f.strip) return x - 1.6
  if (big(f)) {
    const at = (p: number, q: number) => sampleNoise(p / 420, q / 420, 0) - 0.5
    const n = at(u, v)
    const g = Math.hypot(at(u + 2, v) - n, at(u, v + 2) - n) / 2
    return Math.min(Math.abs(n) / Math.max(g, 0.0012) - 1.8, Math.abs(Math.min(f.hx - x, f.hz - y) - 9) - 1.4)
  }
  const round = Math.min(13, Math.min(f.hx, f.hz) * 0.3)
  const r = Math.hypot(u, v)
  const diagonal = Math.abs(x * f.hz - y * f.hx) / Math.hypot(f.hx, f.hz) - 1.8
  const cross = Math.min(x, y) - 1.5
  return Math.max(Math.min(diagonal, cross, r - round), round * 0.42 - r)
}
export const plazaRound = (f: PlazaFrame): number => (f.strip || big(f) ? 0 : Math.min(13, Math.min(f.hx, f.hz) * 0.3))

export const PLAZA_GLSL = /* glsl */ `
float senderoDist(vec2 p, vec2 h) {
  vec2 a = abs(p);
  if (min(h.x, h.y) < ${STRIP.toFixed(1)}) return a.x - 1.6;
  if (max(h.x, h.y) > ${LARGE.toFixed(1)}) {
    float n = texture2D(tRuido, p / 420.0).r - 0.5;
    float g = length(vec2(texture2D(tRuido, (p + vec2(2.0, 0.0)) / 420.0).r - 0.5 - n, texture2D(tRuido, (p + vec2(0.0, 2.0)) / 420.0).r - 0.5 - n)) / 2.0;
    return min(abs(n) / max(g, 0.0012) - 1.8, abs(min(h.x - a.x, h.y - a.y) - 9.0) - 1.4);
  }
  float ronda = min(13.0, min(h.x, h.y) * 0.3);
  float r = length(p);
  float diagonal = abs(a.x * h.y - a.y * h.x) / length(h) - 1.8;
  return max(min(min(diagonal, min(a.x, a.y) - 1.5), r - ronda), ronda * 0.42 - r);
}`
