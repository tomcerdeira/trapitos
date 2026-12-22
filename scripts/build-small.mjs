// Half-size textures for phones, in public/a/s. Meshes and clips stay byte for byte the same.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'

const DIR = 'public/a', OUT = `${DIR}/s`
/** Phones keep these at full size. */
const WHOLE = ['barolo.glb', 'perro.glb', 'clips.glb', 'gente-clips.glb']
mkdirSync(OUT, { recursive: true })

/** Color and alpha are scaled apart: the color under a transparent pixel is still used. */
async function half(bytes, quality) {
  const { width, height, hasAlpha } = await sharp(bytes).metadata()
  const size = [width >> 1, height >> 1]
  const rgb = await sharp(bytes).removeAlpha().resize(...size).raw().toBuffer()
  const image = sharp(rgb, { raw: { width: size[0], height: size[1], channels: 3 } })
  if (hasAlpha) image.joinChannel(await sharp(bytes).extractChannel(3).resize(...size).raw().toBuffer(), { raw: { width: size[0], height: size[1], channels: 1 } })
  return image.webp({ quality, alphaQuality: 90, exact: true }).toBuffer()
}

/** Swaps the images inside a glb and moves the rest of its binary along. */
async function halfGlb(b) {
  const jsonLength = b.readUInt32LE(12)
  const json = JSON.parse(b.subarray(20, 20 + jsonLength))
  const bin = b.subarray(28 + jsonLength)
  const images = new Set((json.images ?? []).map((i) => i.bufferView))
  const parts = []
  let length = 0
  for (const [i, view] of json.bufferViews.entries()) {
    const at = view.extensions?.EXT_meshopt_compression ?? view
    if (at.buffer !== 0) throw new Error(`View ${i} is outside the file`)
    let data = bin.subarray(at.byteOffset ?? 0, (at.byteOffset ?? 0) + at.byteLength)
    if (images.has(i)) data = await half(data, 82)
    Object.assign(at, { byteOffset: length, byteLength: data.length })
    parts.push(data, Buffer.alloc(-data.length & 3))
    length += data.length + (-data.length & 3)
  }
  json.buffers[0].byteLength = length
  let text = JSON.stringify(json)
  text += ' '.repeat(-Buffer.byteLength(text) & 3)
  const head = Buffer.alloc(20), mid = Buffer.alloc(8), jsonBytes = Buffer.from(text)
  head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + jsonBytes.length + length, 8)
  head.writeUInt32LE(jsonBytes.length, 12); head.write('JSON', 16)
  mid.writeUInt32LE(length, 0); mid.write('BIN\0', 4)
  return Buffer.concat([head, jsonBytes, mid, ...parts])
}

let before = 0, after = 0
for (const f of readdirSync(DIR).filter((f) => /\.(glb|webp)$/.test(f) && !WHOLE.includes(f)).sort()) {
  const b = readFileSync(`${DIR}/${f}`)
  const out = f.endsWith('.glb') ? await halfGlb(b) : await half(b, 82)
  writeFileSync(`${OUT}/${f}`, out)
  before += b.length; after += out.length
}
console.log(`${(before / 1e6).toFixed(1)} MB -> ${(after / 1e6).toFixed(1)} MB`)
