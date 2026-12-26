const SLICE = 8 // ms

/** Runs long work in short pieces, so the page can draw and listen between them. */
export async function spread<T>(work: Generator<void, T>): Promise<T> {
  for (;;) {
    await new Promise((r) => setTimeout(r))
    const end = performance.now() + SLICE
    while (performance.now() < end) { const r = work.next(); if (r.done) return r.value }
  }
}
/** Runs the same work in one go. */
export function atOnce<T>(work: Generator<void, T>): T {
  for (;;) { const r = work.next(); if (r.done) return r.value }
}
