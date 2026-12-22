import type { Block, City } from '../city'
import type { Answer, Ask } from './protocol'

const WORKERS = 2
/** Spreads the requests across separate processes: the frame never waits for geometry. */
export class Pool {
  private readonly workers: { w: Worker; busy: boolean }[]
  private readonly queue: { ask: Ask; transfer: Transferable[] }[] = []

  constructor(city: City, blocks: readonly Block[], onAnswer: (a: Answer) => void) {
    const wide = city.edges.filter((e) => e.width >= 23)
    const avenues = Float32Array.from(wide.flatMap((e) => [city.nodes[e.a].x, city.nodes[e.a].z, city.nodes[e.b].x, city.nodes[e.b].z, e.width]))
    const init: Ask = { type: 'init', avenues, blocks: blocks.map(({ id, kind, cx, cz, radius, pts }) => ({ id, kind, cx, cz, radius, pts })) }
    this.workers = Array.from({ length: WORKERS }, () => {
      const slot = { w: new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), busy: false }
      slot.w.onmessage = ({ data }: MessageEvent<Answer>) => { slot.busy = false; onAnswer(data); this.next() }
      slot.w.onerror = (e) => { throw new Error(`Falló el armado de edificios: ${e.message}`) }
      slot.w.postMessage(init)
      return slot
    })
  }
  /** Nearby blocks jump ahead of everything. */
  ask(ask: Ask, transfer: Transferable[] = []) {
    const urgent = ask.type === 'block' ? 2 : ask.type === 'far' ? 0 : 1
    const rank = (a: Ask) => (a.type === 'block' ? 2 : a.type === 'far' ? 0 : 1)
    const i = this.queue.findIndex((q) => rank(q.ask) < urgent)
    this.queue.splice(i < 0 ? this.queue.length : i, 0, { ask, transfer })
    this.next()
  }
  private next() {
    for (const slot of this.workers) {
      if (slot.busy) continue
      const job = this.queue.shift()
      if (!job) return
      slot.busy = true
      slot.w.postMessage(job.ask, job.transfer)
    }
  }
}
