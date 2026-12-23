import type * as THREE from 'three'
import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { FONDO, LARGO, comedores, deposito, depositoLejos } from './depositos'
import { type Kit, type P2, type Pintura, V, pintura } from './kit'
import { BALDOSA, GRANITO, HIERRO, VIDRIO } from './paleta'
import { GIRO } from './puenteMujer'
import { type Hito, alMundo } from './sitios'

export { puenteDeLaMujer } from './puenteMujer'

const GRUA = pintura('#cf9a26', 0.55, 0.15)
const OSCURA = pintura('#a87616', 0.6, 0.15)
const POSTE = pintura('#59615f', 0.45, 0.5)
const LAMPARA = pintura('#f4f2e6', 0.4, 0, '#ffe2b4', 8)

/** Square lattice beam: four chords and zigzag bracing on each side. */
function celosia(k: Kit, a: THREE.Vector3, b: THREE.Vector3, w0: number, w1: number, n: number, p: Pintura = GRUA, h0 = w0, h1 = w1) {
  const dir = b.clone().sub(a).normalize()
  const u = (Math.abs(dir.y) > 0.95 ? V(1, 0, 0) : V(0, 0, 1)).cross(dir).normalize()
  const v = dir.clone().cross(u)
  const at = (t: number, s: number, e: number) => a.clone().lerp(b, t).addScaledVector(u, (s * (h0 + (h1 - h0) * t)) / 2).addScaledVector(v, (e * (w0 + (w1 - w0) * t)) / 2)
  const G = Math.max(0.07, Math.min(w0, 1) * 0.13)
  const puntas = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
  puntas.forEach(([s, e], j) => {
    k.barra('liso', at(0, s, e), at(1, s, e), G, p)
    const [s1, e1] = puntas[(j + 1) % 4]
    for (let i = 0; i < n; i++) k.barra('liso', i % 2 ? at(i / n, s, e) : at(i / n, s1, e1), i % 2 ? at((i + 1) / n, s1, e1) : at((i + 1) / n, s, e), G * 0.6, p)
  })
}
/** Quay crane with a double-link jib on a tall portal, like the ones kept beside the docks. */
function guinche(k: Kit, x: number, z: number, giro: number, fino: boolean) {
  const M = 2.3
  k.en(x, 0.15, z, giro, () => {
    const viga = (a: THREE.Vector3, b: THREE.Vector3, w: number, w1: number, n: number, h = w) => (fino ? celosia(k, a, b, w, w1, n, GRUA, h, Math.min(h, w1)) : k.barra('liso', a, b, w * 0.55, GRUA, h * 0.55))
    for (const i of [-1, 1]) for (const j of [-1, 1]) {
      viga(V(i * M, 0.75, j * M), V(i * M, 10.6, j * M), 0.5, 0.5, 14)
      k.caja('liso', i * M, 0.42, j * M, 0.7, 0.66, 1.7, HIERRO)
    }
    for (const y of [3.1, 6.7, 10.3]) for (const s of [-1, 1]) k.barra('liso', V(-M, y, s * M), V(M, y, s * M), 0.24, GRUA, 0.42).barra('liso', V(s * M, y, -M), V(s * M, y, M), 0.24, GRUA, 0.42)
    for (const [y0, y1] of [[3.3, 6.5], [6.9, 10.1]]) for (const s of [-1, 1]) for (const d of [-1, 1]) for (const q of fino ? [-0.22, 0.22] : [0]) {
      const [a, b] = y0 < 5 ? [M, 0.25] : [0.25, M]
      k.barra('liso', V(d * a + q, y0, s * M), V(d * b + q, y1, s * M), 0.12, GRUA).barra('liso', V(s * M, y0, d * a + q), V(s * M, y1, d * b + q), 0.12, GRUA)
    }
    k.tubo('liso', V(0, 10.6, 0), V(0, 11.25, 0), 2.25, HIERRO, fino ? 24 : 8, 2.25, true)
    k.caja('liso', -0.7, 12.75, 0, 6, 3, 4, OSCURA).caja('liso', -0.7, 14.32, 0, 6.3, 0.16, 4.3, GRUA).caja('liso', -0.7, 11.22, 0, 6.3, 0.2, 4.3, GRUA)
    k.caja('liso', 2.75, 12.6, 1.05, 1.5, 2.3, 1.7, GRUA).caja('liso', 3.4, 13, 1.05, 0.24, 1, 1.5, VIDRIO).caja('liso', 2.9, 13, 1.05, 1, 1, 1.74, VIDRIO, 'Zz')
    const [pie, codo, punta] = [V(1.9, 14.3, 0), V(8.3, 21, 0), V(12, 17.9, 0)]
    viga(pie, codo, 1.9, 0.9, 12, 1.1)
    viga(V(-1.2, 19.2, 0), V(6.9, 21.9, 0), 1, 0.6, 12)
    viga(V(6.9, 21.9, 0), codo, 0.7, 0.8, 2)
    viga(V(7.4, 21.6, 0), punta, 0.8, 0.25, 8)
    k.barra('liso', V(6.9, 21.95, 0), V(9.2, 21.5, 0), 0.1, GRUA).barra('liso', V(9.2, 21.5, 0), punta, 0.1, GRUA)
    for (const s of [-1, 1]) {
      viga(V(1, 14.3, s * 1.3), V(-1.1, 19.4, s * 0.6), 0.5, 0.35, 8)
      viga(V(-3, 14.3, s * 1.3), V(-1.4, 19.4, s * 0.6), 0.5, 0.35, 8)
      const arco = (t: number) => V(-0.4 - Math.cos(t) * 2.9, 19.9 + Math.sin(t) * 2.9, s * 0.95)
      for (let i = 0; i < (fino ? 9 : 3); i++) { const n = fino ? 9 : 3; k.barra('liso', arco(-0.75 + (1.5 * i) / n), arco(-0.75 + (1.5 * (i + 1)) / n), 0.42, GRUA, 0.75) }
    }
    k.barra('liso', punta, V(12, 15.4, 0), 0.05, HIERRO).torno('liso', [[0.02, 0], [0.24, 0.2], [0.26, 0.55], [0.05, 0.75]], 12, 14.7, 0, HIERRO, 8, true)
    if (!fino) return
    for (let i = 0; i < 12; i++) for (const s of [-1, 1]) k.caja('liso', -3.5 + i * 0.5, 12.75, s * 2.03, 0.07, 2.9, 0.06, GRUA, 'XxZz')
    for (const s of [-1, 1]) k.caja('liso', -2, 13.2, s * 2.04, 1.1, 0.8, 0.08, VIDRIO, 'Zz')
    for (let i = 0; i < 16; i++) k.barra('liso', V(-M + 0.45, 1 + i * 0.6, M + 0.3), V(-M + 0.95, 1 + i * 0.6, M + 0.3), 0.035, GRUA)
    for (const s of [0.42, 0.98]) k.barra('liso', V(-M + s, 0.6, M + 0.3), V(-M + s, 11, M + 0.3), 0.05, GRUA)
    for (const [a, b] of [[V(-3.8, 15.3, 2.1), V(2.4, 15.3, 2.1)], [V(-3.8, 15.3, -2.1), V(2.4, 15.3, -2.1)], [V(-3.8, 15.3, -2.1), V(-3.8, 15.3, 2.1)]]) {
      k.barra('liso', a, b, 0.05, GRUA)
      for (let i = 0; i <= 5; i++) { const q = a.clone().lerp(b, i / 5); k.barra('liso', q, V(q.x, 14.4, q.z), 0.04, GRUA) }
    }
    for (const j of [-1, 1]) k.caja('liso', j * M, 0.05, 0, 0.09, 0.12, 14, HIERRO)
  })
}
/** Goose-neck lamp of the promenade. */
function pescante(k: Kit, x: number, z: number) {
  k.torno('liso', [[0.16, 0], [0.15, 0.7], [0.08, 0.8], [0.065, 4.3]], x, 0.15, z, POSTE, 8)
  const p = (t: number) => V(x - 0.8 + Math.cos(t) * 0.8, 4.45 + Math.sin(t) * 0.8, z)
  for (let i = 0; i < 7; i++) k.tubo('liso', p((i * Math.PI) / 7), p(((i + 1) * Math.PI) / 7), 0.045, POSTE, 6)
  k.torno('liso', [[0.34, 0], [0.3, 0.06], [0.1, 0.24], [0.05, 0.42]], x - 1.6, 4.05, z, POSTE, 10, true).torno('liso', [[0.01, 0], [0.13, 0.07], [0.17, 0.2]], x - 1.6, 3.9, z, LAMPARA, 8, true)
}

export const docks = [[-58.367, -34.6009], [-58.3662, -34.6087], [-58.3654, -34.6151], [-58.3648, -34.6208]].map(([lon, lat], i) => (city: City): Hito => {
  const m = manzanaEn(city, lon, lat)
  const o = { x: m.cx, z: m.cz, giro: GIRO }
  const [c, s] = [Math.cos(GIRO), Math.sin(GIRO)]
  const borde = contorno(m).map(([x, z]): P2 => { const [dx, dz] = [x - o.x, z - o.z]; return [c * dx - s * dz, s * dx + c * dz] })
  const cruces = (z: number): number[] => { const xs: number[] = []; borde.forEach((a, j) => { const b = borde[(j + 1) % borde.length]; if (a[1] > z !== b[1] > z) xs.push(a[0] + ((z - a[1]) / (b[1] - a[1])) * (b[0] - a[0])) }); return xs.sort((p, q) => p - q) }
  const lugares: { z: number; x: number; e: number }[] = []
  const [z0, z1] = [Math.min(...borde.map((p) => p[1])), Math.max(...borde.map((p) => p[1]))]
  for (let z = z0 + LARGO / 2 + 6; z < z1 - LARGO / 2; z += LARGO + 17) {
    const cortes = [-LARGO / 2, 0, LARGO / 2].map((d) => cruces(z + d))
    if (cortes.some((q) => q.length < 2)) continue
    const [o0, e0] = [Math.max(...cortes.map((q) => q[q.length - 2])), Math.min(...cortes.map((q) => q[q.length - 1]))]
    if (e0 - o0 > FONDO + 2) lugares.push({ z, x: o0 + FONDO / 2 + 1, e: e0 })
  }
  const gruas = lugares.flatMap(({ x, z, e }, j) => (j % 2 === 0 && e - x - FONDO / 2 > 9 ? [[Math.min(e - 4, x + FONDO / 2 + 9), z + LARGO / 2 + 6]] : []))
  return {
    id: `docks-${i}`, ...o, radio: 330, cercania: 0.3, hundido: true, manzanas: [m],
    luces: lugares.flatMap(({ x, z, e }, j) => [...comedores(j + i * 10).map((d) => -d), 0, -35, 35].slice(0, 3).map((d) => ({ ...alMundo(o, Math.min(e - 3, x + 15), z + d), radius: 15, color: '#ffc98c', power: 0.8 }))),
    lejos(k) {
      k.piso('liso', borde, 0.18, GRANITO)
      for (const [j, { x, z, e }] of lugares.entries()) k.en(x, 0, 0, 0, () => depositoLejos(k, z, j + i * 10, e - x - FONDO / 2))
      for (const [x, z] of gruas) guinche(k, x, z, 0.25, false)
    },
    *cerca(k) {
      k.piso('tiles', borde, 0.18, BALDOSA)
      for (const [j, { x, z, e }] of lugares.entries()) {
        const paseo = x + FONDO / 2
        yield* k.enPartes(x, 0, 0, 0, deposito(k, z, j + i * 10, e - paseo))
        if (e - paseo > 9) {
          for (let d = -48; d <= 48; d += 16) pescante(k, e - 1.5, z + d)
          for (let d = -40; d <= 40; d += 16) k.arbol(paseo + (e - paseo) * 0.72, z + d, 7, 'tipa')
        }
        yield
      }
      const antes = k.marca()
      for (const [x, z] of gruas) { guinche(k, x, z, 0.25, true); yield }
      k.bano(antes, '#ffe9b0', (_x, y) => 0.5 - y * 0.012)
    },
  }
})
