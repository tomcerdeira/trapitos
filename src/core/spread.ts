const SLICE = 16 // ms
/** Lets the page work. A message comes back at once, but nested timers wait 4 ms each. */
const turn = () => new Promise<void>((r) => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); r() }; port2.postMessage(0) })

/** Runs long work in short pieces, so the page can draw and listen between them. */
export async function spread<T>(work: Generator<void, T>): Promise<T> {
  for (;;) {
    await turn()
    const end = performance.now() + SLICE
    while (performance.now() < end) { const r = work.next(); if (r.done) return r.value }
  }
}
/** Runs the same work in one go. */
export function atOnce<T>(work: Generator<void, T>): T {
  for (;;) { const r = work.next(); if (r.done) return r.value }
}
