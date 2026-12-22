import type { Box } from '../cars/types'
import type { City } from '../city/city'
import type { FurniturePool, TreePool } from '../city/streets/catalog'
import { FOOT, boxesOf, trunkBox } from '../city/streets/footprint'
import type { Furniture } from '../city/streets/furniture'
import { plantBlockSide, plantPoles, sidesNear } from '../city/streets/placement'
import { tidySide } from '../city/streets/tidy'

const NOMBRES = Object.keys(FOOT) as Furniture[]
/** Smaller than any trunk: with a thick one the narrow street would discard trees that are there. */
const TRONCO = 0.2
const CAZUELA = 0.66
/** The same random draws as the real street, without creating any mesh. */
const muebles = { kind: Object.fromEntries(NOMBRES.map((n, i) => [n, i])) } as FurniturePool
const arboles = { tree: () => 0, tuft: 1, hedge: 2, trunk: (k: number) => (k ? 0 : TRONCO) } as unknown as TreePool
const pie = (k: number) => FOOT[NOMBRES[k]]

/** What is already planted on the sidewalk near a point: street lamps, posts, trees with their tree pit, bins. */
export function estorbosCerca(city: City, x: number, z: number, r: number): Box[] {
  const lados = city.blocksNear(x, z, r).flatMap((b) => sidesNear(city, b, x, z, r).map((i) => tidySide(city, b, plantBlockSide(city, b, i, muebles, arboles), muebles, arboles, pie)))
  const cosas = [...lados.flatMap((p) => p.things), ...city.edgesNear(x, z, r).flatMap((e) => plantPoles(city, e, muebles))]
  return [...cosas.flatMap((t) => boxesOf(t, pie(t.kind))), ...lados.flatMap((p) => p.trees.map((t) => trunkBox({ ...t, sx: 1 }, CAZUELA)))].filter((b) => Math.hypot(b.x - x, b.z - z) < r)
}
