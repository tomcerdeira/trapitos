import * as THREE from 'three'
import { seeded } from '../../rules'

const N = 256
export const hash = (n: number): number => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }

/** Ruido de valor que cierra cada `period` celdas en la imagen. */
function layer(seed: number, period: number, octaves: number): Float32Array {
  const out = new Float32Array(N * N)
  let amp = 0.5
  for (let o = 0; o < octaves; o++, period *= 2, amp *= 0.5) {
    const rng = seeded(seed + o * 101)
    const grid = Float32Array.from({ length: period * period }, rng)
    const step = period / N
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const [fx, fy] = [x * step, y * step]
      const [i, j] = [Math.floor(fx), Math.floor(fy)]
      const [u, v] = [fx - i, fy - j]
      const [a, b] = [u * u * (3 - 2 * u), v * v * (3 - 2 * v)]
      const [i1, j1] = [(i + 1) % period, (j + 1) % period]
      const top = grid[j * period + i] * (1 - a) + grid[j * period + i1] * a
      const low = grid[j1 * period + i] * (1 - a) + grid[j1 * period + i1] * a
      out[y * N + x] += (top * (1 - b) + low * b) * amp
    }
  }
  return stretch(out)
}
function stretch(a: Float32Array): Float32Array {
  let [lo, hi] = [Infinity, -Infinity]
  for (const v of a) { lo = Math.min(lo, v); hi = Math.max(hi, v) }
  return a.map((v) => (v - lo) / (hi - lo))
}

let data: Uint8Array<ArrayBuffer> | null = null
/** R manchas grandes, G manchas medianas, B grano, A azar por texel. Los cuatro canales repiten. */
function noiseData(): Uint8Array<ArrayBuffer> {
  if (data) return data
  const layers = [layer(11, 4, 5), layer(23, 8, 5), layer(37, 32, 3)]
  const rng = seeded(97)
  data = new Uint8Array(N * N * 4)
  for (let i = 0; i < N * N; i++) {
    for (let c = 0; c < 3; c++) data[i * 4 + c] = layers[c][i] * 255
    data[i * 4 + 3] = rng() * 255
  }
  return data
}

let tex: THREE.DataTexture | null = null
export function noiseTexture(): THREE.DataTexture {
  if (tex) return tex
  tex = new THREE.DataTexture(noiseData(), N, N, THREE.RGBAFormat)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.magFilter = THREE.LinearFilter
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

/** La misma lectura que hace el shader, para sembrar árboles fuera de los senderos. */
export function sampleNoise(u: number, v: number, channel: 0 | 1 | 2): number {
  const d = noiseData()
  const wrap = (n: number) => ((n % N) + N) % N
  const [x, y] = [u * N - 0.5, v * N - 0.5]
  const [i, j] = [Math.floor(x), Math.floor(y)]
  const [a, b] = [x - i, y - j]
  const at = (p: number, q: number) => d[(wrap(q) * N + wrap(p)) * 4 + channel] / 255
  return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b
}
