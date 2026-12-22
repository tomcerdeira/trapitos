import * as THREE from 'three'
import { seeded } from '../../rules'

const N = 256
let olas: THREE.DataTexture | null = null
let manchas: THREE.DataTexture | null = null

function dato(px: Uint8Array): THREE.DataTexture {
  const t = new THREE.DataTexture(px, N, N, THREE.RGBAFormat)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 8
  t.needsUpdate = true
  return t
}

/** Pendiente (rg) y altura (b) de un oleaje que se repite sin costura. */
export function texturaOlas(): THREE.DataTexture {
  if (olas) return olas
  const rng = seeded(1536)
  const seno = Float32Array.from({ length: 4096 }, (_, i) => Math.sin((i / 4096) * Math.PI * 2))
  const h = new Float32Array(N * N)
  for (let w = 0; w < 46; w++) {
    const f = 2 + Math.floor(rng() ** 1.6 * 26)
    const a = (rng() - 0.5) * 2.4
    const [kx, kz] = [Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f)]
    const [amp, fase] = [1 / Math.max(2, Math.hypot(kx, kz)) ** 1.15, Math.floor(rng() * 4096)]
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) h[j * N + i] += amp * seno[((kx * i + kz * j) * 16 + fase) & 4095]
  }
  const px = new Uint8Array(N * N * 4)
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i
    const dx = h[j * N + ((i + 1) % N)] - h[j * N + ((i + N - 1) % N)]
    const dz = h[((j + 1) % N) * N + i] - h[((j + N - 1) % N) * N + i]
    px.set([THREE.MathUtils.clamp(128 + dx * 420, 0, 255), THREE.MathUtils.clamp(128 + dz * 420, 0, 255), THREE.MathUtils.clamp(128 + h[k] * 60, 0, 255), 255], k * 4)
  }
  return (olas = dato(px))
}

/** Ruido suave en cuatro canales, para variar color a gran escala. */
export function texturaManchas(): THREE.DataTexture {
  if (manchas) return manchas
  const rng = seeded(1810)
  const px = new Uint8Array(N * N * 4)
  for (let c = 0; c < 4; c++) {
    const v = new Float32Array(N * N)
    for (let o = 4, amp = 0.5; o <= 64; o *= 2, amp *= 0.55) {
      const g = Float32Array.from({ length: o * o }, () => rng())
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const [x, y] = [(i / N) * o, (j / N) * o]
        const [x0, y0] = [Math.floor(x), Math.floor(y)]
        const [u, w] = [x - x0, y - y0].map((q) => q * q * (3 - 2 * q))
        const at = (p: number, q: number) => g[(q % o) * o + (p % o)]
        v[j * N + i] += amp * ((at(x0, y0) * (1 - u) + at(x0 + 1, y0) * u) * (1 - w) + (at(x0, y0 + 1) * (1 - u) + at(x0 + 1, y0 + 1) * u) * w)
      }
    }
    for (let k = 0; k < N * N; k++) px[k * 4 + c] = THREE.MathUtils.clamp((v[k] / 1.02) * 255, 0, 255)
  }
  return (manchas = dato(px))
}
