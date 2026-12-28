import type { Persona } from '../persona'

/** Change the number when the 3D character changes, or players keep the old picture. */
const CACHE_NAME = 'trapito-1'
/** Sorted, because the database gives the keys back in another order. */
const pictureUrl = (look: Persona): string => `/trapito?${new URLSearchParams(Object.entries(look).sort().map(([k, v]) => [k, String(v)]))}`
export const sameLook = (a: Persona | null, b: Persona | null): boolean => a === b || !!a && !!b && pictureUrl(a) === pictureUrl(b)

export async function findPicture(look: Persona): Promise<Blob | null> {
  try { return await (await (await caches.open(CACHE_NAME)).match(pictureUrl(look)))?.blob() ?? null } catch { return null }
}

export async function keepPicture(look: Persona, picture: Blob): Promise<void> {
  try {
    await caches.delete(CACHE_NAME)
    await (await caches.open(CACHE_NAME)).put(pictureUrl(look), new Response(picture))
  } catch (e) { console.warn('The next visit draws the trapito again', e) }
}
