import * as THREE from 'three'
import type { Block, City } from '../city'
import { hash } from './noise'
import { type Column, columnsOf } from './kerb'
import { type Outline, type Side, mainAxis, outlineOf } from './outline'
import { plazaFrame } from './plaza'

export const WALK_Y = 0.15
/** Inside a built block this fill stays under the backyards of src/city/buildings/shell.ts. */
const UNDER_YARD = 0.08
const KERB = 0.17
export const LAYER = { vereda: 1, cordon: 2, interior: 3, plaza: 4, predio: 5 } as const

class Strip {
  pos: number[] = []; nor: number[] = []; suelo: number[] = []; bal: number[] = []; idx: number[] = []
  get count() { return this.pos.length / 3 }
  vertex(x: number, y: number, z: number, n: readonly [number, number, number], suelo: readonly [number, number, number, number], bal: readonly [number, number, number, number]) {
    this.pos.push(x, y, z); this.nor.push(...n); this.suelo.push(...suelo); this.bal.push(...bal)
    return this.count - 1
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3))
    g.setAttribute('aSuelo', new THREE.Float32BufferAttribute(this.suelo, 4))
    g.setAttribute('aBal', new THREE.Float32BufferAttribute(this.bal, 4))
    g.setIndex(this.idx)
    return g
  }
}

const UP = [0, 1, 0] as const
/** `seed`: random integer plus the tile's rotation in turns of 6.4 rad. */
function emit(g: Strip, cols: Column[], side: Side, seed: number, ax: { x: number; z: number }) {
  const rows = 9
  const base = g.count
  for (const c of cols) {
    const h = WALK_Y - c.low * 0.125
    const at = (d: number, y: number, n: readonly [number, number, number], layer: number) => {
      const [x, z] = [c.x + c.nx * d, c.z + c.nz * d]
      g.vertex(x, y, z, n, [c.s, d, c.walk - d, layer], [x * ax.x + z * ax.z, -x * ax.z + z * ax.x, side.len, seed])
    }
    const [w, k] = [c.walk, LAYER.cordon]
    const out = [c.nx, 0, c.nz] as const
    const bevel = [c.nx * 0.7, 0.7, c.nz * 0.7] as const
    const back = Math.max(0.05, w - 1.35)
    at(0, WALK_Y, UP, LAYER.vereda); at(back, WALK_Y, UP, LAYER.vereda); at(w - KERB, h, UP, LAYER.vereda)
    at(w - KERB, h, UP, k); at(w - 0.03, h, UP, k)
    at(w - 0.03, h, bevel, k); at(w, h - 0.03, bevel, k)
    at(w, h - 0.03, out, k); at(w + 0.02, -0.06, out, k)
  }
  const strips = [[0, 1], [1, 2], [3, 4], [5, 6], [7, 8]]
  for (let i = 0; i + 1 < cols.length; i++) for (const [p, q] of strips) {
    const [a, b, c, d] = [base + i * rows + p, base + i * rows + q, base + (i + 1) * rows + p, base + (i + 1) * rows + q]
    g.idx.push(a, c, b, b, c, d)
  }
}

function fill(g: Strip, b: Block, o: Outline, ax: { x: number; z: number }) {
  const layer = b.kind === 1 ? LAYER.plaza : b.kind === 2 ? LAYER.predio : LAYER.interior
  const f = plazaFrame(b, o)
  const c = b.kind === 1 ? f : { cx: 0, cz: 0, hx: f.hx, hz: f.hz }
  const base = g.count
  const pts = o.ring.map((p) => new THREE.Vector2(p.x, p.z))
  for (const p of pts) {
    const [x, z] = [p.x - c.cx, p.y - c.cz]
    g.vertex(p.x, b.kind === 1 ? WALK_Y : UNDER_YARD, p.y, UP, [0, 0, 0, layer], [x * ax.x + z * ax.z, -x * ax.z + z * ax.x, c.hx, c.hz])
  }
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts, [])) {
    const flip = (pts[j].x - pts[i].x) * (pts[k].y - pts[i].y) - (pts[j].y - pts[i].y) * (pts[k].x - pts[i].x) > 0
    if (flip) g.idx.push(base + i, base + k, base + j)
    else g.idx.push(base + i, base + j, base + k)
  }
}

/** `bare`: no fill, someone else draws the inside. */
export function walkGeometry(city: City, b: Block, bare = false): THREE.BufferGeometry {
  const o = outlineOf(city, b)
  const ax = mainAxis(o)
  const g = new Strip()
  const turn = (((Math.atan2(ax.z, ax.x) + Math.PI * 2) % (Math.PI * 2)) / 6.4)
  o.sides.forEach((s, i) => emit(g, columnsOf(o, i), s, Math.floor(hash(b.id * 13 + i) * 64) + turn, ax))
  if (!bare) fill(g, b, o, ax)
  return g.geometry()
}
