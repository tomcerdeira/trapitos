import { Shape, Vector2 } from 'three'
import { seeded } from '../../rules'
import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { arqueria, balaustrada, columna, cornisa, cupula, fronton, paneles, ventana } from './fachada'
import { deUna, type Kit, type P2, type Pintura, V, pintura } from './kit'
import { BALDOSA, BRONCE, COBRE, GRANITO, HIERRO, MADERA, MARCO, PASTO, PIZARRA, vidrio } from './paleta'
import { farol } from './parque'
import { type Hito, alMundo } from './sitios'

/** Marco local de una manzana casi rectangular: x a lo largo del frente, +z hacia la calle del frente. */
export function manzanaRecta(city: City, lon: number, lat: number, haciaX: number, haciaZ: number) {
  const m = manzanaEn(city, lon, lat)
  const p = contorno(m)
  const mejor = p.map((a, i) => { const b = p[(i + 1) % p.length]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { l, nx: (b[1] - a[1]) / l, nz: -(b[0] - a[0]) / l } }).filter((q) => q.l > 25).sort((a, b) => b.nx * haciaX + b.nz * haciaZ - (a.nx * haciaX + a.nz * haciaZ))[0]
  const o = { x: m.cx, z: m.cz, giro: Math.atan2(mejor.nx, mejor.nz) }
  const [c, s] = [Math.cos(o.giro), Math.sin(o.giro)]
  const borde = p.map(([x, z]): P2 => { const [dx, dz] = [x - o.x, z - o.z]; return [c * dx - s * dz, s * dx + c * dz] })
  const min = (i: 0 | 1, signo: number) => borde.filter((q) => q[i] * signo > 0).map((q) => Math.abs(q[i])).sort((a, b) => a - b)[0]
  return { m, o, borde, ancho: Math.min(min(0, 1), min(0, -1)) * 2, fondo: Math.min(min(1, 1), min(1, -1)) * 2 }
}
const alPie = (f: number) => (_x: number, y: number, _z: number, ny: number) => (y > 0.4 && ny < 0.8 ? f * (0.55 + 0.6 * Math.exp(-y / 16)) : 0)
const bano = (k: Kit, luz: string, f: number) => k.bano(new Map(), luz, alPie(f))
const banoPartes = (k: Kit, luz: string, f = 0.95) => k.banoPartes(new Map(), luz, alPie(f))

// ---------- Teatro Colón ----------
const CREMA = pintura('#d9c6a0', 1)
const CREMA_L = pintura('#e8dbbd', 0.85)
export function teatroColon(city: City): Hito {
  const { m, o, borde, ancho: w, fondo: d } = manzanaRecta(city, -58.3831, -34.6011, 0.3, -1)
  const [hw, hd] = [d / 2 - 1.2, w / 2 - 1.2] // el frente corto mira a Libertad
  const h = 22
  const cuerpo = (k: Kit, clave: 'plaster' | 'liso') => {
    k.tramo(clave, -hw, hw, 0.1, h, -hd, hd, CREMA, 'XxZz').tramo('liso', -hw, hw, h, h + 0.05, -hd, hd, PIZARRA, 'Y')
    k.tramo(clave, -hw + 9, hw - 9, h, h + 6, -hd + 24, hd - 16, CREMA)
    const [x, z0, z1, y] = [hw - 8, -hd + 23, hd - 15, h + 6]
    k.quad('liso', [x, y, z1], [x, y, z0], [0, y + 6, z0], [0, y + 6, z1], PIZARRA).quad('liso', [-x, y, z0], [-x, y, z1], [0, y + 6, z1], [0, y + 6, z0], PIZARRA)
    k.quad('liso', [-x, y, z1], [x, y, z1], [0, y + 6, z1], [0, y + 6, z1], CREMA_L).quad('liso', [x, y, z0], [-x, y, z0], [0, y + 6, z0], [0, y + 6, z0], CREMA_L)
    k.tramo(clave, -hw + 6, hw - 6, h, h + 14, -hd + 4, -hd + 24, CREMA)
  }
  const giro = o.giro + Math.PI / 2
  const lugar = { ...o, giro }
  return {
    id: 'teatro-colon', ...lugar, radio: 65, manzanas: [m],
    luces: [[-20, hd + 3], [0, hd + 3], [20, hd + 3], [hw + 3, 0], [-hw - 3, 0], [hw + 3, -30], [-hw - 3, -30]].map(([x, z]) => ({ ...alMundo(lugar, x, z), radius: 14, color: '#ffcf96', power: 1 })),
    lejos(k) { k.en(0, 0, 0, -Math.PI / 2, () => k.piso('liso', borde, 0.18, GRANITO)); cuerpo(k, 'liso'); for (const y of [2, 9.4, 16.2]) k.tramo('liso', -hw - 0.05, hw + 0.05, y, y + 3.6, -hd - 0.05, hd + 0.05, pintura('#5d5244', 0.6, 0, '#ffbf78', 0.3), 'XxZz'); bano(k, '#ffd9a4', 0.6) },
    *cerca(k) {
      const rng = seeded(1908)
      k.en(0, 0, 0, -Math.PI / 2, () => k.piso('tiles', borde, 0.18, BALDOSA))
      cuerpo(k, 'plaster')
      yield
      for (const [g, ww, z] of [[0, hw * 2, hd], [Math.PI, hw * 2, hd], [Math.PI / 2, hd * 2, hw], [-Math.PI / 2, hd * 2, hw]]) {
        yield* k.enPartes(0, 0, 0, g, (function* () {
          const n = Math.round(ww / 4.7)
          const paso = ww / n
          cornisa(k, -ww / 2, ww / 2, 7, z, 0.6, 0.8, CREMA_L); cornisa(k, -ww / 2, ww / 2, h - 1.4, z, 1.2, 1.6, CREMA_L)
          balaustrada(k, -ww / 2, ww / 2, h + 0.2, z + 0.1, CREMA_L, 1.2)
          yield
          for (let i = 0; i < n; i++) {
            const x = -ww / 2 + paso * (i + 0.5)
            ventana(k, x, 1.1, z, 1.9, 4, { vidrio: vidrio(rng, 0.7), fronton: 'arco' })
            ventana(k, x, 8.7, z, 1.8, 4.2, { vidrio: vidrio(rng, 0.7), fronton: i % 2 ? 'triangulo' : 'arco', reja: HIERRO })
            ventana(k, x, 15.9, z, 1.7, 2.8, { vidrio: vidrio(rng, 0.5), fronton: 'recto' })
            yield
          }
          for (let i = 0; i <= n; i++) { const x = -ww / 2 + paso * i; for (const [y, a] of [[7.9, 6.6], [14.8, 5.6]]) k.caja('plaster', x, y + a / 2, z + 0.12, 0.72, a, 0.3, CREMA_L, 'XxZ').caja('liso', x, y + a - 0.25, z + 0.2, 1, 0.5, 0.5, CREMA_L); k.tramo('plaster', x - 0.55, x + 0.55, 0.2, 7, z, z + 0.22, CREMA, 'XxZ'); if (i % 4 === 3) yield }
          for (let y = 0.8; y < 7; y += 0.62) k.tramo('liso', -ww / 2, ww / 2, y, y + 0.05, z, z + 0.03, GRANITO, 'Z')
        })())
        yield
      }
      for (let i = 0; i < 6; i++) columna(k, -12.5 + i * 5, 7.9, hd + 1.3, 0.5, 12, CREMA_L)
      k.tramo('concrete', -14.5, 14.5, 6.6, 7.9, hd, hd + 2.4, CREMA_L); cornisa(k, -14.5, 14.5, 19.9, hd + 2, 0.7, 1.2, CREMA_L)
      fronton(k, 0, 21.1, hd + 0.6, 29, 4.4, 1.6, CREMA_L)
      for (let i = 0; i < 7; i++) k.tramo('concrete', -13 - i * 0.3, 13 + i * 0.3, 0.18, 1.2 - i * 0.15, hd, hd + 1.3 + i * 0.36, CREMA_L)
      k.recorte('liso', marquesina(), 0.2, 0, 5.4, hd + 1, HIERRO)
      paneles(k, -hw + 10, hw - 10, hd - 16, [h + 1.6], 1.6, 2.6, 4, rng, { fronton: 'recto' })
      yield* banoPartes(k, '#ffd9a4')
      yield
    },
  }
}
const marquesina = () => fronton2(9, 0.9)
function fronton2(w: number, h: number) { return new Shape([new Vector2(-w / 2, 0), new Vector2(w / 2, 0), new Vector2(w / 2 - 0.4, h * 0.5), new Vector2(0, h), new Vector2(-w / 2 + 0.4, h * 0.5)]) }

// ---------- Congreso ----------
const MARMOL = pintura('#dcd8cc', 1)
const MARMOL_L = pintura('#ece8dd', 0.8)
export function congreso(city: City): Hito {
  const { m, o, borde, ancho: w, fondo: d } = manzanaRecta(city, -58.3926, -34.6098, 1, 0)
  const [hw, hd, h] = [w / 2 - 4, d / 2 - 9, 21]
  const masa = (k: Kit, clave: 'concrete' | 'liso') => {
    k.tramo(clave, -hw, hw, 0.1, h, -hd, hd, MARMOL, 'XxZz').tramo('liso', -hw, hw, h, h + 0.05, -hd, hd, PIZARRA, 'Y')
    k.tramo(clave, -17, 17, 0.1, 27, hd - 12, hd + 2.6, MARMOL).tramo(clave, -15, 15, h, 30, hd - 40, hd - 14, MARMOL)
    for (const s of [-1, 1]) k.tramo(clave, s > 0 ? hw - 14 : -hw, s > 0 ? hw : -hw + 14, h, 25, -hd, hd, MARMOL)
  }
  const domo = function* (k: Kit, fino: boolean): Generator<void> {
    const z = hd - 27
    k.torno(fino ? 'concrete' : 'liso', [[14.6, 30], [14.6, 34], [13.4, 34.4], [12.2, 34.8], [12.2, 47], [13.8, 47.4], [14, 48.6], [12.6, 48.8], [12.2, 51]], 0, 0, z, MARMOL_L, fino ? 48 : 16)
    if (fino) for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; columna(k, Math.sin(a) * 13, 34.8, z + Math.cos(a) * 13, 0.52, 12.6, MARMOL_L, 10); k.en(0, 0, z, a + Math.PI / 24, () => ventana(k, 0, 37.4, 12.12, 1.4, 6, { fronton: 'arco' })); if (i % 4 === 3) yield }
    yield
    const y = cupula(k, 0, 51, z, 12, 18.5, COBRE, MARMOL_L, fino ? 16 : 8, fino ? 48 : 16)
    k.torno('liso', [[3.2, 0], [3.2, 0.6], [2.2, 0.7], [2.2, 5.4], [2.9, 5.8], [2, 6.6], [0.5, 9.4], [0.12, 13.2]], 0, y - 0.5, z, MARMOL_L, fino ? 24 : 8)
    if (fino) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; columna(k, Math.sin(a) * 2.6, y + 0.2, z + Math.cos(a) * 2.6, 0.2, 5, MARMOL_L, 8) }
  }
  return {
    id: 'congreso', ...o, radio: 65, manzanas: [m],
    luces: [[-40, hd + 5], [-20, hd + 6], [0, hd + 9], [20, hd + 6], [40, hd + 5]].map(([x, z]) => ({ ...alMundo(o, x, z), radius: 15, color: '#ffdcb0', power: 1.1 })),
    lejos(k) { k.piso('liso', borde, 0.18, GRANITO); masa(k, 'liso'); deUna(domo(k, false)); fronton(k, 0, 27, hd - 4, 30, 5, 6, MARMOL_L); for (const y of [3, 10]) k.tramo('liso', -hw - 0.05, hw + 0.05, y, y + 4.4, -hd - 0.05, hd + 0.05, pintura('#5e5b54', 0.6), 'XxZz'); bano(k, '#ffe3bd', 0.7) },
    *cerca(k) {
      const rng = seeded(1906)
      k.piso('tiles', borde, 0.18, BALDOSA)
      masa(k, 'concrete')
      yield
      for (const [g, ww, z] of [[0, hw * 2, hd], [Math.PI, hw * 2, hd], [Math.PI / 2, hd * 2, hw], [-Math.PI / 2, hd * 2, hw]]) {
        yield* k.enPartes(0, 0, 0, g, (function* () {
          const n = Math.round(ww / 5.2)
          cornisa(k, -ww / 2, ww / 2, 7.4, z, 0.5, 0.8, MARMOL_L); cornisa(k, -ww / 2, ww / 2, h - 1.8, z, 1.4, 1.9, MARMOL_L); balaustrada(k, -ww / 2, ww / 2, h + 0.1, z + 0.4, MARMOL_L, 1.3)
          yield
          for (let i = 0; i < n; i++) {
            const x = -ww / 2 + (ww / n) * (i + 0.5)
            if (g === 0 && Math.abs(x) < 18) continue
            ventana(k, x, 1.8, z, 1.8, 4, { vidrio: vidrio(rng), fronton: 'recto' }); ventana(k, x, 9.4, z, 1.9, 5.2, { vidrio: vidrio(rng), fronton: i % 2 ? 'arco' : 'triangulo', reja: HIERRO }); ventana(k, x, 16.6, z, 1.5, 1.7, { vidrio: vidrio(rng) })
            columna(k, x - ww / n / 2, 8.3, z + 0.35, 0.48, 11, MARMOL_L, 12)
            yield
          }
        })())
        yield
      }
      for (let i = 0; i < 6; i++) columna(k, -11.5 + i * 4.6, 7.6, hd + 4.6, 0.72, 15.6, MARMOL_L, 20)
      yield
      k.tramo('concrete', -15, 15, 0.2, 7.6, hd + 2.6, hd + 6, MARMOL)
      for (let i = 0; i < 20; i++) k.tramo('concrete', -13 - i * 0.12, 13 + i * 0.12, 0.18, 7.4 - i * 0.37, hd + 6 + i * 0.2 - 0.2, hd + 6.2 + i * 0.2 + 0.2, MARMOL_L, 'XxZY')
      cornisa(k, -14.4, 14.4, 23.2, hd + 5.2, 1, 2, MARMOL_L); fronton(k, 0, 25.2, hd + 1, 30.6, 5.2, 4.8, MARMOL_L); fronton(k, 0, 25.9, hd + 5.75, 23, 3.6, 0.15, MARMOL)
      paneles(k, -13.8, 13.8, hd + 2.6, [9], 1.9, 5.6, 4.6, rng, { fronton: 'arco' }, 1)
      yield
      yield* domo(k, true)
      yield
      for (const s of [-1, 1]) cuadriga(k, s * (hw - 7), 25, hd - 5)
      cuadriga(k, 0, 30.6, hd + 1)
      yield* banoPartes(k, '#ffe3bd')
      for (let x = -48; x <= 48; x += 16) farol(k, x, hd + 7.6 - (Math.abs(x) < 20 ? -3 : 0))
      yield
    },
  }
}
/** Carro de bronce con cuatro caballos, visto a treinta metros de altura. */
function cuadriga(k: Kit, x: number, y: number, z: number) {
  k.caja('liso', x, y + 0.4, z, 5.4, 0.8, 4.4, MARMOL_L)
  for (let i = 0; i < 4; i++) { const u = x - 1.8 + i * 1.2; k.tubo('liso', V(u, y + 2.2, z - 0.6), V(u, y + 2.5, z + 1.2), 0.34, BRONCE, 8, 0.3, true).tubo('liso', V(u, y + 2.6, z + 1.1), V(u, y + 3.5, z + 1.8), 0.24, BRONCE, 8, 0.13, true); for (const s of [-0.7, 1]) k.tubo('liso', V(u, y + 2.2, z + s), V(u, y + 0.8, z + s + 0.3), 0.11, BRONCE, 6, 0.07) }
  k.tubo('liso', V(x, y + 1.6, z - 1.6), V(x, y + 4.4, z - 1.5), 0.42, BRONCE, 10, 0.26, true).tubo('liso', V(x, y + 4.4, z - 1.5), V(x, y + 5, z - 1.5), 0.2, BRONCE, 8, 0.16, true).tubo('liso', V(x + 0.2, y + 4.1, z - 1.5), V(x + 0.9, y + 5.4, z - 1.1), 0.1, BRONCE, 6)
}

// ---------- Casa Rosada ----------
const ROSA = pintura('#f0aea6', 1)
const ROSA_L = pintura('#f3c9bf', 0.85)
export function casaRosada(city: City): Hito {
  const { m, o, borde, ancho: w, fondo: d } = manzanaRecta(city, -58.3703, -34.6081, -1, 0)
  const [hw, hd, h] = [w / 2 - 2, d / 2 - 3, 18]
  const masa = (k: Kit, clave: 'plaster' | 'liso') => {
    k.tramo(clave, -hw, hw, 0.1, h, -hd, hd, ROSA, 'XxZz').tramo('liso', -hw, hw, h, h + 0.05, -hd, hd, PIZARRA, 'Y')
    k.tramo(clave, -8, 8, 0.1, 22, hd - 14, hd + 1.4, ROSA)
    for (const s of [-1, 1]) k.tramo(clave, s > 0 ? hw - 17 : -hw, s > 0 ? hw : -hw + 17, h, 22, hd - 18, hd, ROSA)
  }
  return {
    id: 'casa-rosada', ...o, radio: 72, manzanas: [m],
    luces: [-48, -28, -8, 8, 28, 48].map((x) => ({ ...alMundo(o, x, hd + 5), radius: 15, color: '#ff9db0', power: 1.1 })),
    lejos(k) { k.piso('liso', borde, 0.18, GRANITO); masa(k, 'liso'); for (const y of [1.6, 7.2, 13]) k.tramo('liso', -hw - 0.05, hw + 0.05, y, y + 3, -hd - 0.05, hd + 0.05, pintura('#7d5850', 0.6), 'XxZz'); bano(k, '#ff9aa8', 0.85) },
    *cerca(k) {
      const rng = seeded(1898)
      k.piso('tiles', borde, 0.18, BALDOSA)
      masa(k, 'plaster')
      yield
      for (const [g, ww, z] of [[0, hw * 2, hd], [Math.PI, hw * 2, hd], [Math.PI / 2, hd * 2, hw], [-Math.PI / 2, hd * 2, hw]]) {
        yield* k.enPartes(0, 0, 0, g, (function* () {
          const n = Math.round(ww / 4.4)
          for (const [y, v] of [[5.8, 0.4], [11.6, 0.45], [h - 1, 0.9]]) cornisa(k, -ww / 2, ww / 2, y, z, v, 0.7 + v * 0.4, ROSA_L)
          balaustrada(k, -ww / 2, ww / 2, h + 0.2, z + 0.2, ROSA_L, 1.1)
          yield
          for (let i = 0; i < n; i++) {
            const x = -ww / 2 + (ww / n) * (i + 0.5)
            if (g === 0 && Math.abs(x) < 8) continue
            ventana(k, x, 1, z, 1.6, 3.6, { vidrio: vidrio(rng), fronton: 'arco', marco: ROSA_L }); ventana(k, x, 6.9, z, 1.6, 3.7, { vidrio: vidrio(rng), fronton: 'recto', marco: ROSA_L, reja: HIERRO }); ventana(k, x, 12.8, z, 1.5, 3.2, { vidrio: vidrio(rng), fronton: 'arco', marco: ROSA_L })
            for (const [y, a] of [[6.7, 4.9], [12.5, 4.4]]) k.caja('plaster', x - ww / n / 2, y + a / 2, z + 0.12, 0.6, a, 0.3, ROSA_L, 'XxZ')
            yield
          }
        })())
        yield
      }
      // Arco central y balcón
      const z = hd + 1.4
      arqueria(k, 'plaster', 0, 0.1, z + 1.2, 1, 16, 22, 7.4, 1.2, ROSA_L, 13.6)
      k.quad('liso', [-3.7, 0.2, z + 0.06], [3.7, 0.2, z + 0.06], [3.7, 17.4, z + 0.06], [-3.7, 17.4, z + 0.06], pintura('#4c2f2c', 0.8, 0, '#ffb489', 0.5))
      ventana(k, 0, 7, z + 0.1, 2.4, 4.6, { vidrio: vidrio(rng, 1), fronton: 'arco', marco: ROSA_L }); ventana(k, 0, 0.4, z + 0.1, 3.2, 4.8, { vidrio: MADERA, marco: ROSA_L })
      k.tramo('concrete', -3.7, 3.7, 6.2, 6.6, z, z + 1.6, ROSA_L); balaustrada(k, -3.7, 3.7, 6.6, z + 1.5, ROSA_L, 1)
      cornisa(k, -8, 8, 20.8, z + 1.2, 0.9, 1.4, ROSA_L); fronton(k, 0, 22.2, hd - 1, 13, 3, 2.6, ROSA_L)
      for (const s of [-1, 1]) for (const q of [5.2, 7]) columna(k, s * q, 6.6, z + 1.5, 0.36, 13.6, ROSA_L, 14)
      for (const s of [-1, 1]) { cornisa(k, s * (hw - 8.5) - 8.5, s * (hw - 8.5) + 8.5, 21.2, hd, 0.8, 1, ROSA_L); k.en(s * (hw - 8.5), 0, hd - 9, 0, () => k.torno('liso', [[11.6, 22.2], [9.4, 26.2], [9.2, 26.4], [0.1, 27]], 0, 0, 0, PIZARRA, 4, false, Math.PI / 4, Math.PI * 2.25)) }
      k.tubo('liso', V(0, 25, hd - 2), V(0, 38, hd - 2), 0.12, MARCO, 8, 0.07)
      for (const [i, c] of [CELESTE, MARCO, CELESTE].entries()) k.quad('liso', [0.1, 35 + i * 0.85, hd - 2], [4.2, 34.7 + i * 0.85, hd - 1.5], [4.2, 35.55 + i * 0.85, hd - 1.5], [0.1, 35.85 + i * 0.85, hd - 2], c).quad('liso', [4.2, 34.7 + i * 0.85, hd - 1.54], [0.1, 35 + i * 0.85, hd - 2.04], [0.1, 35.85 + i * 0.85, hd - 2.04], [4.2, 35.55 + i * 0.85, hd - 1.54], c)
      yield* banoPartes(k, '#ff9fae', 1.1)
      k.tramo('grass', -hw + 3, -14, 0.17, 0.24, hd + 0.4, hd + 2.6, PASTO, 'Y')
      yield
    },
  }
}
const CELESTE: Pintura = pintura('#74acdf', 0.85)
