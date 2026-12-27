import { type Rng, pick, seeded } from '../../rules'
import { type Kit, type P2, type Pintura, V, pintura } from './kit'
import { ACERO, HIERRO } from './paleta'

// Our own dock murals for the street wall. The real ones belong to their artists, so only the subject is the same: port, ships and workers.
const CIELOS = ['#c99a4e', '#b8743c', '#d0b27a', '#7f95a3'].map((c) => pintura(c, 0.95))
const AGUA = ['#2f5f7d', '#3a4f6b', '#4c7a80'].map((c) => pintura(c, 0.95))
const CASCO = ['#7a2f22', '#23364d', '#5b3a24', '#a8472a'].map((c) => pintura(c, 0.95))
const TIERRA = pintura('#5e4029', 0.95)
const CARBON = pintura('#2a221d', 0.95)
const CREMA = pintura('#e3cf9f', 0.95)
const SOL = pintura('#e5b13a', 0.95)
const ROPA = ['#8c3426', '#355a7c', '#b98a45', '#5c6b45', '#d2c29b'].map((c) => pintura(c, 0.95))
const PIELES = ['#a8694a', '#c48a63', '#7d4b33'].map((c) => pintura(c, 0.95))
const MARCO = pintura('#d9a21a', 0.8)
const GASTADO = ['#143a94', '#1a429a', '#0c2562'].map((c) => pintura(c, 0.95))
const TOLDO = pintura('#12357f', 0.85)
const [Y0, Y1] = [0.7, 4.05]

/** Flat shape on the wall, at height z over it. Corners go against the clock. */
const plano = (k: Kit, z: number, p: Pintura, a: P2, b: P2, c: P2, d: P2) => k.quad('liso', [a[0], a[1], z], [b[0], b[1], z], [c[0], c[1], z], [d[0], d[1], z], p)
const franja = (k: Kit, z: number, p: Pintura, a: P2, b: P2, g: number) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1])
  const [nx, ny] = [(-(b[1] - a[1]) / l) * g * 0.5, ((b[0] - a[0]) / l) * g * 0.5]
  plano(k, z, p, [a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny])
}

function obrero(k: Kit, x: number, y: number, e: number, rng: Rng) {
  const [ropa, piel, s] = [pick(rng, ROPA), pick(rng, PIELES), rng() < 0.5 ? -1 : 1]
  for (const q of [-1, 1]) franja(k, 0.125, CARBON, [x + q * 0.24 * e, y], [x + q * 0.1 * e, y + 0.85 * e], 0.24 * e)
  plano(k, 0.13, ropa, [x - 0.24 * e, y + 0.8 * e], [x + 0.24 * e, y + 0.8 * e], [x + 0.38 * e, y + 1.5 * e], [x - 0.38 * e, y + 1.5 * e])
  // One arm holds a sack on the shoulder, the other one hangs.
  franja(k, 0.135, piel, [x + s * 0.34 * e, y + 1.4 * e], [x + s * 0.52 * e, y + 1.85 * e], 0.15 * e)
  franja(k, 0.135, piel, [x - s * 0.34 * e, y + 1.42 * e], [x - s * 0.48 * e, y + 0.85 * e], 0.15 * e)
  plano(k, 0.14, CREMA, [x + s * 0.4 * e - 0.4 * e, y + 1.76 * e], [x + s * 0.4 * e + 0.4 * e, y + 1.68 * e], [x + s * 0.4 * e + 0.34 * e, y + 2.05 * e], [x + s * 0.4 * e - 0.34 * e, y + 2.1 * e])
  plano(k, 0.145, piel, [x - 0.12 * e, y + 1.5 * e], [x + 0.12 * e, y + 1.5 * e], [x + 0.14 * e, y + 1.82 * e], [x - 0.14 * e, y + 1.82 * e])
  plano(k, 0.15, TIERRA, [x - 0.2 * e, y + 1.78 * e], [x + 0.2 * e, y + 1.78 * e], [x + 0.13 * e, y + 1.92 * e], [x - 0.13 * e, y + 1.92 * e])
}

function barco(k: Kit, x: number, y: number, l: number, rng: Rng) {
  const casco = pick(rng, CASCO)
  plano(k, 0.105, casco, [x - l * 0.4, y], [x + l * 0.38, y], [x + l * 0.52, y + 0.85], [x - l * 0.5, y + 0.7])
  franja(k, 0.11, CREMA, [x - l * 0.47, y + 0.58], [x + l * 0.48, y + 0.7], 0.07)
  plano(k, 0.105, CREMA, [x - l * 0.3, y + 0.7], [x + l * 0.02, y + 0.74], [x + l * 0.02, y + 1.25], [x - l * 0.3, y + 1.25])
  plano(k, 0.105, casco, [x - l * 0.2, y + 1.25], [x - l * 0.08, y + 1.25], [x - l * 0.08, y + 1.85], [x - l * 0.2, y + 1.85])
  franja(k, 0.105, TIERRA, [x + l * 0.25, y + 0.75], [x + l * 0.25, y + 2.2], 0.07)
  franja(k, 0.105, TIERRA, [x + l * 0.25, y + 2.1], [x + l * 0.48, y + 0.85], 0.04)
}

function puente(k: Kit, w: number, y: number) {
  const x = w * 0.26
  for (const s of [-1, 1]) for (const d of [0, 0.3]) franja(k, 0.1, CARBON, [x + s * (0.85 + d), y], [x + s * (0.85 + d), y + 2.15], 0.08)
  for (const h of [1.7, 2.15]) franja(k, 0.1, CARBON, [x - 1.2, y + h], [x + 1.2, y + h], 0.09)
  for (let i = 0; i < 6; i++) franja(k, 0.1, CARBON, [x - 1.15 + i * 0.38, y + (i % 2 ? 2.15 : 1.7)], [x - 0.77 + i * 0.38, y + (i % 2 ? 1.7 : 2.15)], 0.05)
}

function grua(k: Kit, x: number, y: number) {
  for (const s of [-1, 1]) franja(k, 0.1, TIERRA, [x + s * 0.4, y], [x, y + 1.7], 0.1)
  franja(k, 0.1, TIERRA, [x - 0.5, y + 1.45], [x + 1.4, y + 2.25], 0.12)
  franja(k, 0.1, CARBON, [x + 1.35, y + 1.2], [x + 1.35, y + 2.2], 0.03)
  plano(k, 0.1, SOL, [x + 1.1, y + 0.85], [x + 1.6, y + 0.85], [x + 1.6, y + 1.2], [x + 1.1, y + 1.2])
}

/** One painted panel between two pillars. From far away only its big color blocks. */
export function mural(k: Kit, w: number, i: number, fino: boolean): void {
  const rng = seeded(1905 + i * 37)
  const r = w / 2
  const agua = Y0 + 0.95 + rng() * 0.4
  const [cielo, mar] = [pick(rng, CIELOS), pick(rng, AGUA)]
  if (!fino) { plano(k, 0.1, cielo, [-r, agua], [r, agua], [r, Y1], [-r, Y1]); plano(k, 0.1, mar, [-r, Y0], [r, Y0], [r, agua], [-r, agua]); return }
  k.tramo('liso', -r - 0.08, r + 0.08, Y0 - 0.08, Y1 + 0.08, 0, 0.07, MARCO)
  plano(k, 0.08, cielo, [-r, agua], [r, agua], [r, Y1], [-r, Y1])
  plano(k, 0.08, mar, [-r, Y0], [r, Y0], [r, agua], [-r, agua])
  // Wide rays of light behind the ships.
  for (let j = 0; j < 4; j++) { const x = -r + (w * (j + 0.2)) / 4; plano(k, 0.085, j % 2 ? CREMA : SOL, [x, agua], [x + w * 0.05, agua], [x + w * 0.12, Y1], [x + w * 0.02, Y1]) }
  if (i % 2) puente(k, w, agua)
  else grua(k, w * 0.18, agua)
  barco(k, -w * 0.18, agua - 0.35, Math.min(3.4, w * 0.55), rng)
  for (let j = 0; j < 5; j++) franja(k, 0.115, CREMA, [-r + 0.2 + rng() * (w - 1.4), Y0 + 0.3 + rng() * 0.5], [-r + 0.9 + rng() * (w - 1.4), Y0 + 0.3 + rng() * 0.5], 0.04)
  const n = Math.max(2, Math.floor(w / 1.7))
  for (let j = 0; j < n; j++) obrero(k, -r + (w * (j + 0.5)) / n + (rng() - 0.5) * 0.3, Y0 + 0.02, 0.95 + rng() * 0.25, rng)
}

/** What years of use leave on the wall: patches of paint, air conditioners and cables. l is the full width of the bay. */
export function desgaste(k: Kit, l: number, i: number): void {
  const rng = seeded(1940 + i)
  for (let j = 0; j < 4; j++) {
    const [x, y, a, h] = [(rng() - 0.5) * (l - 2.6), 5.2 + rng() * 6.6, 0.5 + rng() * 1.2, 0.3 + rng() * 0.8]
    plano(k, 0.015, pick(rng, GASTADO), [x - a / 2, y], [x + a / 2, y + 0.1], [x + a * 0.4, y + h], [x - a * 0.45, y + h * 0.9])
  }
  for (let j = 0; j < 2; j++) if (rng() < 0.7) {
    const [x, y] = [(rng() - 0.5) * (l - 2.6), j ? 8.55 : 5.2]
    k.caja('liso', x, y, 0.32, 0.85, 0.6, 0.42, ACERO).torno('liso', [[0.22, 0], [0.22, 0.02], [0.001, 0.02]], x, y - 0.32, 0.32, HIERRO, 6)
    for (let q = 0; q < 4; q++) k.caja('liso', x - 0.1, y - 0.18 + q * 0.12, 0.54, 0.5, 0.05, 0.02, HIERRO, 'Z')
    k.barra('liso', V(x + 0.38, y - 0.3, 0.06), V(x + 0.38, y - 2, 0.06), 0.03, HIERRO)
  }
  for (const [y, cae] of [[7.5, 0.35], [8.8, 0.2]]) for (let j = 0; j < 6; j++) {
    const at = (q: number) => V(-l / 2 + (l * q) / 6, y - Math.sin((q / 6) * Math.PI) * cae, 0.95)
    k.barra('liso', at(j), at(j + 1), 0.03, HIERRO)
  }
}

/** Long blue awning over the doors, all along the street. */
export function toldo(k: Kit, l: number): void {
  k.tramo('liso', -l / 2 - 0.15, l / 2 + 0.15, 4.45, 4.75, 0, 1.75, TOLDO)
}
