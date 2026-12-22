import * as THREE from 'three'
import { model } from '../../assets'
import { seeded } from '../../rules'
import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { arqueria, balaustrada, columna, cornisa, encoger, fronton, lados, paneles, ventana } from './fachada'
import { deUna, type Kit, type P2, V, pintura } from './kit'
import { BALDOSA, COBRE, GRANITO, HIERRO, HORMIGON, MADERA, MARCO, PASTO, PIZARRA } from './paleta'
import { arboleda, banco, copasLejos, farol, sendero } from './parque'
import { type Hito, alMundo } from './sitios'
import { vecinos } from './vecinos'

// ---------- Kavanagh: 120 m de hormigón escalonado ----------
const GRIS = pintura('#c9c4b8', 1)
const VENTANA_LEJOS = pintura('#575a5c', 0.35, 0.1, '#ffc78a', 0.28)
/** Cuerpos [medio ancho x, medio fondo z, z centro, altura]. */
const CUERPOS: [number, number, number, number][] = [[21, 26, 4, 34], [17.5, 21, 3, 58], [14, 16.5, 1, 78], [10, 13, 0, 97], [7, 9.5, -1, 111], [4.2, 5.5, -1, 117], [1.6, 2, -1, 120]]
export function kavanagh(city: City): Hito {
  const m = manzanaEn(city, -58.3745, -34.5955)
  const o = { x: m.cx + 4, z: m.cz + 14, giro: 0.02 }
  const borde = contorno(m).map(([x, z]): P2 => [x - o.x, z - o.z])
  return {
    id: 'kavanagh', ...o, radio: 65, manzanas: [m],
    luces: [[-30, 30], [10, 34], [26, 0]].map(([x, z]) => ({ ...alMundo(o, x, z), radius: 15, color: '#ffd2a0', power: 0.9 })),
    lejos(k) {
      k.piso('liso', borde, 0.18, GRANITO)
      let y0 = 0.1
      for (const [w, d, z, h] of CUERPOS) { k.tramo('liso', -w, w, y0, h, z - d, z + d, GRIS); for (let y = y0 + 1.2; y < h - 3 && w > 5; y += 6.4) k.tramo('liso', -w - 0.04, w + 0.04, y, y + 3.4, z - d - 0.04, z + d + 0.04, VENTANA_LEJOS, 'XxZz'); y0 = h }
      k.bano(new Map(), '#ffe0b8', (_x, y) => (y > 90 ? 0.5 : 0))
    },
    *cerca(k) {
      const rng = seeded(1936)
      k.piso('tiles', borde, 0.18, BALDOSA)
      let y0 = 0.1
      for (const [w, d, z, h] of CUERPOS) {
        k.tramo('plaster', -w, w, y0, h, z - d, z + d, GRIS)
        for (const [g, ww, zz] of [[0, w, d], [Math.PI, w, d], [Math.PI / 2, d, w], [-Math.PI / 2, d, w]]) k.en(0, 0, z, g, () => {
          const filas = Array.from({ length: Math.max(0, Math.floor((h - y0 - 1) / 3.2)) }, (_, i) => y0 + 1 + i * 3.2)
          if (ww > 3) paneles(k, -ww + 0.6, ww - 0.6, zz, filas, 1.5, 1.7, 2.9, rng, { marco: GRIS, grueso: 0.08 }, 0.5)
          const n = Math.max(1, Math.round((ww * 2) / 8.7))
          for (let i = 0; i <= n; i++) k.tramo('plaster', -ww + (2 * ww * i) / n - 0.4, -ww + (2 * ww * i) / n + 0.4, y0, h + 1.1, zz, zz + 0.4, GRIS)
          k.tramo('plaster', -ww, ww, h, h + 1, zz - 0.25, zz, GRIS)
        })
        y0 = h
        yield
      }
      k.tubo('liso', V(0, 120, -1), V(0, 131, -1), 0.14, HIERRO, 8, 0.05)
      yield* k.banoPartes(new Map(), '#ffe0b8', (_x, y) => (y > 78 ? 0.75 : y > 0.3 ? 0.35 * Math.exp(-y / 9) : 0))
      yield* vecinos(k, borde, rng, { fondo: 9, min: 1, max: 3, ancho: 10 })
    },
  }
}

// ---------- Torre Monumental ----------
const LADRILLO = pintura('#e2a78c', 1)
const ESFERA = pintura('#f6f2e4', 0.45, 0, '#fff2cf', 3.2)
const PLAZA = pintura('#697a42', 1)
export function torreMonumental(city: City): Hito {
  const m = manzanaEn(city, -58.3739, -34.5923)
  const o = { x: m.cx, z: m.cz, giro: 0.99 }
  const [c, s] = [Math.cos(o.giro), Math.sin(o.giro)]
  const borde = contorno(m).map(([x, z]): P2 => { const [dx, dz] = [x - o.x, z - o.z]; return [c * dx - s * dz, s * dx + c * dz] })
  const claros: [number, number, number][] = [[0, 0, 22]]
  const fuste = (k: Kit, fino: boolean) => {
    const a = fino ? 'brick' : 'liso'
    const lad = fino ? LADRILLO : pintura('#8d4a37', 0.95)
    const piedra = fino ? 'concrete' : 'liso'
    k.caja(piedra, 0, 0.8, 0, 17, 1.4, 17, GRANITO).caja(piedra, 0, 5, 0, 10.6, 7.4, 10.6, MARCO).caja(a, 0, 23.5, 0, 8, 29.8, 8, lad).caja(piedra, 0, 43.4, 0, 9, 10, 9, MARCO).caja(a, 0, 50.4, 0, 6.6, 4.4, 6.6, lad)
    k.torno('liso', [[5.2, 0], [4.6, 1], [3, 4.4], [2.6, 4.6], [2.4, 6], [0.1, 8.4]], 0, 52.4, 0, COBRE, 8).tubo('liso', V(0, 60, 0), V(0, 64.5, 0), 0.08, HIERRO, 6)
    for (let q = 0; q < 4; q++) k.en(0, 0, 0, (q * Math.PI) / 2, () => {
      k.con(k.giro(0, 43.6, 4.5, 0, Math.PI / 2), () => { k.torno('liso', [[2.5, 0], [2.5, 0.22], [2.2, 0.22], [2.2, 0.1]], 0, 0, 0, MARCO, fino ? 36 : 12).torno('liso', [[2.2, 0.11], [0.01, 0.12]], 0, 0, 0, ESFERA, fino ? 36 : 12) })
      if (!fino) return
      for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2; k.barra('liso', V(Math.sin(t) * 1.75, 43.6 + Math.cos(t) * 1.75, 4.66), V(Math.sin(t) * 2.05, 43.6 + Math.cos(t) * 2.05, 4.66), 0.11, HIERRO, 0.05) }
      k.barra('liso', V(0, 43.4, 4.7), V(0.65, 44.7, 4.7), 0.14, HIERRO, 0.05).barra('liso', V(0, 43.6, 4.72), V(-0.9, 45.2, 4.72), 0.09, HIERRO, 0.05)
      cornisa(k, -5.3, 5.3, 8, 5.3, 0.6, 0.9, MARCO); cornisa(k, -4.5, 4.5, 37.6, 4.3, 0.9, 1, MARCO); cornisa(k, -4.5, 4.5, 47.6, 4.5, 0.8, 0.9, MARCO); balaustrada(k, -4.6, 4.6, 48.5, 4.9, MARCO, 1.1)
      for (const x of [-3.7, 3.7]) k.tramo('concrete', x - 0.45, x + 0.45, 8.7, 37.8, 4, 4.24, MARCO, 'XxZ')
      for (let y = 12; y < 36; y += 5.6) ventana(k, 0, y, 4, 1.1, 2.8, { fronton: 'recto' })
      ventana(k, 0, 1.6, 5.3, 2, 4.4, { vidrio: MADERA, fronton: 'triangulo' })
      for (const x of [-4.2, 4.2]) columna(k, x, 1.5, 5.7, 0.4, 6.6, MARCO)
      for (const x of [-3.9, -1.3, 1.3, 3.9]) columna(k, x, 38.6, 4.75, 0.26, 9, MARCO, 10)
      ventana(k, 0, 49.4, 3.3, 1.4, 2.2)
    })
  }
  return {
    id: 'torre-monumental', ...o, radio: 120, manzanas: [m],
    luces: [[12, 12], [-12, 12], [12, -12], [-12, -12]].map(([x, z]) => ({ ...alMundo(o, x, z), radius: 16, color: '#ffd7a4', power: 1 })),
    lejos(k) { k.piso('liso', borde, 0.18, PLAZA); fuste(k, false); k.bano(new Map(), '#ffd9a6', (_x, y) => (y > 1 ? 0.7 : 0)); copasLejos(k, encoger(borde, 8), 70, claros, seeded(1916)) },
    *cerca(k) {
      k.piso('grass', encoger(borde, 0.4), 0.18, PASTO)
      k.caja('tiles', 0, 0.16, 0, 34, 0.12, 34, BALDOSA)
      sendero(k, [[0, 17], [0, 110]], 7, 0.23); sendero(k, [[0, -17], [0, -110]], 7, 0.23); sendero(k, [[17, 0], [70, 0]], 5, 0.23); sendero(k, [[-17, 0], [-70, 0]], 5, 0.23)
      yield
      fuste(k, true)
      yield* k.banoPartes(new Map(), '#ffd9a6', (_x, y) => (y > 0.4 ? 0.55 + 0.6 * Math.exp(-y / 20) : 0))
      yield
      const rng = seeded(1916)
      arboleda(k, encoger(borde, 6), 85, [...claros, [0, 60, 7], [0, -60, 7], [0, 85, 7], [0, 35, 7], [0, -35, 7], [0, -85, 7]], ['tipa', 'platano', 'jacaranda'], rng)
      for (const z of [-90, -65, -40, 40, 65, 90]) for (const x of [-4.6, 4.6]) { farol(k, x, z); banco(k, x * 1.1, z + 8, x > 0 ? -Math.PI / 2 : Math.PI / 2) }
      yield
    },
  }
}

// ---------- Palacio Barolo ----------
export function barolo(city: City): Hito {
  const m = manzanaEn(city, -58.3858, -34.6096)
  const borde = contorno(m).map(([x, z]): P2 => [x - m.cx, z - m.cz])
  const norte = lados(borde).map((l, i) => ({ l, i })).sort((a, b) => a.l.z - b.l.z)[0]
  const [px, giro] = [22, norte.l.giro]
  const pie = { x: norte.l.x + Math.cos(giro) * px - Math.sin(giro) * 23.4, z: norte.l.z - Math.sin(giro) * px - Math.cos(giro) * 23.4 }
  const muro = pintura('#a69a88', 1)
  return {
    id: 'barolo', x: m.cx, z: m.cz, giro: 0, radio: 70, manzanas: [m],
    luces: [[-10, 0], [0, 0], [10, 0]].map(([d]) => ({ x: m.cx + norte.l.x + Math.cos(giro) * (px + d) + Math.sin(giro) * 3, z: m.cz + norte.l.z - Math.sin(giro) * (px + d) + Math.cos(giro) * 3, radius: 14, color: '#ffd0a0', power: 1 })),
    lejos(k) {
      k.prisma('liso', borde, 0.1, 19, pintura('#c2b7a4', 1), 'liso', PIZARRA)
      k.en(pie.x, 0, pie.z, giro, () => k.tramo('liso', -15, 15, 0.1, 46, -23, 23, muro).tramo('liso', -7, 7, 46, 62, 2, 18, muro).torno('liso', [[6.4, 62], [6, 70], [4.2, 76], [2.4, 78], [2.2, 82], [0.1, 86]], 0, 0, 10, muro, 12))
    },
    *cerca(k) {
      k.piso('tiles', borde, 0.18, BALDOSA)
      yield* vecinos(k, borde, seeded(1923), { fondo: 13, min: 3, max: 6.4, ancho: 11.5, saltar: (i, x) => i === norte.i && Math.abs(x - px) < 20 })
      k.en(norte.l.x, 0, norte.l.z, giro, () => { for (const s of [-1, 1]) k.tramo('plaster', px + (s > 0 ? 15 : -20), px + (s > 0 ? 20 : -15), 0.1, 24, -14, -0.2, GRIS) })
      yield
    },
    vivo(g) {
      const o = model('barolo').clone()
      o.position.set(pie.x, 0.1, pie.z)
      o.rotation.y = giro
      const compartida = o.getObjectByProperty('isMesh', true) as THREE.Mesh | undefined
      if (compartida) compartida.geometry = compartida.geometry.clone() // el detalle se libera al alejarse
      g.add(o)
      return () => {}
    },
  }
}

// ---------- Cementerio de la Recoleta ----------
const BOVEDAS = ['#d5cfc2', '#bdb7aa', '#a8a297', '#e0dbd0', '#8f8a80', '#c9bda6'].map((q) => pintura(q, 0.9))
export function cementerio(city: City): Hito {
  const m = manzanaEn(city, -58.3925, -34.5864)
  const o = { x: m.cx, z: m.cz, giro: 0.98 }
  const [c, s] = [Math.cos(o.giro), Math.sin(o.giro)]
  const mundo = contorno(m)
  const borde = mundo.map(([x, z]): P2 => { const [dx, dz] = [x - o.x, z - o.z]; return [c * dx - s * dz, s * dx + c * dz] })
  const puerta = lados(borde).map((l) => ({ l, p: alMundo(o, l.x, l.z) })).filter(({ l }) => l.largo > 60).sort((a, b) => Math.hypot(a.p.x - 3860, a.p.z + 3110) - Math.hypot(b.p.x - 3860, b.p.z + 3110))[0].l
  const adentro = (x: number, z: number, d: number) => { let hit = false; let cerca = Infinity; borde.forEach((a, i) => { const b = borde[(i + 1) % borde.length]; const [ex, ez] = [b[0] - a[0], b[1] - a[1]]; const u = Math.min(1, Math.max(0, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1))); cerca = Math.min(cerca, Math.hypot(x - a[0] - ex * u, z - a[1] - ez * u)); if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) hit = !hit }); return hit && cerca > d }
  function* bovedas(k: Kit, paso: number, fino: boolean): Generator<void> {
    const rng = seeded(1822)
    let n = 0
    for (let x = -220; x < 220; x += paso) for (let z = -330; z < 330; z += paso) {
      const [i, j] = [Math.round(x / paso), Math.round(z / paso)]
      if (fino && (i % 3 === 0 || j % 9 === 0)) continue
      if (!adentro(x, z, 6) || Math.hypot(x - puerta.x, z - puerta.z) < 20) continue
      const [w, d, h, p] = [paso * 0.46, paso * 0.47, 3.4 + rng() * 2.8, BOVEDAS[Math.floor(rng() * BOVEDAS.length)]]
      k.tramo('liso', x - w, x + w, 0.18, h, z - d, z + d, p)
      if (!fino) continue
      k.tramo('liso', x - w - 0.14, x + w + 0.14, h, h + 0.25, z - d - 0.14, z + d + 0.14, p)
      const r = rng()
      const lado = i % 3 === 1 ? -1 : 1
      k.en(x, 0, z, (lado * Math.PI) / 2, () => { k.caja('liso', 0, 1.35, w + 0.03, 1, 2.2, 0.06, HIERRO, 'Z'); if (r < 0.4) fronton(k, 0, h + 0.25, w - 0.5, d * 2, 0.8, 0.7, p) })
      if (r > 0.75) k.torno('liso', [[w * 0.8, 0], [w * 0.68, w * 0.5], [w * 0.3, w * 0.85], [0.08, w], [0.05, w + 0.7]], x, h + 0.25, z, r > 0.9 ? COBRE : p, 12, true)
      else if (r > 0.55) k.caja('liso', x, h + 0.9, z, 0.14, 1.3, 0.14, p).caja('liso', x, h + 1.1, z, 0.14, 0.14, 0.62, p)
      if (++n % 24 === 0) yield
    }
  }
  const muro = (k: Kit, clave: 'plaster' | 'liso') => { for (const l of lados(borde)) k.en(l.x, 0, l.z, l.giro, () => { const p = pintura('#d8d0be', 1); if (l !== puerta) k.tramo(clave, -l.largo / 2, l.largo / 2, 0.1, 4, -0.5, 0, p); else for (const q of [-1, 1]) k.tramo(clave, q > 0 ? 11 : -l.largo / 2, q > 0 ? l.largo / 2 : -11, 0.1, 4, -0.5, 0, p) }) }
  return {
    id: 'cementerio', ...o, radio: 190, manzanas: [m],
    luces: [-7, 7].map((x) => ({ ...alMundo(o, puerta.x + Math.cos(puerta.giro) * x + Math.sin(puerta.giro) * 5, puerta.z - Math.sin(puerta.giro) * x + Math.cos(puerta.giro) * 5), radius: 14, color: '#ffdcae', power: 1 })),
    lejos(k) { k.piso('liso', borde, 0.18, HORMIGON); muro(k, 'liso'); deUna(bovedas(k, 9.5, false)); k.en(puerta.x, 0, puerta.z, puerta.giro, () => k.tramo('liso', -11, 11, 0.1, 10, -7, 1, MARCO)) },
    *cerca(k) {
      k.piso('tiles', borde, 0.18, BALDOSA)
      muro(k, 'plaster')
      yield* bovedas(k, 4.3, true)
      yield
      k.en(puerta.x, 0, puerta.z, puerta.giro, () => {
        for (const z of [1.6, -1.8]) for (let i = 0; i < 6; i++) if (z > 0 || i < 1 || i > 4) columna(k, -8.75 + i * 3.5, 0.6, z, 0.56, 7.4, MARCO, 20)
        k.tramo('concrete', -11, 11, 0.16, 0.6, -7, 2.8, GRANITO).tramo('concrete', -10.6, 10.6, 8, 9.6, -6.8, 2.3, MARCO); cornisa(k, -10.6, 10.6, 9.6, 2.3, 0.6, 0.8, MARCO)
        arqueria(k, 'plaster', 0, 0.6, -3.4, 3, 6.8, 7.4, 3.4, 0.7, MARCO)
        for (let i = 0; i < 24; i++) k.caja('liso', -6.9 + i * 0.6, 2.5, -3.7, 0.05, 3.9, 0.05, HIERRO, 'XxZz')
        for (let i = 0; i < 18; i++) k.caja('liso', -7 + i * 0.82, 8.8, 2.33, 0.4, 0.55, 0.05, HIERRO, 'Z')
      })
      yield
      const rng = seeded(7)
      for (let i = 0; i < 40; i++) { const [x, z] = [(rng() - 0.5) * 300, (rng() - 0.5) * 500]; if (adentro(x, z, 8)) k.arbol(x, z, 10 + rng() * 4, 'platano') }
      yield
    },
  }
}
