import { type Rng, seeded } from '../../rules'
import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { arqueria, balaustrada, cornisa, cupula, encoger, lados, ventana } from './fachada'
import { PELOS, PIEL, TELAS, figura } from './figuras'
import { type Kit, type P2, V, pintura } from './kit'
import { BALDOSA, HIERRO_VERDE, MADERA, MARCO, vidrio } from './paleta'
import { farol } from './parque'
import type { Hito } from './sitios'
import { vecinos } from './vecinos'

const MURO = pintura('#d8c39c', 1)
const VIDRIERA = pintura('#5f7776', 0.12, 0.15, '#ffc27a', 0.55)
const NERVIO = pintura('#31473f', 0.5, 0.4)
const TECHO_LEJOS = pintura('#6b7f7d', 0.25, 0.2, '#ffc27a', 0.4)

/** Iron and glass gabled hall with a continuous skylight. */
function nave(k: Kit, x0: number, x1: number, z: number, ancho: number, y: number, alto: number, fino: boolean) {
  const h = ancho / 2
  for (const s of [-1, 1]) {
    const c: [number, number, number][] = [[x0, y, z + s * h], [x1, y, z + s * h], [x1, y + alto, z + s * 1.6], [x0, y + alto, z + s * 1.6]]
    k.quad('liso', ...((s > 0 ? c : [c[1], c[0], c[3], c[2]]) as [[number, number, number], [number, number, number], [number, number, number], [number, number, number]]), VIDRIERA)
    if (fino) {
      const n = Math.round((x1 - x0) / 1.5)
      for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; k.barra('liso', V(x, y + 0.05, z + s * h), V(x, y + alto + 0.05, z + s * 1.6), i % 4 ? 0.07 : 0.2, NERVIO) }
      for (const t of [0, 0.25, 0.5, 0.75, 1]) k.barra('liso', V(x0, y + alto * t + 0.06, z + s * (h + (1.6 - h) * t)), V(x1, y + alto * t + 0.06, z + s * (h + (1.6 - h) * t)), 0.1, NERVIO)
    }
  }
  k.tramo('liso', x0, x1, y + alto, y + alto + 1.1, z - 1.6, z + 1.6, VIDRIERA, 'Zz').tramo('liso', x0 - 0.3, x1 + 0.3, y + alto + 1.1, y + alto + 1.3, z - 2, z + 2, NERVIO)
}

function galpon(k: Kit, fino: boolean) {
  const y = 9.4
  k.tramo(fino ? 'plaster' : 'liso', -42, 42, 0.18, y, -36, 36, MURO, 'XxZz')
  for (const z of [-27, -9, 9, 27]) nave(k, -42, 42, z, 18, y, 4.2, fino)
  k.torno('liso', [[9.4, y + 2], [9.4, y + 6.8]], 0, 0, 0, VIDRIERA, 8).torno('liso', [[10.2, y + 6.8], [10.2, y + 7.2], [3.2, y + 11]], 0, 0, 0, fino ? VIDRIERA : TECHO_LEJOS, 8).torno('liso', [[3.2, y + 11], [3.2, y + 13], [3.8, y + 13], [0.05, y + 16]], 0, 0, 0, NERVIO, 8)
  if (!fino) return
  for (let i = 0; i < 24; i++) {
    const [a, b] = [(i / 24) * Math.PI * 2, i % 3 ? 0.09 : 0.24]
    const r = Math.cos(Math.PI / 8) / Math.cos(((a + Math.PI / 8) % (Math.PI / 4)) - Math.PI / 8)
    const p = (q: number, h: number) => V(Math.sin(a) * q * r, y + h, Math.cos(a) * q * r)
    k.barra('liso', p(9.45, 2), p(9.45, 6.8), b, NERVIO).barra('liso', p(10.2, 7.25), p(3.2, 11.05), b, NERVIO)
  }
}

/** Italian portal of the market, with three tall arches and an iron gate. */
function portada(k: Kit, rng: Rng) {
  const [w, h] = [22, 12.5]
  const cs = arqueria(k, 'plaster', 0, 0.1, 0, 3, w / 3, h, 4.6, 0.9, MURO, 5.6)
  k.tramo('plaster', -w / 2, w / 2, 0.1, h, -26, -0.9, MURO, 'XxY')
  for (const x of cs) {
    k.quad('liso', [x - 2.3, 4.2, -0.55], [x + 2.3, 4.2, -0.55], [x + 2.3, 8, -0.55], [x - 2.3, 8, -0.55], vidrio(rng, 1))
    for (let i = -4; i <= 4; i++) k.caja('liso', x + i * 0.5, 4, -0.45, 0.05, 7.8, 0.06, HIERRO_VERDE, 'XxZ')
    for (const y of [0.3, 2.2, 4.2, 6]) k.caja('liso', x, y, -0.45, 4.6, 0.1, 0.1, HIERRO_VERDE)
  }
  for (const x of [-11, -3.7, 3.7, 11]) k.caja('plaster', x, 5, 0.12, 1.1, 10, 0.34, MARCO, 'XxZ').caja('liso', x, 9.7, 0.2, 1.5, 0.5, 0.5, MARCO)
  cornisa(k, -w / 2, w / 2, 10.2, 0.1, 0.9, 1, MARCO)
  balaustrada(k, -w / 2, w / 2, 12.4, -0.1, MARCO, 1.1)
  k.caja('liso', 0, 11.7, 0.14, 12, 0.8, 0.12, HIERRO_VERDE)
  for (let i = 0; i < 20; i++) if (i !== 7 && i !== 10 && i !== 14) k.caja('liso', -5.4 + i * 0.57, 11.7, 0.23, 0.32, 0.46, 0.05, MARCO, 'Z')
}

export function mercadoSanTelmo(city: City): Hito {
  const m = manzanaEn(city, -58.3727, -34.6187)
  const borde = contorno(m).map(([x, z]): P2 => [x - m.cx, z - m.cz])
  const frentes = lados(borde)
  const portadas = frentes.map((l, i) => ({ l, i })).filter(({ l }) => l.largo > 60)
  return {
    id: 'mercado-san-telmo', x: m.cx, z: m.cz, giro: 0, radio: 90, manzanas: [m],
    luces: portadas.map(({ l }) => ({ x: m.cx + l.x + Math.sin(l.giro) * 3, z: m.cz + l.z + Math.cos(l.giro) * 3, radius: 15, color: '#ffc27a', power: 1 })),
    lejos(k) {
      k.piso('liso', borde, 0.18, BALDOSA)
      galpon(k, false)
      k.prisma('liso', borde, 0.1, 10, pintura('#c4b49a', 1), null).prisma('liso', [...encoger(borde, 13)].reverse(), 0.1, 10, pintura('#b3a68f', 1), null)
      const [a, b] = [borde, encoger(borde, 13)]
      a.forEach((p, i) => { const j = (i + 1) % a.length; k.quad('liso', [p[0], 10, p[1]], [b[i][0], 10, b[i][1]], [b[j][0], 10, b[j][1]], [a[j][0], 10, a[j][1]], pintura('#8d8478', 1)) })
    },
    *cerca(k) {
      k.piso('tiles', borde, 0.18, BALDOSA)
      galpon(k, true)
      yield
      const rng = seeded(1897)
      for (const { l } of portadas) { k.en(l.x, 0, l.z, l.giro, () => portada(k, rng)); yield }
      yield* vecinos(k, borde, rng, { fondo: 14, min: 1, max: 2.4, ancho: 11.5, saltar: (i, x) => frentes[i].largo > 60 && Math.abs(x) < 16 })
      for (const { l } of portadas) k.en(l.x, 0, l.z, l.giro, () => { for (const s of [-1, 1]) { k.tramo('plaster', s > 0 ? 11 : -16.6, s > 0 ? 16.6 : -11, 0.1, 9, -13, 0, MURO); for (const y of [0.4, 4.8]) ventana(k, s * 13.8, y, 0, 1.4, 3, { vidrio: vidrio(rng), fronton: 'recto' }) } })
      yield
    },
  }
}

// ---------- Plaza Dorrego ----------
const SOMBRILLA = ['#7a1f24', '#e5dcc6', '#1f4a3a'].map((c) => pintura(c, 0.9))
function mesa(k: Kit, x: number, z: number, rng: Rng) {
  k.en(x, 0.18, z, rng() * 3, () => {
    k.torno('liso', [[0.26, 0], [0.24, 0.03], [0.035, 0.06], [0.035, 0.72], [0.36, 0.73], [0.36, 0.76], [0.01, 0.765]], 0, 0, 0, HIERRO_VERDE, 14)
    k.torno('liso', [[0.04, 0], [0.045, 0.24], [0.02, 0.3]], 0.1, 0.765, 0.08, vidrio(rng, 0), 8)
    const gente = rng() < 0.45
    for (let i = 0; i < 3; i++) k.en(0, 0, 0, i * 2.1 + rng() * 0.3, () => {
      k.caja('liso', 0, 0.45, 0.68, 0.42, 0.04, 0.42, MADERA)
      for (const s of [-0.18, 0.18]) k.caja('liso', s, 0.44, 0.88, 0.035, 0.88, 0.035, MADERA).caja('liso', s, 0.22, 0.5, 0.035, 0.44, 0.035, MADERA)
      for (const y of [0.62, 0.74, 0.86]) k.caja('liso', 0, y, 0.89, 0.4, 0.06, 0.02, MADERA)
      if (gente && i < 2) sentado(k, rng)
    })
    if (rng() < 0.55) { k.tubo('liso', V(0, 0.7, 0), V(0, 2.5, 0), 0.025, HIERRO_VERDE, 8); k.torno('liso', [[1.35, 2.12], [1.3, 2.18], [0.02, 2.62]], 0, 0, 0, SOMBRILLA[Math.floor(rng() * 3)], 8).torno('liso', [[0.02, 2.56], [1.33, 2.12]], 0, 0, 0, SOMBRILLA[1], 8) }
  })
}
function sentado(k: Kit, rng: Rng) {
  const p = (l: typeof TELAS) => l[Math.floor(rng() * l.length)]
  const [t, q] = [p(TELAS), p(TELAS)]
  for (const s of [-0.1, 0.1]) k.tubo('liso', V(s, 0.52, 0.72), V(s, 0.52, 0.3), 0.075, q, 8, 0.06).tubo('liso', V(s, 0.52, 0.3), V(s, 0.06, 0.26), 0.055, q, 8, 0.045)
  k.en(0, -0.42, 0.72, Math.PI, () => figura(k, 0, 0, 0, 0, { torso: t, piernas: q, piel: p(PIEL), pelo: p(PELOS), pollera: undefined }, { izq: [0.06, -0.4, 0.34], der: [-0.06, -0.36, 0.36], soloTorso: true }))
}

export function plazaDorrego(city: City): Hito {
  const m = manzanaEn(city, -58.3716, -34.6205)
  const borde = contorno(m).map(([x, z]): P2 => [x - m.cx, z - m.cz])
  const adentro = encoger(borde, 1.2)
  return {
    id: 'plaza-dorrego', x: m.cx, z: m.cz, giro: 0, radio: 35, manzanas: [m],
    luces: [[-18, -11], [18, -12], [-18, 12], [19, 12], [0, 0]].map(([x, z]) => ({ x: m.cx + x, z: m.cz + z, radius: 12, color: '#ffc98a', power: 0.9 })),
    lejos(k) { k.piso('liso', borde, 0.18, pintura('#8d8578', 1)); for (const [x, z] of [[-16, -8], [14, -9], [-12, 10], [16, 9]]) k.torno('liso', [[2, 3], [4.4, 5.5], [3.6, 8.5], [0.01, 10]], x, 0, z, pintura('#46592b', 1), 7, true) },
    *cerca(k) {
      const rng = seeded(1586)
      k.piso('cobble', borde, 0.18, BALDOSA).piso('tiles', adentro, 0.2, BALDOSA)
      for (let i = 0; i < 26; i++) { const [x, z] = [-20 + (i % 7) * 6.6 + rng() * 1.6, -12.5 + Math.floor(i / 7) * 7.6 + rng() * 1.6]; if (Math.hypot(x, z) > 4) mesa(k, x, z, rng); if (i % 3 === 2) yield }
      yield
      for (const [x, z] of [[-22, -14], [-8, -15], [8, -15], [21, -15], [-21, 15], [-7, 15], [8, 15], [22, 14]]) k.arbol(x, z, 9 + rng() * 3, 'platano').torno('liso', [[0.8, 0], [0.8, 0.35], [0.65, 0.35], [0.65, 0.2]], x, 0.18, z, MARCO, 16)
      for (const [x, z] of [[-18, -11], [18, -12], [-18, 12], [19, 12]]) farol(k, x, z, 0.2)
      const y = 0.2
      k.torno('liso', [[2.4, 0], [2.4, 0.3], [2, 0.3], [2, 0.6], [1.2, 0.7], [0.55, 1.1], [0.5, 2.6], [0.75, 2.8]], 0, y, 0, MARCO, 8)
      cupula(k, 0, y + 2.8, 0, 0.6, 0.8, HIERRO_VERDE, MARCO, 8, 16)
      figura(k, 5, y, 2.2, 1.2, { torso: TELAS[7], piernas: TELAS[7], piel: PIEL[1], pelo: PELOS[0], sombrero: TELAS[7] }, { izq: [0.05, -0.08, 0.5], der: [0.02, -0.26, 0.42], paso: 0.22 })
      figura(k, 5.5, y, 2.35, -1.95, { torso: SOMBRILLA[0], piernas: TELAS[7], piel: PIEL[2], pelo: PELOS[1], pollera: SOMBRILLA[0] }, { izq: [0.02, 0.02, 0.42], der: [0.03, -0.1, 0.46], paso: -0.26 })
      yield
    },
  }
}
