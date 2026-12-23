import { type Rng, seeded } from '../../rules'
import type { City } from '../city'
import { contorno, manzanaEn } from '../terrain/lugares'
import { cupula, encoger } from './fachada'
import { PELOS, PIEL, TELAS, figura } from './figuras'
import { type Kit, type P2, V, pintura } from './kit'
import { BALDOSA, HIERRO_VERDE, MADERA, MARCO, vidrio } from './paleta'
import { farol } from './parque'
import type { Hito } from './sitios'

export { mercadoSanTelmo } from './mercado'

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
