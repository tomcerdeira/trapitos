import { type Rng, pick, seeded } from '../../rules'
import { anillo, vano } from './clasico'
import { balcon, cornisa, lados, ventana } from './fachada'
import { PELOS, PIEL, TELAS, figura } from './figuras'
import { type Kit, type P2, type Pintura, V, pintura } from './kit'
import { HIERRO, HIERRO_VERDE, vidrio } from './paleta'
import { inscripcion } from './plaza'

// The best known houses of Caminito, each in its real corner: the narrow one with the blue balcony, the pink and turquoise one and the blue one with three dolls.
const VERDE = pintura('#2f7a45', 0.9)
const VERDE_O = pintura('#1f4a30', 0.8)
const CELESTE = pintura('#c3d2dc', 0.95)
const AMARILLO = pintura('#dda11c', 0.9)
const ROJO = pintura('#b03028', 0.9)
const AZUL = pintura('#2a55a0', 0.9)
const AZUL_L = pintura('#5b8cc4', 0.85)
const CREMA = pintura('#dfd6bd', 0.95)
const ROSA = pintura('#d58290', 0.95)
const TURQUESA = pintura('#58b3a2', 0.9)
const OXIDO = pintura('#9a5644', 0.95)
const TECHO = pintura('#a5493a', 0.95)
const BARRO = pintura('#a98a66', 1)
const HUECO = pintura('#15120f', 0.6, 0, '#ffc27a', 0.5)
const CARTEL = pintura('#1d3f2c', 0.7)
const LETRA = pintura('#f0c14a', 0.7, 0, '#ffd070', 0.5)

/** Corners of each house in world meters, in the order of its block. The house takes this space from the row of tin houses. */
const PUNTA: readonly P2[] = [[6547, 2719.1], [6573, 2721.5], [6573, 2725.7], [6554, 2735]]
const ROSADA: readonly P2[] = [[6503.5, 2694.3], [6492.4, 2689.4], [6492.8, 2686.3], [6507, 2679.4]]
const MUNECOS: readonly P2[] = [[6464.5, 2700.9], [6478.7, 2693.2], [6489, 2699], [6477, 2708.5]]
export const CASAS = [PUNTA, ROSADA, MUNECOS]

interface Pano { w: number; abajo: Pintura; arriba: Pintura }
/** Paints a wall in big blocks of color from x = x0, and adds windows, arches and framed reliefs. */
function pared(k: Kit, x0: number, sentido: 1 | -1, alto: number, piso: number, panos: readonly Pano[], fino: boolean, rng: Rng): void {
  let a = x0
  for (const p of panos) {
    const b = a + sentido * p.w
    const [u, v] = [Math.min(a, b), Math.max(a, b)]
    k.tramo('liso', u, v, 0.1, piso, 0, 0.05, p.abajo, 'XxZ').tramo('liso', u, v, piso, alto, 0, 0.05, p.arriba, 'XxZ')
    const n = Math.max(1, Math.round(p.w / 3.2))
    for (let i = 0; i < n; i++) {
      const x = u + ((v - u) * (i + 0.5)) / n
      if (!fino) { k.caja('liso', x, piso + 1.9, 0.07, 0.9, 1.5, 0.04, HUECO, 'Z').caja('liso', x, 1.3, 0.07, 1.1, 2.3, 0.04, HUECO, 'Z'); continue }
      ventana(k, x, piso + 1.1, 0.05, 0.85, 1.5, { marco: pick(rng, [ROJO, VERDE_O, AZUL]), vidrio: vidrio(rng, 0.6), grueso: 0.1, postigo: i % 2 ? pick(rng, [ROJO, VERDE, AZUL]) : undefined })
      if (rng() < 0.55) vano(k, x, 0.2, 0.05, 1.15, 2.5, { arco: true, hoja: HIERRO, piedra: p.arriba, puerta: true, vidrio: HUECO, marco: 0.14 })
      else cuadro(k, x, 1.75, rng)
    }
    a = b
  }
}
/** Framed clay relief with two people, like the ones that artists gave to the street. */
function cuadro(k: Kit, x: number, y: number, rng: Rng): void {
  k.caja('liso', x, y, 0.1, 1.5, 1.7, 0.1, pick(rng, [CREMA, ROJO, AZUL]), 'XxZYy').caja('liso', x, y, 0.16, 1.26, 1.46, 0.04, BARRO, 'Z')
  k.en(x, y - 0.68, 0.17, 0, () => { for (const s of [-1, 1]) k.torno('liso', [[0.16, 0], [0.12, 0.55], [0.18, 0.85], [0.06, 1], [0.12, 1.12], [0.001, 1.26]], s * 0.28, 0, 0, s > 0 ? OXIDO : CREMA, 6, true) })
}

function muneco(k: Kit, x: number, y: number, z: number, camisa: Pintura, saluda: boolean, i: number): void {
  figura(k, x, y, z, (i - 1) * 0.25, { torso: camisa, piernas: TELAS[7], piel: PIEL[i % 3], pelo: PELOS[i % 3] }, saluda ? { der: [0.22, 0.5, 0.12] } : { der: [-0.1, -0.25, 0.3] })
}

/** Lamp post with three hanging lanterns. */
export function farola(k: Kit, x: number, z: number, fino: boolean): void {
  k.torno('liso', [[0.2, 0], [0.18, 0.5], [0.1, 0.65], [0.12, 1.3], [0.06, 1.4], [0.05, 4.1]], x, 0.15, z, HIERRO_VERDE, fino ? 9 : 5)
  for (let i = 0; i < 3; i++) k.en(x, 0, z, (i * Math.PI * 2) / 3, () => {
    k.barra('liso', V(0, 4.1, 0), V(0, 4.7, 0.35), 0.05, HIERRO_VERDE).barra('liso', V(0, 4.7, 0.35), V(0, 4.35, 0.75), 0.05, HIERRO_VERDE)
    k.torno('liso', [[0.05, -0.42], [0.11, -0.36], [0.17, 0]], 0, 4.2, 0.75, LETRA, 6).torno('liso', [[0.2, 0], [0.05, 0.16], [0.01, 0.24]], 0, 4.2, 0.75, HIERRO_VERDE, 6)
  })
}

const PINTURAS: readonly (readonly Pano[])[] = [
  [{ w: 9, abajo: VERDE, arriba: CELESTE }, { w: 9, abajo: AMARILLO, arriba: AMARILLO }, { w: 20, abajo: ROJO, arriba: ROJO }],
  [{ w: 6, abajo: ROSA, arriba: TURQUESA }, { w: 20, abajo: CELESTE, arriba: CELESTE }],
]

/** Narrow end of a corner house: door below, balcony with a doll above. */
function frente(k: Kit, w: number, alto: number, piso: number, zocalo: Pintura, marco: Pintura, fondo: Pintura, baranda: Pintura, texto: string, fino: boolean): void {
  k.tramo('liso', -w / 2, w / 2, 0.1, piso, 0, 0.08, zocalo, 'XxZ').tramo('liso', -w / 2, w / 2, piso, alto, 0, 0.08, marco, 'XxZ')
  k.caja('liso', 0, 1.35, 0.1, w * 0.5, 2.5, 0.06, HUECO, 'Z').tramo('liso', -w * 0.46, w * 0.46, 2.75, piso - 0.1, 0.08, 0.2, CARTEL)
  inscripcion(k, texto, 2.88, piso - 3.25, w * 0.82, LETRA, (x, y) => [x, y, 0.22], 0.8)
  k.caja('liso', 0, piso + 1.35, 0.1, w * 0.52, 2.3, 0.06, HUECO, 'Z').tramo('liso', -w * 0.42, w * 0.42, piso - 0.02, piso + 0.95, 0.08, 0.75, baranda)
  cornisa(k, -w / 2, w / 2, alto - 0.6, 0.05, 0.45, 0.6, baranda)
  if (!fino) return
  anillo(k, 0, piso + 2.5, 0.05, w * 0.26, w * 0.38, 0.14, fondo, 14)
  for (const s of [-1, 1]) {
    k.tramo('liso', s * w * 0.36 - 0.14, s * w * 0.36 + 0.14, piso + 0.9, piso + 2.6, 0.08, 0.14, VERDE_O, 'XxZ')
    // Corner stones in two colors.
    for (let i = 0; i < 8; i++) k.caja('liso', s * (w / 2 - 0.16), piso + 0.3 + i * 0.48, 0.1, 0.34, 0.42, 0.1, i % 2 ? fondo : CREMA, 'XxZ')
  }
  muneco(k, 0.05, piso + 0.05, 0.42, CELESTE, true, 1)
}

function esquina(k: Kit, pts: readonly P2[], punta: number, pintura: readonly Pano[], alto: number, techo: Pintura, dibujar: (w: number) => void, fino: boolean, rng: Rng): void {
  const piso = 3.6
  k.prisma('liso', pts, 0.1, alto, CREMA, 'liso', techo)
  lados(pts).forEach((l, i) => k.en(l.x, 0, l.z, l.giro, () => {
    const r = l.largo / 2
    if (i === punta) dibujar(l.largo)
    // The wall before the tip in the list ends at the tip, and the one after it starts there.
    else if (i === (punta + 3) % 4 || i === (punta + 1) % 4) {
      const s = i === (punta + 1) % 4 ? -1 : 1
      let resto = l.largo
      const panos = pintura.map((p) => { const w = Math.min(p.w, resto); resto -= w; return { ...p, w } }).filter((p) => p.w > 0.5)
      pared(k, -s * r, s, alto - 0.7, piso, panos, fino, rng)
      k.tramo('liso', -r, r, alto - 0.7, alto + 0.25, -0.2, 0.14, i === (punta + 3) % 4 ? TECHO : ROSA)
    }
  }))
}

/** The blue and cream corner with three dolls on the balcony. */
function azul(k: Kit, pts: readonly P2[], fino: boolean, rng: Rng): void {
  const [piso, alto] = [3.7, 7.8]
  k.prisma('liso', pts, 0.1, alto, OXIDO, 'liso', TECHO)
  const [f, lado] = lados(pts)
  k.en(f.x, 0, f.z, f.giro, () => {
    const r = f.largo / 2
    k.tramo('liso', -r, r, 0.1, 0.8, 0, 0.12, ROJO, 'XxZY').tramo('liso', -r, r, 0.8, piso, 0, 0.06, AZUL, 'XxZ').tramo('liso', -r, r, piso, piso + 0.9, 0, 0.06, AZUL, 'XxZ')
    k.tramo('liso', -r, r, piso + 0.9, piso + 2.5, 0, 0.06, CREMA, 'XxZ').tramo('liso', -r, r, piso + 2.5, alto - 0.5, 0, 0.06, AZUL, 'XxZ').tramo('liso', -r, r, alto - 0.5, alto + 0.3, -0.2, 0.14, ROSA)
    k.tramo('liso', -r, r, piso - 0.15, piso + 0.1, 0, 0.3, AMARILLO).caja('liso', 0, 1.5, 0.08, 3, 2.7, 0.06, HUECO, 'Z')
    for (const s of [-1, 1]) {
      k.tramo('liso', s * 1.7 - 0.2, s * 1.7 + 0.2, 0.1, 3.1, 0, 0.16, AMARILLO, 'XxZ')
      if (fino) { vano(k, s * (r - 2.3), 1, 0.06, 1.7, 2.1, { arco: true, hoja: ROJO, piedra: AMARILLO, vidrio: vidrio(rng, 0.7), marco: 0.2 }); ventana(k, s * (r - 2.3), piso + 0.95, 0.06, 1.2, 1.5, { marco: CREMA, vidrio: vidrio(rng, 0.6), reja: HIERRO }) }
      else k.caja('liso', s * (r - 2.3), 2, 0.1, 1.7, 2.1, 0.04, HUECO, 'Z').caja('liso', s * (r - 2.3), piso + 1.7, 0.1, 1.2, 1.5, 0.04, HUECO, 'Z')
    }
    k.tramo('liso', -1.9, 1.9, 2.85, 3.3, 0, 0.18, ROJO).caja('liso', 0, piso + 1.3, 0.1, 1, 2.3, 0.05, ROJO, 'Z')
    if (!fino) return
    balcon(k, 0, piso + 0.1, 0.1, 4.6, 1, 0.95, HIERRO, AMARILLO, 0.2)
    for (const [i, p] of [AZUL, AMARILLO, TELAS[7]].entries()) muneco(k, (i - 1) * 1.35, piso + 0.12, 0.6, p, i !== 0, i)
  })
  k.en(lado.x, 0, lado.z, lado.giro, () => {
    pared(k, lado.largo / 2, -1, alto, piso, [{ w: lado.largo, abajo: TURQUESA, arriba: OXIDO }], fino, rng)
    if (fino) for (let y = piso + 0.2; y < alto; y += 0.22) k.caja('liso', 0, y, 0.06, lado.largo, 0.1, 0.05, y % 1.4 < 0.7 ? OXIDO : CELESTE, 'ZYy')
  })
}

/** All in the frame of the site, whose origin is o. */
export function* casasFamosas(k: Kit, o: { x: number; z: number }, fino: boolean): Generator<void> {
  const rng = seeded(1959)
  const local = (pts: readonly P2[]) => pts.map(([x, z]): P2 => [x - o.x, z - o.z])
  esquina(k, local(PUNTA), 1, PINTURAS[0], 7.9, TECHO, (w) => frente(k, w, 8.3, 3.6, VERDE_O, ROJO, AZUL_L, AZUL_L, 'CAMINITO', fino), fino, rng)
  yield
  esquina(k, local(ROSADA), 1, PINTURAS[1], 7.2, OXIDO, (w) => frente(k, w, 7.6, 3.6, ROSA, TURQUESA, ROSA, ROSA, 'LA BOCA', fino), fino, rng)
  yield
  azul(k, local(MUNECOS), fino, rng)
  yield
}
