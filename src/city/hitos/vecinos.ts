import type { Rng } from '../../rules'
import { balcon, cornisa, lados, ventana } from './fachada'
import { type Kit, type P2, type Pintura, V, pintura } from './kit'
import { HIERRO, PIZARRA, VIDRIO, vidrio } from './paleta'

const MUROS = ['#cfc4ae', '#d9d0c0', '#bfb4a2', '#c9b79c', '#b8aca0', '#ded8cc', '#c4a98c', '#a9a49b'].map((c) => pintura(c, 1))
const MOLDURA = pintura('#e6dfd0', 0.8)
const AZOTEA = pintura('#8d8478', 1)
const LOCAL = ['#33443a', '#5a2f2a', '#2b3440', '#3e3a36'].map((c) => pintura(c, 0.55, 0.2))

interface Vecinos { fondo: number; min: number; max: number; ancho?: number; saltar?: (lado: number, x: number) => boolean }

export function* vecinos(k: Kit, pts: readonly P2[], rng: Rng, o: Vecinos): Generator<void> {
  for (const [i, l] of lados(pts).entries()) {
    const n = Math.max(1, Math.round(l.largo / (o.ancho ?? 11)))
    const w = l.largo / n
    for (let j = 0; j < n; j++) {
      const x = -l.largo / 2 + w * (j + 0.5)
      const [pisos, muro, salto] = [Math.round(o.min + rng() * (o.max - o.min)), MUROS[Math.floor(rng() * MUROS.length)], rng()]
      if (o.saltar?.(i, x)) continue
      k.en(l.x, 0, l.z, l.giro, () => casa(k, x, w, o.fondo * (0.85 + rng() * 0.3), pisos, muro, salto, rng))
      yield
    }
  }
}

/** The same houses seen from far: one block with rows of windows. */
export function vecinosLejos(k: Kit, pts: readonly P2[], pisos: number, muro: Pintura = MUROS[2]): void {
  k.prisma('liso', pts, 0.1, 4.5 + pisos * 3.25, muro, 'liso', PIZARRA)
  for (const l of lados(pts)) k.en(l.x, 0, l.z, l.giro, () => {
    const n = Math.floor(l.largo / 4)
    for (let i = 0; i < n; i++) for (let p = 0; p < pisos; p++) { const [x, y] = [(i + 0.5 - n / 2) * 4, 4.9 + p * 3.25]; k.quad('liso', [x - 0.75, y, 0.05], [x + 0.75, y, 0.05], [x + 0.75, y + 2, 0.05], [x - 0.75, y + 2, 0.05], VIDRIO) }
  })
}

function casa(k: Kit, x: number, w: number, fondo: number, pisos: number, muro: Pintura, estilo: number, rng: Rng) {
  const [pb, alto] = [4.3, estilo < 0.5 ? 3.5 : 3]
  const h = pb + pisos * alto
  k.tramo('plaster', x - w / 2, x + w / 2, 0, h, -fondo, 0, muro, 'XxZz').tramo('concrete', x - w / 2, x + w / 2, h - 0.01, h, -fondo, 0, AZOTEA, 'Y')
  k.tramo('plaster', x - w / 2, x + w / 2, h, h + 0.9, -0.25, 0, muro).tramo('plaster', x - w / 2, x + w / 2, h, h + 0.9, -fondo, -fondo + 0.2, muro)
  cornisa(k, x - w / 2 + 0.3, x + w / 2 - 0.3, h - 0.5, 0, 0.4, 0.5, MOLDURA)
  k.tramo('liso', x - w / 2, x + w / 2, pb - 0.2, pb + 0.06, 0, 0.14, MOLDURA, 'ZYy')
  planta(k, x, w, rng)
  const n = Math.max(1, Math.floor(w / 3))
  for (let p = 0; p < pisos; p++) for (let i = 0; i < n; i++) {
    const cx = x - w / 2 + (w * (i + 0.5)) / n
    const y = pb + p * alto + 0.35
    ventana(k, cx, y, 0, 1.15, estilo < 0.5 ? 2.5 : 1.9, { vidrio: vidrio(rng, 0.45), marco: MOLDURA, fronton: estilo < 0.35 && p === 0 ? 'recto' : undefined })
    if (estilo < 0.62 && (p + i) % 2 === 0) balcon(k, cx, y - 0.12, 0, 2, 0.6, 1, HIERRO, MOLDURA, 0.2)
  }
  if (rng() < 0.6) k.tubo('liso', V(x + w * 0.2, h, -fondo * 0.6), V(x + w * 0.2, h + 2.4, -fondo * 0.6), 0.95, AZOTEA, 12, 0.95, true)
}

function planta(k: Kit, x: number, w: number, rng: Rng) {
  const n = Math.max(2, Math.floor(w / 3.4))
  const local = LOCAL[Math.floor(rng() * LOCAL.length)]
  const abierto = rng() < 0.6
  for (let i = 0; i < n; i++) {
    const cx = x - w / 2 + (w * (i + 0.5)) / n
    if (i === 0) { ventana(k, cx, 0.12, 0, 1.2, 2.9, { vidrio: local, marco: MOLDURA }); continue }
    k.caja('liso', cx, 1.6, 0.03, (w / n) * 0.8, 2.9, 0.08, abierto ? vidrio(rng, 0.8) : local, 'XxZY').caja('liso', cx, 3.25, 0.07, (w / n) * 0.86, 0.36, 0.16, local)
  }
}
