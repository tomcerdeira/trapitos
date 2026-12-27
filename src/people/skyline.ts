import { type Block, type City } from '../city/city'
import { inside } from '../city/buildings/geom'
import { type BlockPlan, planBlock } from '../city/buildings/plan'

const AVENUE = 23
const plans = new Map<number, BlockPlan>()

export function roofAt(city: City, x: number, z: number, margin: number, open: ReadonlySet<number>, enough = Infinity): number {
  let top = 0
  for (const b of city.blocksNear(x, z, margin)) {
    if (b.kind === 1 || open.has(b.id) || city.toBlock(b, x, z).dist > margin) continue
    const p = planOf(city, b)
    for (const v of p.volumes) {
      if (v.top <= top) continue
      const px = x - p.cx, pz = z - p.cz
      const near = inside(v.poly, px, pz) || inside(v.poly, px + margin, pz) || inside(v.poly, px - margin, pz) || inside(v.poly, px, pz + margin) || inside(v.poly, px, pz - margin)
      if (near) top = v.top + v.parapet
      if (top > enough) return top
    }
  }
  return top
}

function planOf(city: City, b: Block): BlockPlan {
  let p = plans.get(b.id)
  if (!p) plans.set(b.id, (p = planBlock(b, (x, z) => city.edgesNear(x, z, 40).some((e) => e.width >= AVENUE && city.onEdge(e, x, z).dist < e.width / 2 + 7))))
  return p
}
