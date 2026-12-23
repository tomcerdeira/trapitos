import { type Rng, seeded } from '../../rules'
import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { cornisa } from './fachada'
import { type Kit, type P2, V, pintura } from './kit'
import { BALDOSA, GRANITO, HIERRO, PIZARRA, vidrio } from './paleta'
import { farol } from './parque'
import { GIRO } from './puenteMujer'
import { type Hito, alMundo } from './sitios'
import { type Cuarto, cuartos, destello, interior, restos } from './ventanales'

export { puenteDeLaMujer } from './puenteMujer'

const LADRILLO = pintura('#d8a590', 1)
const BANDA = pintura('#cbb9a4', 0.9)
const GRUA = pintura('#c98f26', 0.6, 0.3)
const [LARGO_DOCK, FONDO_DOCK, PISO] = [104, 23, 4.3]

const PASO_VANO = 5.2
/** Rotation, width and center of each face of a warehouse. */
const CARAS_DOCK = [[Math.PI / 2, LARGO_DOCK, FONDO_DOCK / 2, 0], [-Math.PI / 2, LARGO_DOCK, -FONDO_DOCK / 2, 0], [0, FONDO_DOCK, 0, LARGO_DOCK / 2], [Math.PI, FONDO_DOCK, 0, -LARGO_DOCK / 2]]
/** Lights of one face; used by the near and far versions so they match. */
const lucesDe = (semilla: number, cara: number, ancho: number): Cuarto[][] => {
  const rng = seeded(semilla * 4 + cara + 900)
  return [0, 1, 2, 3].map((p) => cuartos(rng, Math.round(ancho / PASO_VANO), p))
}
function* deposito(k: Kit, z: number, semilla: number): Generator<void> {
  const rng = seeded(semilla)
  const [h, f] = [PISO * 4 + 1.6, FONDO_DOCK / 2]
  k.tramo('brick', -f, f, 0.1, h, z - LARGO_DOCK / 2, z + LARGO_DOCK / 2, LADRILLO, 'XxZz').tramo('concrete', -f, f, h - 0.4, h - 0.38, z - LARGO_DOCK / 2, z + LARGO_DOCK / 2, PIZARRA, 'Y')
  for (const [cara, [g, w, dx, dz]] of CARAS_DOCK.entries()) {
    const luces = lucesDe(semilla, cara, w)
    k.en(dx, 0, z + dz, g, () => {
      cornisa(k, -w / 2 + 0.4, w / 2 - 0.4, h - 0.7, 0, 0.45, 0.7, BANDA)
      const n = luces[0].length
      for (let p = 0; p < 4; p++) {
        k.tramo('liso', -w / 2, w / 2, p * PISO + PISO - 0.1, p * PISO + PISO + 0.14, 0, 0.1, BANDA, 'ZYy')
        for (let i = 0; i < n; i++) ventanal(k, -w / 2 + (w * (i + 0.5)) / n, p * PISO + 0.55, p, luces[p][i], rng)
      }
      for (let i = 0; i <= n; i++) k.tramo('brick', -w / 2 + (w * i) / n - 0.35, -w / 2 + (w * i) / n + 0.35, 0.1, h - 0.7, 0, 0.2, LADRILLO, 'XxZ')
    })
    yield
  }
  for (let i = 0; i < 6; i++) k.tramo('chapa', -3, 3, h - 0.4, h + 1.6, z - LARGO_DOCK / 2 + 10 + (i * LARGO_DOCK) / 6, z - LARGO_DOCK / 2 + 15 + (i * LARGO_DOCK) / 6, PIZARRA)
}
function ventanal(k: Kit, x: number, y: number, piso: number, a: Cuarto, rng: Rng) {
  const [w, h] = [2.9, piso ? 2.7 : 3]
  interior(k, { x, y, w, h }, a, rng)
  for (const s of [-1, 0, 1]) k.caja('liso', x + s * (w / 2 - 0.04), y + h / 2, 0.07, 0.09, h, 0.08, HIERRO, 'XxZ')
  k.caja('liso', x, y + h * 0.66, 0.06, w, 0.08, 0.07, HIERRO, 'ZYy').caja('liso', x, y + h + 0.16, 0.09, w + 0.5, 0.32, 0.18, BANDA, 'XxZYy').caja('liso', x, y - 0.06, 0.1, w + 0.3, 0.12, 0.22, BANDA, 'ZY')
  if (piso) k.caja('liso', x, y + 0.95, 0.3, w, 0.05, 0.05, HIERRO).caja('liso', x, y + 0.45, 0.3, w, 0.9, 0.02, pintura('#2a3338', 0.1, 0.3), 'Zz')
}
const APAGADA = pintura('#1b2022', 0.3, 0.2)
function lejanas(k: Kit, x: number, z: number, semilla: number) {
  for (const [cara, [g, ancho, dx, dz]] of CARAS_DOCK.entries()) k.en(x + dx, 0, z + dz, g, () => lucesDe(semilla, cara, ancho).forEach((fila, p) => fila.forEach((a, i) => {
    const c = -ancho / 2 + (ancho * (i + 0.5)) / fila.length
    k.tramo('liso', c - 1.45, c + 1.45, p * PISO + 0.55, p * PISO + 3.25, 0, 0.12, a ? destello(a) : APAGADA, 'Z')
  })))
}
/** Gantry crane on rails, like the ones left at the docks. */
function guinche(k: Kit, x: number, z: number, giro: number) {
  k.en(x, 0.15, z, giro, () => {
    for (const i of [-1, 1]) for (const j of [-1, 1]) k.barra('liso', V(i * 2.6, 0, j * 2.6), V(i * 1.5, 7, j * 1.5), 0.36, GRUA).caja('liso', i * 2.6, 0.3, j * 2.6, 0.5, 0.6, 1.3, HIERRO)
    for (const j of [-1, 1]) k.barra('liso', V(-2.3, 2.2, j * 2.3), V(2.3, 2.2, j * 2.3), 0.22, GRUA).barra('liso', V(-2.4, 1.2, j * 2.45), V(1.6, 6.6, j * 1.6), 0.14, GRUA)
    k.tubo('liso', V(0, 7, 0), V(0, 7.9, 0), 1.9, HIERRO, 20, 1.9, true).caja('liso', -0.8, 9.6, 0, 4.6, 3.2, 2.9, GRUA).caja('liso', 1.2, 9.5, 1.2, 1.4, 1.7, 0.8, vidrio(seeded(3), 1)).caja('liso', -0.8, 11.3, 0, 5, 0.2, 3.3, PIZARRA)
    const [a, b] = [V(1.4, 9.4, 0), V(15.5, 21, 0)]
    for (const s of [-1, 1]) for (const u of [0, 1]) k.barra('liso', V(a.x, a.y + u * 0.2, s * 0.8), V(b.x, b.y + 0.35 + u * 0.35, s * 0.18), 0.14, GRUA)
    for (let i = 0; i < 16; i++) { const [t, r] = [i / 16, (i + 1) / 16]; const p = (q: number, s: number) => V(a.x + (b.x - a.x) * q, a.y + (b.y - a.y + 0.35) * q, s * (0.8 - 0.62 * q)); k.barra('liso', p(t, i % 2 ? 1 : -1), p(r, i % 2 ? -1 : 1), 0.08, GRUA) }
    k.barra('liso', V(-2, 11.3, 0), V(-1, 15.5, 0), 0.24, GRUA).barra('liso', V(-1, 15.5, 0), b, 0.06, HIERRO).barra('liso', V(b.x, b.y, 0), V(b.x, 5, 0), 0.05, HIERRO).torno('liso', [[0.01, 0], [0.25, 0.25], [0.2, 0.7], [0.05, 0.9]], b.x, 4.2, 0, HIERRO, 10, true)
  })
}

export const docks = [[-58.367, -34.6009], [-58.3662, -34.6087], [-58.3654, -34.6151], [-58.3648, -34.6208]].map(([lon, lat], i) => (city: City): Hito => {
  const m = manzanaEn(city, lon, lat)
  const o = { x: m.cx, z: m.cz, giro: GIRO }
  const [c, s] = [Math.cos(GIRO), Math.sin(GIRO)]
  const borde = contorno(m).map(([x, z]): P2 => { const [dx, dz] = [x - o.x, z - o.z]; return [c * dx - s * dz, s * dx + c * dz] })
  const cruces = (z: number): number[] => { const xs: number[] = []; borde.forEach((a, j) => { const b = borde[(j + 1) % borde.length]; if (a[1] > z !== b[1] > z) xs.push(a[0] + ((z - a[1]) / (b[1] - a[1])) * (b[0] - a[0])) }); return xs.sort((p, q) => p - q) }
  const lugares: { z: number; x: number; e: number }[] = []
  const [z0, z1] = [Math.min(...borde.map((p) => p[1])), Math.max(...borde.map((p) => p[1]))]
  for (let z = z0 + LARGO_DOCK / 2 + 6; z < z1 - LARGO_DOCK / 2; z += LARGO_DOCK + 17) {
    const cortes = [-LARGO_DOCK / 2, 0, LARGO_DOCK / 2].map((d) => cruces(z + d))
    if (cortes.some((q) => q.length < 2)) continue
    const [o0, e0] = [Math.max(...cortes.map((q) => q[q.length - 2])), Math.min(...cortes.map((q) => q[q.length - 1]))]
    if (e0 - o0 > FONDO_DOCK + 2) lugares.push({ z, x: o0 + FONDO_DOCK / 2 + 1, e: e0 })
  }
  return {
    id: `docks-${i}`, ...o, radio: 330, cercania: 0.3, hundido: true, manzanas: [m],
    luces: lugares.flatMap(({ x, z, e }, j) => [...restos(lucesDe(j + i * 10, 0, LARGO_DOCK)[0], LARGO_DOCK).map((d) => -d), 0, -35, 35].slice(0, 3).map((d) => ({ ...alMundo(o, Math.min(e - 3, x + 15), z + d), radius: 15, color: '#ffc98c', power: 0.8 }))),
    lejos(k) {
      k.piso('liso', borde, 0.18, GRANITO)
      const muro = pintura('#7a4233', 0.95)
      for (const [j, { x, z }] of lugares.entries()) {
        k.tramo('liso', x - FONDO_DOCK / 2, x + FONDO_DOCK / 2, 0.1, PISO * 4 + 1.6, z - LARGO_DOCK / 2, z + LARGO_DOCK / 2, muro, 'XxZz').tramo('liso', x - FONDO_DOCK / 2, x + FONDO_DOCK / 2, PISO * 4 + 1.2, PISO * 4 + 1.3, z - LARGO_DOCK / 2, z + LARGO_DOCK / 2, PIZARRA, 'Y')
        lejanas(k, x, z, j + i * 10)
      }
    },
    *cerca(k) {
      k.piso('tiles', borde, 0.18, BALDOSA)
      for (const [j, { x, z, e }] of lugares.entries()) {
        const partes = deposito(k, z, j + i * 10)
        yield* k.enPartes(x, 0, 0, 0, partes)
        const paseo = x + FONDO_DOCK / 2
        if (e - paseo > 9) {
          if (j % 2 === 0) guinche(k, Math.min(e - 4, paseo + 9), z + LARGO_DOCK / 2 + 6, 0.25)
          for (let d = -48; d <= 48; d += 16) farol(k, e - 1.5, z + d)
          for (let d = -40; d <= 40; d += 16) k.arbol(paseo + (e - paseo) * 0.55, z + d, 7, 'tipa')
        }
        yield
      }
    },
  }
})
