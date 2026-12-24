import { SMALL } from './core/device'

/** Commit that holds the current `public/a`. Update it whenever a file in there changes. */
const COMMIT = '6c2fc2c873fdb24f2dc860ecbf33fc0ef61ac84a'
const WHOLE = ['barolo.glb', 'perro.glb', 'clips.glb', 'gente-clips.glb', 'city.bin']

const HOME = `${import.meta.env.BASE_URL}a/`
let source = import.meta.env.PROD ? `https://cdn.jsdelivr.net/gh/tomcerdeira/trapitos@${COMMIT}/public/a/` : HOME

export async function fromFiles<T>(file: string, load: (url: string) => Promise<T>): Promise<T> {
  const path = SMALL && !WHOLE.includes(file) ? `s/${file}` : file
  const from = source
  try { return await load(from + path) } catch (e) {
    if (from === HOME) throw e
    console.warn(`CDN failed for ${file}`, e)
    source = HOME
    return load(HOME + path)
  }
}
