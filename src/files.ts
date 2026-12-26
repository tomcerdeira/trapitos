import { SMALL } from './core/device'

/** Commit that holds the current `public/a`. Update it whenever a file in there changes. */
const COMMIT = '6c2fc2c873fdb24f2dc860ecbf33fc0ef61ac84a'
const WHOLE = ['barolo.glb', 'perro.glb', 'clips.glb', 'gente-clips.glb', 'city.bin']

const HOME = `${import.meta.env.BASE_URL}a/`
const CDN = import.meta.env.PROD ? `https://cdn.jsdelivr.net/gh/tomcerdeira/trapitos@${COMMIT}/public/a/` : HOME
let source = CDN
let lineWorks = false // our server gave a file, and the CDN none since

export async function fromFiles<T>(file: string, load: (url: string) => Promise<T>): Promise<T> {
  const path = SMALL && !WHOLE.includes(file) ? `s/${file}` : file
  if (source === HOME) return load(HOME + path)
  const worked = lineWorks
  try {
    const out = await load(CDN + path).catch(() => load(CDN + path))
    lineWorks = false
    return out
  } catch (e) {
    console.warn(`CDN failed for ${file}`, e)
    const out = await load(HOME + path)
    if (worked) source = HOME // a cut line also fails the CDN, so one failure is no proof
    lineWorks = true
    return out
  }
}
