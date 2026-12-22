import { type Block, type City } from '../city/city'
import { inside } from '../city/buildings/geom'
import { type BlockPlan, planBlock } from '../city/buildings/plan'

const AVENUE = 23
const plans = new Map<number, BlockPlan>()

/** Height of the tallest roof within `margin` meters of the point. `open`: block of a famous place, which has no ordinary buildings. */
export function roofAt(city: City, x: number, z: number, margin: number, open: ReadonlySet<number>): number {
  let top = 0
  for (const b of city.blocksNear(x, z, margin)) {
    if (b.kind === 1 || open.has(b.id) || city.toBlock(b, x, z).dist > margin) continue
    const p = planOf(city, b)
    for (const v of p.volumes) {
      if (v.top <= top) continue
      const near = [[0, 0], [margin, 0], [-margin, 0], [0, margin], [0, -margin]].some(([dx, dz]) => inside(v.poly, x + dx - p.cx, z + dz - p.cz))
      if (near) top = v.top + v.parapet
    }
  }
  return top
}

function planOf(city: City, b: Block): BlockPlan {
  let p = plans.get(b.id)
  if (!p) plans.set(b.id, (p = planBlock(b, (x, z) => city.edgesNear(x, z, 40).some((e) => e.width >= AVENUE && city.onEdge(e, x, z).dist < e.width / 2 + 7))))
  return p
}
