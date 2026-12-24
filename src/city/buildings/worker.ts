import { FarBuilder } from './far'
import { STRIDE, planKit } from './kitplan'
import { Mesher, buffersOf } from './mesher'
import { type IsAvenue, type SourceBlock, planBlock } from './plan'
import { packSurfaces } from './pack'
import type { Answer, Ask } from './protocol'
import { crowns, rooftop } from './rooftop'
import { shell, yard } from './shell'
import { trims } from './trims'

const CELL = 160
const blocks = new Map<number, SourceBlock>()
const avenues = new Map<number, number[][]>()
const mesher = new Mesher()
const key = (i: number, j: number) => i * 4096 + j

/** Avenues in a grid: each segment is recorded in the cells it crosses. */
function indexAvenues(a: Float32Array) {
  for (let i = 0; i < a.length; i += 5) {
    const row = Array.from(a.subarray(i, i + 5))
    const n = Math.ceil(Math.hypot(row[2] - row[0], row[3] - row[1]) / 80) + 1
    const seen = new Set<number>()
    for (let s = 0; s <= n; s++) {
      const [x, z] = [row[0] + ((row[2] - row[0]) * s) / n, row[1] + ((row[3] - row[1]) * s) / n]
      for (const [u, v] of [[-40, -40], [40, -40], [-40, 40], [40, 40]]) seen.add(key(Math.floor((x + u) / CELL), Math.floor((z + v) / CELL)))
    }
    for (const k of seen) avenues.set(k, [...(avenues.get(k) ?? []), row])
  }
}
const isAvenue: IsAvenue = (x, z) => (avenues.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []).some(([ax, az, bx, bz, w]) => {
  const [ex, ez] = [bx - ax, bz - az]
  const t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)))
  return Math.hypot(x - ax - ex * t, z - az - ez * t) < w / 2 + 7
})

const send = (m: Answer, transfer: Transferable[]) => self.postMessage(m, { transfer })
const planOf = (id: number, full = true) => planBlock(blocks.get(id)!, isAvenue, full)

function nearBlock(id: number) {
  const p = planOf(id)
  mesher.reset()
  yard(mesher, p, true)
  for (const v of p.volumes) { shell(mesher, v, true); trims(mesher, v); rooftop(mesher, v) }
  crowns(mesher, p, true)
  const mesh = mesher.finish()
  const { kit, lights } = planKit(p)
  const lists = [...kit.lists].map(([t, l]): [typeof t, Float32Array] => [t, Float32Array.from(l)])
  if (lists.some(([, l]) => l.length % STRIDE)) throw new Error('Kit mal armado')
  send({ type: 'block', id, mesh, kit: lists, lights }, [...buffersOf(mesh), ...lists.map(([, l]) => l.buffer as ArrayBuffer)])
}
function midCell(a: Extract<Ask, { type: 'cell' }>) {
  mesher.reset()
  for (const id of a.ids) {
    const p = planOf(id)
    mesher.ox = p.cx - a.x
    mesher.oz = p.cz - a.z
    yard(mesher, p, false)
    for (const v of p.volumes) shell(mesher, v, false)
    crowns(mesher, p, false)
  }
  const mesh = mesher.finish()
  send({ type: 'cell', key: a.key, x: a.x, z: a.z, mesh }, buffersOf(mesh))
}
function farCell(a: Extract<Ask, { type: 'far' }>) {
  const f = new FarBuilder(a.x, a.z)
  const plans = a.ids.map((id) => planOf(id, false))
  for (const p of plans) f.add(p)
  for (const p of plans) f.addCoarse(p)
  for (const p of plans) f.addUltra(p)
  const data = f.finish()
  send({ type: 'far', key: a.key, x: a.x, z: a.z, data }, [data.pos.buffer, data.wall.buffer, data.roof.buffer] as ArrayBuffer[])
}

self.onmessage = ({ data }: MessageEvent<Ask>) => {
  if (data.type === 'init') { for (const b of data.blocks) blocks.set(b.id, b); indexAvenues(data.avenues) }
  else if (data.type === 'block') nearBlock(data.id)
  else if (data.type === 'cell') midCell(data)
  else if (data.type === 'far') farCell(data)
  else { const out = packSurfaces(data.images, data.art, data.size); send({ type: 'surfaces', size: data.size, data: out }, [out.buffer]) }
}
