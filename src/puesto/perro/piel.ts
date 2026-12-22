import * as THREE from 'three'
import type { Carne } from './huesos'

/** Distancia con signo a una cápsula de radio variable, aplastada en x. */
export function hasta(c: Carne, x: number, y: number, z: number): number {
  const k = c.ancho ?? 1
  const ax = c.a[0], ay = c.a[1], az = c.a[2]
  const ex = c.b[0] - ax, ey = c.b[1] - ay, ez = c.b[2] - az
  const medio = ax + ex * 0.5
  const px = medio + (x - medio) / k - ax, py = y - ay, pz = z - az
  const t = Math.min(1, Math.max(0, (px * ex + py * ey + pz * ez) / (ex * ex + ey * ey + ez * ez)))
  return (Math.hypot(px - ex * t, py - ey * t, pz - ez * t) - c.ra - (c.rb - c.ra) * t) * Math.min(1, k)
}
/** Unión blanda: las partes se funden como piel. */
function campo(l: readonly Carne[], x: number, y: number, z: number, blando: number): number {
  let d = 1
  for (const c of l) {
    const q = hasta(c, x, y, z)
    // Lo fino se funde menos, si no los dedos se hacen una bola
    const k = Math.min(blando, Math.max(c.ra, c.rb) * 0.75)
    const h = Math.max(0, k - Math.abs(d - q)) / k
    d = Math.min(d, q) - h * h * k * 0.25
  }
  return d
}

/** Superficie de los volúmenes por redes de superficie: una sola piel cerrada, sin costuras. */
export function piel(l: readonly Carne[], paso: number, blando: number): THREE.BufferGeometry {
  const [min, max] = [[9, 9, 9], [-9, -9, -9]]
  for (const c of l) for (const [p, r] of [[c.a, c.ra], [c.b, c.rb]] as const) for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], p[i] - r - paso * 3); max[i] = Math.max(max[i], p[i] + r + paso * 3) }
  const n = min.map((m, i) => Math.ceil((max[i] - m) / paso) + 1)
  const at = (i: number, j: number, k: number) => i + n[0] * (j + n[1] * k)
  const v = new Float32Array(n[0] * n[1] * n[2]).fill(1)
  // De a cubos de 4: donde el centro está lejos de la piel no hace falta mirar más
  const B = 4
  for (let k = 0; k < n[2]; k += B) for (let j = 0; j < n[1]; j += B) for (let i = 0; i < n[0]; i += B) {
    const m = campo(l, min[0] + (i + B / 2) * paso, min[1] + (j + B / 2) * paso, min[2] + (k + B / 2) * paso, blando)
    const lejos = Math.abs(m) > paso * B * 1.3 + blando * 0.3
    for (let c = k; c < Math.min(n[2], k + B); c++) for (let b = j; b < Math.min(n[1], j + B); b++) for (let a = i; a < Math.min(n[0], i + B); a++) v[at(a, b, c)] = lejos ? m : campo(l, min[0] + a * paso, min[1] + b * paso, min[2] + c * paso, blando)
  }
  const pos: number[] = [], ix: number[] = []
  const id = new Int32Array(v.length).fill(-1)
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let [s, x, y, z] = [0, 0, 0, 0]
    for (let e = 0; e < 12; e++) {
      const eje = e >> 2, u = e & 1, w = (e >> 1) & 1
      const o = eje === 0 ? [0, u, w] : eje === 1 ? [u, 0, w] : [u, w, 0]
      const p = v[at(i + o[0], j + o[1], k + o[2])], q = v[at(i + o[0] + (eje === 0 ? 1 : 0), j + o[1] + (eje === 1 ? 1 : 0), k + o[2] + (eje === 2 ? 1 : 0))]
      if (p < 0 === q < 0) continue
      const t = p / (p - q)
      s++; x += o[0] + (eje === 0 ? t : 0); y += o[1] + (eje === 1 ? t : 0); z += o[2] + (eje === 2 ? t : 0)
    }
    if (!s) continue
    id[at(i, j, k)] = pos.length / 3
    pos.push(min[0] + (i + x / s) * paso, min[1] + (j + y / s) * paso, min[2] + (k + z / s) * paso)
  }
  const paso1 = [1, n[0], n[0] * n[1]]
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const p = at(i, j, k)
    for (let e = 0; e < 3; e++) {
      const dentro = v[p] < 0
      if (dentro === v[p + paso1[e]] < 0) continue
      const [u, w] = [paso1[(e + 1) % 3], paso1[(e + 2) % 3]]
      const [a, b, c, d] = [id[p], id[p - u], id[p - u - w], id[p - w]]
      if (dentro) ix.push(a, b, c, a, c, d)
      else ix.push(a, c, b, a, d, c)
    }
  }
  const g = new THREE.BufferGeometry()
  const q = new Float32Array(pos), nor = new Float32Array(pos.length)
  const E = paso * 0.5
  for (let i = 0; i < q.length; i += 3) {
    const [x, y, z] = [q[i], q[i + 1], q[i + 2]]
    const [dx, dy, dz] = [campo(l, x + E, y, z, blando) - campo(l, x - E, y, z, blando), campo(l, x, y + E, z, blando) - campo(l, x, y - E, z, blando), campo(l, x, y, z + E, blando) - campo(l, x, y, z - E, blando)]
    const m = Math.hypot(dx, dy, dz) || 1
    nor[i] = dx / m; nor[i + 1] = dy / m; nor[i + 2] = dz / m
  }
  g.setAttribute('position', new THREE.BufferAttribute(q, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(ix)
  return g
}
