import { type Rng, seeded } from '../../rules'
import type { City } from '../city'
import { NIVEL } from '../terrain/agua'
import { contorno, manzanaEn } from '../terrain/lugares'
import { fragata, velero } from './barcos'
import { cornisa } from './fachada'
import { deUna, type Kit, type P2, V, pintura } from './kit'
import { ACERO, BALDOSA, GRANITO, HIERRO, MADERA, PIZARRA, vidrio } from './paleta'
import { farol } from './parque'
import { type Hito, alMundo } from './sitios'
import { type Cuarto, cuartos, destello, interior, restos } from './ventanales'

const GIRO = 0.1047
const BLANCO = pintura('#f1f2f0', 0.42, 0.1)
const CABLE = pintura('#dfe3e4', 0.3, 0.8)
const LED = pintura('#ffffff', 0.4, 0, '#e4ecff', 6)
const PIE = -9
const TABLERO = 1.75
const [LARGO_O, LARGO_E] = [-85, 85]

/** Mástil en aguja: triangular, más grueso cerca del pie. */
function mastil(k: Kit, seg: number) {
  const eje = (t: number) => V(PIE + t * 37 + Math.sin(t * Math.PI) * -1.2, TABLERO + 0.3 + t * 39, -1.2)
  const ancho = (t: number) => 0.18 + 2.35 * (1 - t) ** 0.8 * (0.62 + 0.38 * Math.min(1, t * 7))
  const cara = (t: number) => { const c = eje(t); const w = ancho(t); return [V(c.x - w * 0.95, c.y + w * 0.5, c.z), V(c.x + w * 0.6, c.y - w * 0.2, c.z - w), V(c.x + w * 0.6, c.y - w * 0.2, c.z + w)] }
  for (let i = 0; i < seg; i++) {
    const [a, b] = [cara(i / seg), cara((i + 1) / seg)]
    for (const [p, q] of [[2, 1], [1, 0], [0, 2]]) k.quad('liso', [a[p].x, a[p].y, a[p].z], [a[q].x, a[q].y, a[q].z], [b[q].x, b[q].y, b[q].z], [b[p].x, b[p].y, b[p].z], BLANCO)
  }
  return cara
}
function* puente(k: Kit, fino: boolean): Generator<void> {
  const cara = mastil(k, fino ? 26 : 6)
  const giratorio = [-60, 42.5]
  const media = (x: number) => (x < giratorio[0] || x > giratorio[1] ? 3.1 : 3.1 + 0.9 * Math.exp(-(((x - PIE) / 16) ** 2)))
  const n = fino ? 68 : 17
  for (let i = 0; i < n; i++) {
    const [a, b] = [LARGO_O + ((LARGO_E - LARGO_O) * i) / n, LARGO_O + ((LARGO_E - LARGO_O) * (i + 1)) / n]
    const [ma, mb] = [media(a), media(b)]
    k.quad('liso', [a, TABLERO, ma], [b, TABLERO, mb], [b, TABLERO, -mb], [a, TABLERO, -ma], MADERA)
    for (const s of [-1, 1]) {
      const c: [number, number, number][] = [[a, TABLERO - 0.35, s * (ma + 0.25)], [b, TABLERO - 0.35, s * (mb + 0.25)], [b, TABLERO + 0.12, s * (mb + 0.1)], [a, TABLERO + 0.12, s * (ma + 0.1)]]
      const d: [number, number, number][] = [[a, TABLERO - 1.5, 0], [b, TABLERO - 1.5, 0], [b, TABLERO - 0.35, s * (mb + 0.25)], [a, TABLERO - 0.35, s * (ma + 0.25)]]
      for (const q of [c, d]) k.quad('liso', ...((s > 0 ? q : [q[1], q[0], q[3], q[2]]) as [[number, number, number], [number, number, number], [number, number, number], [number, number, number]]), BLANCO)
      if (!fino) continue
      k.barra('liso', V(a, TABLERO + 1.12, s * ma), V(b, TABLERO + 1.12, s * mb), 0.055, ACERO).barra('liso', V(a, TABLERO + 0.62, s * ma), V(b, TABLERO + 0.62, s * mb), 0.02, ACERO).barra('liso', V(a, TABLERO + 0.36, s * ma), V(b, TABLERO + 0.36, s * mb), 0.02, ACERO)
      k.barra('liso', V(a, TABLERO, s * (ma + 0.05)), V(a, TABLERO + 1.12, s * ma), 0.06, BLANCO)
      if (i % 2) k.caja('liso', a, TABLERO + 0.09, s * (ma - 0.06), 0.5, 0.07, 0.06, LED)
    }
    if (i % 8 === 7) yield
  }
  for (let i = 0; i < 19; i++) {
    const p = cara(0.3 + i * 0.036)[0]
    k.barra('liso', p, V(PIE - 9 - i * 2.2, TABLERO + 0.1, -1.2), fino ? 0.085 : 0.12, CABLE)
  }
  k.torno(fino ? 'concrete' : 'liso', [[5.4, NIVEL - 2], [5.4, -0.6], [4.9, -0.3], [3.4, TABLERO - 1]], PIE, 0, 0, BLANCO, fino ? 40 : 12)
  for (const x of [-60, 42.5]) k.caja(fino ? 'concrete' : 'liso', x, -1.1, 0, 1.6, 3.8, 5.4, BLANCO)
}

export function puenteDeLaMujer(city: City): Hito {
  const m = manzanaEn(city, -58.365, -34.6086)
  const o = { x: m.cx + 5, z: m.cz - 66, giro: GIRO }
  return {
    id: 'puente-mujer', ...o, radio: 95, hundido: true, manzanas: [m],
    luces: [[-70, 0], [-40, 0], [-9, 0], [25, 0], [60, 0]].map(([x, z]) => ({ ...alMundo(o, x, z), radius: 16, color: '#dfe8ff', power: 0.9 })),
    lejos(k) {
      deUna(puente(k, false))
      k.bano(new Map(), '#e6edff', () => 0.9)
      k.en(-62, NIVEL, -120, 0, () => fragata(k, false))
    },
    *cerca(k) {
      yield* puente(k, true)
      yield
      yield* k.banoPartes(new Map(), '#e6edff', (_x, y) => (y > 2.4 ? 1.35 - y * 0.012 : 0.35))
      yield
      k.en(-62, NIVEL, -120, 0, () => fragata(k, true))
      yield
      const rng = seeded(2001)
      for (let i = 0; i < 9; i++) velero(k, 67, 40 + i * 9.5, -Math.PI / 2, 9 + rng() * 5, NIVEL)
      for (let i = 0; i < 5; i++) k.caja('liso', 72, NIVEL + 0.35, 44 + i * 19, 13, 0.3, 1.8, MADERA)
      yield
    },
  }
}

// ---------- Docks de ladrillo ----------
const LADRILLO = pintura('#d8a590', 1)
const BANDA = pintura('#cbb9a4', 0.9)
const GRUA = pintura('#c98f26', 0.6, 0.3)
const [LARGO_DOCK, FONDO_DOCK, PISO] = [104, 23, 4.3]

const PASO_VANO = 5.2
/** Giro, ancho y centro de cada cara de un depósito. */
const CARAS_DOCK = [[Math.PI / 2, LARGO_DOCK, FONDO_DOCK / 2, 0], [-Math.PI / 2, LARGO_DOCK, -FONDO_DOCK / 2, 0], [0, FONDO_DOCK, 0, LARGO_DOCK / 2], [Math.PI, FONDO_DOCK, 0, -LARGO_DOCK / 2]]
/** Luces de una cara; la usan la versión de cerca y la de lejos para que coincidan. */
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
/** Guinche de pórtico sobre rieles, como los que quedaron en los diques. */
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
