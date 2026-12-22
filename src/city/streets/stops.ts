import type * as THREE from 'three'
import type { Sheet } from './signAtlas'
import { type Finish, GLOW, box, join, lathe, pipe, plate, post } from './shape'

// Kiosco de diarios y refugio de colectivo. El origen está en el piso; +z mira a la calzada.

const GREEN: Finish = { color: '#174a32', rough: 0.4, metal: 0.15 }
const LEAF: Finish = { color: '#236b48', rough: 0.45, metal: 0.1 }
const GOLD: Finish = { color: '#b08a3c', rough: 0.35, metal: 0.7 }
const INSIDE: Finish = { color: '#2b2f2a', rough: 0.9 }
const TUBE: Finish = { color: '#fff3d8', rough: 0.4, glow: GLOW.warm }
const STEEL: Finish = { color: '#3a4045', rough: 0.35, metal: 0.6 }
const DARK: Finish = { color: '#1d2023', rough: 0.45, metal: 0.4 }
const SATIN: Finish = { color: '#a9b0b3', rough: 0.35, metal: 0.75 }
const FRIT: Finish = { color: '#cfd8d8', rough: 0.25 }
const YELLOW: Finish = { color: '#e8b400', rough: 0.45 }
const art = (sheet: Sheet, glow: number = GLOW.none): Finish => ({ color: '#ffffff', art: sheet, rough: 0.5, glow })

type Part = THREE.BufferGeometry
const [W, D, H] = [2.6, 1.3, 2.28]

/** Afiche con marco dorado. `turn` lo gira alrededor de y. */
function framed(sheet: Sheet, x: number, z: number, turn: number, w: number, h: number): Part[] {
  const [s, c] = [Math.sin(turn), Math.cos(turn)]
  const on = (u: number, y: number, out: number): [number, number, number] => [x + u * c + out * s, y, z - u * s + out * c]
  const y = 0.42 + h / 2
  return [
    plate(w, h, on(0, y, 0.022), art(sheet), [0, turn, 0]),
    ...[-1, 1].map((k) => box([0.045, h + 0.09, 0.05], on((k * (w + 0.045)) / 2, y, 0.015), GOLD, [0, turn, 0])),
    ...[-1, 1].map((k) => box([w + 0.09, 0.045, 0.05], on(0, y + (k * (h + 0.045)) / 2, 0.015), GOLD, [0, turn, 0])),
  ]
}
/** Techo de chapa abovedado con cresta y remates. */
function vault(): Part[] {
  const ribs = 9
  const arch = Array.from({ length: ribs + 1 }, (_, i) => { const a = (i / ribs) * Math.PI; return { z: Math.cos(a) * (D / 2 + 0.2), y: H + 0.24 + Math.sin(a) * 0.36 } })
  const shell = arch.slice(1).map((p, i) => { const q = arch[i]; return box([W + 0.36, 0.03, Math.hypot(p.z - q.z, p.y - q.y) + 0.02], [0, (p.y + q.y) / 2, (p.z + q.z) / 2], LEAF, [Math.atan2(q.y - p.y, p.z - q.z), 0, 0]) })
  const seams = [-1.2, -0.6, 0, 0.6, 1.2].map((x) => pipe(arch.map((p) => [x, p.y + 0.02, p.z] as const), 0.016, GREEN, 4, 9))
  const ends = [-1, 1].flatMap((k) => arch.slice(1, -1).map((p, i) => box([0.03, p.y - H - 0.2, (D + 0.4) / ribs + 0.12], [k * (W / 2 + 0.15), (p.y + H + 0.2) / 2, p.z + (i % 2) * 0.001], GREEN)))
  const crest = Array.from({ length: 13 }, (_, i) => lathe([[0.02, 0], [0.035, 0.05], [0.012, 0.1], [0, 0.15]], [-1.32 + i * 0.22, H + 0.61, 0], GOLD, 5))
  return [...shell, ...seams, ...ends, ...crest]
}
/** Las tres repisas inclinadas y las pilas de diarios, hacia la pared. */
function wares(): Part[] {
  const shelves = [0, 1, 2].flatMap((i) => [plate(W - 0.3, 0.46, [0, 1.24 + i * 0.36, 0.02 + i * 0.13], art(i === 1 ? 'diarios' : 'revistas'), [0.42, Math.PI, 0]), box([W - 0.24, 0.025, 0.05], [0, 1.03 + i * 0.36, -0.1 + i * 0.13], SATIN)])
  const piles = [-0.95, -0.55, -0.12, 0.35, 0.8].flatMap((x, i) => { const h = 0.05 + ((i * 7) % 5) * 0.025; return [box([0.34, h, 0.27], [x, 0.93 + h / 2, -0.42], { color: '#d9d4c5', rough: 0.95 }, [0, (i - 2) * 0.05, 0]), plate(0.33, 0.26, [x, 0.935 + h, -0.42], art('diarios'), [-Math.PI / 2, 0, (i - 2) * 0.05])] })
  const strings = [-0.8, -0.27, 0.27, 0.8].map((x) => plate(0.42, 0.36, [x, 2.02, -D / 2 + 0.05], art('revistas'), [0, Math.PI, 0]))
  return [box([W - 0.1, 0.9, 0.5], [0, 0.47, -0.36], GREEN), box([W - 0.04, 0.04, 0.6], [0, 0.92, -0.38], SATIN), ...shelves, ...piles, ...strings, box([W - 0.4, 0.05, 0.06], [0, 2.22, -0.35], TUBE)]
}
/** Hojas de la puerta abiertas, llenas de revistas. */
const wings = (): Part[] => [-1, 1].flatMap((k) => {
  const [x, z, turn] = [k * (W / 2 + 0.24), -D / 2 - 0.2, k * 0.95]
  const [ox, oz] = [Math.sin(turn) * 0.03, Math.cos(turn) * 0.03]
  return [box([0.62, 1.95, 0.05], [x, 1.13, z], GREEN, [0, turn, 0]), plate(0.5, 0.9, [x + ox, 1.45, z + oz], art(k > 0 ? 'afiche2' : 'afiche1'), [0, turn, 0]), plate(0.54, 1.75, [x - ox, 1.16, z - oz], art(k > 0 ? 'revistas' : 'diarios'), [0, Math.PI + turn, 0])]
})
export function newsstand(): Part[] {
  const posts = [-1, 1].flatMap((x) => [-1, 1].flatMap((z) => [post(0.06, 0.06, H, [x * (W / 2 - 0.02), 0.1, z * (D / 2 - 0.02)], GREEN, 8), lathe([[0.09, 0], [0.09, 0.05], [0.065, 0.1]], [x * (W / 2 - 0.02), H - 0.02, z * (D / 2 - 0.02)], GOLD, 8)]))
  const bands = ([[W + 0.3, 0, D / 2 + 0.17, 0], [W + 0.3, 0, -D / 2 - 0.17, Math.PI], [D + 0.34, W / 2 + 0.17, 0, Math.PI / 2], [D + 0.34, -W / 2 - 0.17, 0, -Math.PI / 2]] as const)
    .map(([w, x, z, turn]) => plate(w - 0.2, 0.2, [x + Math.sin(turn) * 0.012, H + 0.12, z + Math.cos(turn) * 0.012], art('toldo', GLOW.backlit), [0, turn, 0]))
  const full = join([
    box([W + 0.1, 0.12, D + 0.1], [0, 0.06, 0], DARK), box([W, H - 0.1, 0.05], [0, H / 2 + 0.05, D / 2 - 0.03], GREEN), box([W - 0.1, H - 0.2, 0.02], [0, H / 2, 0.3], INSIDE),
    ...[-1, 1].map((k) => box([0.05, H - 0.1, D], [k * (W / 2 - 0.03), H / 2 + 0.05, 0], GREEN)), box([W + 0.34, 0.26, D + 0.34], [0, H + 0.12, 0], GREEN), box([W + 0.42, 0.035, D + 0.42], [0, H + 0.26, 0], GOLD),
    ...posts, ...bands, ...vault(), ...wares(), ...wings(),
    ...framed('afiche1', -0.82, D / 2, 0, 0.72, 1.5), ...framed('afiche3', 0, D / 2, 0, 0.72, 1.5), ...framed('afiche2', 0.82, D / 2, 0, 0.72, 1.5),
    ...framed('afiche3', W / 2, 0.05, Math.PI / 2, 0.8, 1.5), ...framed('afiche2', -W / 2, 0.05, -Math.PI / 2, 0.8, 1.5),
  ])
  const far = join([box([W, H, D], [0, H / 2, 0], GREEN), box([W + 0.34, 0.28, D + 0.34], [0, H + 0.13, 0], GREEN), box([W + 0.3, 0.26, D * 0.7], [0, H + 0.4, 0], LEAF), plate(W - 0.3, 1.5, [0, 1.17, D / 2 + 0.02], art('afiche1'))])
  return [full, far]
}

const BACK = -0.66
/** Cartel luminoso de dos caras, de punta a la vereda. */
function lightbox(x: number): Part[] {
  const face = (a: Sheet, k: 1 | -1) => plate(1.14, 1.72, [x + k * 0.098, 1.3, 0.02], art(a, GLOW.backlit), [0, (k * Math.PI) / 2, 0])
  return [
    box([0.18, 1.95, 1.34], [x, 1.3, 0.02], DARK), face('afiche1', 1), face('afiche2', -1),
    ...[-0.5, 0.54].map((z) => box([0.1, 0.34, 0.1], [x, 0.17, z], STEEL)), ...[0.39, 2.21].map((y) => box([0.205, 0.05, 1.36], [x, y, 0.02], SATIN)),
  ]
}
function seat(): Part[] {
  const slats = [-0.15, -0.05, 0.05, 0.15].map((z) => box([2.3, 0.03, 0.08], [-0.45, 0.47, BACK + 0.3 + z], SATIN))
  const arms = [-1.55, -0.45, 0.65].map((x) => pipe([[x, 0.46, BACK + 0.1], [x, 0.7, BACK + 0.14], [x, 0.7, BACK + 0.44], [x, 0.46, BACK + 0.47]], 0.016, STEEL, 5, 8))
  return [...slats, ...arms, ...[-1.3, 0.4].flatMap((x) => [box([0.05, 0.46, 0.3], [x, 0.23, BACK + 0.3], STEEL), box([0.14, 0.02, 0.4], [x, 0.01, BACK + 0.3], STEEL)])]
}
/** El vidrio limpio no se ve: se lo lee por el marco, la franja esmerilada y los herrajes. */
function glazing(): Part[] {
  const panes = [-1.9, -0.72, 0.46, 1.64]
  const frit = Array.from({ length: 9 }, (_, i) => box([3.5, 0.012 + 0.0045 * (8 - Math.abs(i - 4) * 2), 0.008], [-0.13, 1.02 + i * 0.05, BACK], FRIT))
  return [
    ...panes.map((x) => box([0.05, 2.42, 0.06], [x, 1.21, BACK], STEEL)), ...[0.3, 2.2].map((y) => box([3.56, 0.045, 0.05], [-0.13, y, BACK], STEEL)), ...frit,
    ...panes.slice(1, -1).flatMap((x) => [0.6, 1.7].map((y) => post(0.03, 0.03, 0.03, [x, y, BACK + 0.03], SATIN, 8, [Math.PI / 2, 0, 0]))),
    box([0.7, 0.95, 0.04], [1.05, 1.62, BACK + 0.03], DARK), plate(0.62, 0.87, [1.05, 1.62, BACK + 0.055], art('parada', GLOW.backlit)),
  ]
}
/** Techo volado: más fino hacia la calle, con canto amarillo. */
function canopy(): Part[] {
  return [
    box([4.3, 0.07, 1.66], [0, 2.56, 0.02], STEEL, [-0.05, 0, 0]), box([4.36, 0.13, 0.05], [0, 2.6, 0.86], DARK), box([4.36, 0.035, 0.055], [0, 2.68, 0.86], YELLOW), box([4.36, 0.16, 0.06], [0, 2.5, -0.82], DARK),
    ...[-1, 1].map((k) => box([0.05, 0.13, 1.7], [k * 2.16, 2.56, 0.02], DARK)), ...[-1.9, 1.64].map((x) => pipe([[x, 2.1, BACK], [x, 2.42, BACK + 0.12], [x, 2.53, BACK + 0.6], [x, 2.57, 0.7]], 0.03, STEEL, 6, 8)),
    ...[-0.95, 0.75].map((x) => box([1.3, 0.025, 0.09], [x, 2.5, -0.1], { color: '#f4f7fa', rough: 0.4, glow: GLOW.white })),
    ...[-1.2, 0, 1.2].map((x) => box([0.02, 0.015, 1.6], [x, 2.604, 0.02], DARK, [-0.05, 0, 0])),
  ]
}
/** Tótem con las líneas, de cara a los dos sentidos. */
const totem = (x: number, z: number): Part[] => [
  post(0.045, 0.045, 3.05, [x, 0, z], STEEL, 10), box([0.05, 1.06, 0.52], [x, 2.42, z + 0.3], DARK), box([0.056, 0.06, 0.52], [x, 2.98, z + 0.3], YELLOW),
  ...([1, -1] as const).map((k) => plate(0.47, 0.94, [x + k * 0.029, 2.4, z + 0.3], art('parada', GLOW.backlit), [0, (k * Math.PI) / 2, 0])),
]
export function shelter(): Part[] {
  const full = join([...glazing(), ...canopy(), ...seat(), ...lightbox(2.02), ...totem(-2.5, 0.2)])
  const far = join([box([4.3, 0.14, 1.66], [0, 2.57, 0.02], DARK), box([0.18, 2, 1.34], [2.02, 1.25, 0.02], DARK), plate(1.14, 1.72, [2.12, 1.3, 0.02], art('afiche1', GLOW.backlit), [0, Math.PI / 2, 0]), plate(1.14, 1.72, [1.92, 1.3, 0.02], art('afiche2', GLOW.backlit), [0, -Math.PI / 2, 0]), ...[-1.9, -0.72, 0.46].map((x) => box([0.06, 2.4, 0.06], [x, 1.2, BACK], STEEL)), box([2.3, 0.04, 0.38], [-0.45, 0.47, BACK + 0.3], SATIN)])
  return [full, far]
}
