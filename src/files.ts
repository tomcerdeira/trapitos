import { SMALL } from './core/device'

/**
 * Commit that holds the current `public/a`. Update it whenever a file in there changes.
 * It must stay under 50 MB, because jsDelivr refuses bigger ones: it holds only `public/a`, not the whole repo.
 * No branch has it. The tag assets-cdn-2026-12-27 keeps it, so nobody may delete that tag.
 */
const COMMIT = '30ad269513f5aa9b941508ea4ea24505f31862c8'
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
