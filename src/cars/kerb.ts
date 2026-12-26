import type { City, Edge } from '../city/city'
import { type Slot, slotsOf } from '../city/slots'
import { seeded } from '../rules'
import { Auto } from './auto'
import { type Catalog, tintFor } from './catalog'
import { dirtAt, keyAt, planAt } from './flota'
import type { KerbFrame } from './parking'
import type { Box } from './types'

const FILL = 0.7
const REACH = 225
const DROP = 265
const CELL = 24
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0 }
const cellOf = (x: number, z: number) => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL)

export function kerbOf(slot: Slot, edge: Edge): KerbFrame {
  const kerb = slot.side < 0 && edge.oneWay ? -1 : 1
  const [fx, fz] = [Math.sin(slot.heading), Math.cos(slot.heading)]
  return { x: slot.x - fz * 1.25 * kerb, z: slot.z + fx * 1.25 * kerb, heading: slot.heading, kerb }
}

export class Kerb {
  readonly parked = new Set<Auto>()
  private bySlot = new Map<string, Auto>()
  private grid = new Map<number, Auto[]>()
  private loaded = new Map<number, Auto[]>()
  private freed = new Set<string>()
  private kept = new Set<Auto>()
  private at = { x: Infinity, z: Infinity }
  private queue: Edge[] = []
  changed = true

  constructor(private city: City, private catalog: Catalog) {}

  get(slotId: string): Auto | null { return this.bySlot.get(slotId) ?? null }
  /** Loads the street of the slot first if it is far. */
  fetch(slotId: string): Auto | null {
    const e = this.city.edges[parseInt(slotId)]
    if (e && !this.loaded.has(e.id)) { this.queue = this.queue.filter((q) => q !== e); this.load(e) }
    return this.get(slotId)
  }

  add(a: Auto, keep: boolean) {
    this.parked.add(a)
    if (a.slot) this.bySlot.set(a.slot.id, a)
    if (keep) { this.kept.add(a); if (a.slot) this.freed.add(a.slot.id) }
    const k = cellOf(a.x, a.z)
    const l = this.grid.get(k)
    if (l) l.push(a)
    else this.grid.set(k, [a])
    this.changed = true
  }
  remove(a: Auto, forget = false) {
    if (!this.parked.delete(a)) return
    this.kept.delete(a)
    if (a.slot) { this.bySlot.delete(a.slot.id); if (!forget) this.freed.add(a.slot.id) }
    const l = this.grid.get(cellOf(a.x, a.z))
    if (l) l.splice(l.indexOf(a), 1)
    this.changed = true
  }
  take(slot: Slot) {
    const a = this.fill(slot, this.city.edges[slot.edge], true)
    if (!a) return
    this.add(a, false)
    this.loaded.get(slot.edge)?.push(a)
  }
  free(slot: Slot) { this.freed.add(slot.id) }
  reset(e: Edge) {
    for (const a of [...this.parked]) if (a.slot?.edge === e.id || (this.kept.has(a) && this.city.onEdge(e, a.x, a.z).dist < 15)) this.remove(a, true)
    for (const s of slotsOf(this.city, e)) this.freed.delete(s.id)
    this.queue = this.queue.filter((q) => q !== e)
    this.load(e)
  }

  near(x: number, z: number, r: number): Auto[] {
    const out: Auto[] = []
    const n = r + 4
    for (let i = Math.floor((x - n) / CELL); i <= Math.floor((x + n) / CELL); i++) for (let j = Math.floor((z - n) / CELL); j <= Math.floor((z + n) / CELL); j++) {
      for (const a of this.grid.get(i * 65536 + j) ?? []) if (Math.hypot(a.x - x, a.z - z) < n) out.push(a)
    }
    return out
  }
  boxes(x: number, z: number, r: number): Box[] { return this.near(x, z, r).map((a) => a.box()) }

  stream(x: number, z: number, all: boolean) {
    if (Math.hypot(x - this.at.x, z - this.at.z) > 14) {
      this.at = { x, z }
      this.queue = this.city.edgesNear(x, z, REACH).filter((e) => !this.loaded.has(e.id)).sort((p, q) => this.city.onEdge(p, x, z).dist - this.city.onEdge(q, x, z).dist)
      for (const id of [...this.loaded.keys()]) if (this.city.onEdge(this.city.edges[id], x, z).dist > DROP) this.unload(id)
    }
    for (let n = all ? 1e9 : 1; n > 0 && this.queue.length; n--) this.load(this.queue.shift()!)
  }
  private load(e: Edge) {
    const list = slotsOf(this.city, e).flatMap((s) => { const a = this.fill(s, e); return a ? [a] : [] })
    for (const a of list) this.add(a, false)
    this.loaded.set(e.id, list)
  }
  private unload(id: number) {
    for (const a of this.loaded.get(id)!) if (this.parked.has(a) && !this.kept.has(a)) this.remove(a, true)
    this.loaded.delete(id)
  }
  private fill(slot: Slot, e: Edge, always = false): Auto | null {
    const rng = seeded(hash(slot.id))
    if (this.bySlot.has(slot.id) || (!always && (rng() > FILL || this.freed.has(slot.id)))) return null
    let plan = planAt(rng, slot, 3)
    if (plan.spec.kind === 'flete' && rng() < 0.65) plan = planAt(rng, slot, 0)
    const key = keyAt(plan, rng, slot)
    const a = new Auto(plan, key, this.catalog.get(key)!.dims)
    a.tint.splice(0, 3, ...tintFor(key, plan.color))
    a.dirt = dirtAt(rng, slot)
    a.state = 'estacionado'
    a.slot = slot
    const f = kerbOf(slot, e)
    const [fx, fz] = [Math.sin(slot.heading), Math.cos(slot.heading)]
    const along = (rng() - 0.5) * Math.max(0, 6 - a.dims.len) * 0.55
    const w = a.dims.width / 2 + 0.12 + rng() * 0.22
    a.place(f.x + fx * along + fz * w * f.kerb, f.z + fz * along - fx * w * f.kerb, slot.heading + (rng() - 0.5) * 0.035)
    return a
  }
}
