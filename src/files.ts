import { SMALL } from './core/device'

/** Commit that holds the current `public/a`. Update it whenever a file in there changes. */
const COMMIT = '6c2fc2c873fdb24f2dc860ecbf33fc0ef61ac84a'
const WHOLE = ['barolo.glb', 'perro.glb', 'clips.glb', 'gente-clips.glb', 'city.bin']

const HOME = `${import.meta.env.BASE_URL}a/`
const CDN = import.meta.env.PROD ? `https://cdn.jsdelivr.net/gh/tomcerdeira/trapitos@${COMMIT}/public/a/` : HOME
let source = CDN

export async function fromFiles<T>(file: string, load: (url: string) => Promise<T>): Promise<T> {
  const path = SMALL && !WHOLE.includes(file) ? `s/${file}` : file
  if (source === HOME) return load(HOME + path)
  try { return await load(CDN + path).catch(() => load(CDN + path)) } catch (e) {
    console.warn(`CDN failed for ${file}`, e)
    const out = await load(HOME + path)
    source = HOME // only now: a cut line fails here too, and says nothing about the CDN
    return out
  }
}
