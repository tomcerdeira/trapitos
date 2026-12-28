import type { Persona } from '../persona'

/** The browser keeps the picture of the finished character, so the next visits load no 3D. Change the number when the 3D look changes. */
const SHELF = 'trapito-1'
/** The database gives the keys back in another order. */
const place = (look: Persona): string => `/trapito?${new URLSearchParams(Object.entries(look).sort().map(([k, v]) => [k, String(v)]))}`
export const sameLook = (a: Persona | null, b: Persona | null): boolean => a === b || !!a && !!b && place(a) === place(b)

export async function findPicture(look: Persona): Promise<Blob | null> {
  try { return await (await (await caches.open(SHELF)).match(place(look)))?.blob() ?? null } catch { return null }
}

export async function keepPicture(look: Persona, picture: Blob): Promise<void> {
  try {
    await caches.delete(SHELF)
    await (await caches.open(SHELF)).put(place(look), new Response(picture))
  } catch (e) { console.warn('The next visit draws the trapito again', e) }
}
