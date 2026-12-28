import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import sharp from 'sharp'

// The face of the trapito with no hair, beard or eyebrows. src/people/rasgos.ts paints the ones that the player chose.
// Reads public/a/trapito.glb and writes src/people/cara.webp.

await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
const texture = (await io.read('public/a/trapito.glb')).getRoot().listTextures().find((t) => /head_color/.test(t.getName()))
const S = 1024
const src = await sharp(texture.getImage()).resize(S, S).removeAlpha().raw().toBuffer()

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const inside = (u, v, [x, y, rx, ry]) => Math.hypot((u - x) / rx, (v - y) / ry) < 1
const mirror = ([x, ...rest]) => [[x, ...rest], [1 - x, ...rest]]
const EARS = mirror([0.248, 0.362, 0.036, 0.055])
const LIPS = [0.5, 0.404, 0.053, 0.0175]
const NOSTRILS = [0.5, 0.35, 0.045, 0.014]
const LIDS = mirror([0.432, 0.284, 0.042, 0.022])
const BEARD = [0.5, 0.455, 0.092, 0.103]
const BROWS = mirror([0.43, 0.251, 0.062, 0.022])
const MOUTH_AND_EYE = (u, v) => v > 0.585 && u < (v > 0.78 ? 0.188 : 0.197) && v > 0.585 + Math.max(0, u - 0.12) * 0.55 || (u < 0.2 || v < 0.77) && inside(u, v, [0.193, 0.717, 0.082, 0.088])

/** 1 where the picture shows skin or something else to keep, 0 where a hair must go. */
function kept(u, v, r, g, b) {
  if (MOUTH_AND_EYE(u, v)) return 1
  if (v > 0.69 || v < 0.125) return 0
  if (inside(u, v, LIPS) || inside(u, v, NOSTRILS) || LIDS.some((e) => inside(u, v, e)) || EARS.some((e) => inside(u, v, e))) return 1
  if (inside(u, v, BEARD) || BROWS.some((e) => inside(u, v, e)) && r < 150) return 0
  if (u < 0.045 || u > 0.955) return 0
  return r > 96 && r > g * 1.14 && g > b * 1.02 ? 1 : 0
}
let level = { n: S, c: new Float32Array(S * S * 3), w: new Float32Array(S * S) }
for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
  const i = y * S + x, [r, g, b] = src.subarray(i * 3, i * 3 + 3)
  level.w[i] = kept((x + 0.5) / S, (y + 0.5) / S, r, g, b)
}
// The edge of a hair is a mix of both, so the skin starts four pixels away from it.
const near = level.w.slice()
for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
  const [u, v] = [(x + 0.5) / S, (y + 0.5) / S]
  if (!near[y * S + x] || MOUTH_AND_EYE(u, v) || [LIPS, NOSTRILS, ...LIDS, ...EARS].some((e) => inside(u, v, e))) continue
  for (let dy = -4; dy <= 4; dy += 2) for (let dx = -4; dx <= 4; dx += 2) if (!near[Math.min(S - 1, Math.max(0, y + dy)) * S + Math.min(S - 1, Math.max(0, x + dx))]) level.w[y * S + x] = 0
}
/** The mouth, the eye and the lips keep their pixels, but no color leaves them. */
const lends = (x, y) => { const [u, v] = [(x + 0.5) / S, (y + 0.5) / S]; return !MOUTH_AND_EYE(u, v) && ![LIPS, NOSTRILS, ...LIDS, ...EARS].some((e) => inside(u, v, e)) }
const keep = level.w.slice()
for (let i = 0; i < S * S; i++) { level.w[i] *= lends(i % S, Math.floor(i / S)) ? 1 : 0; for (let k = 0; k < 3; k++) level.c[i * 3 + k] = src[i * 3 + k] * level.w[i] }

// Holes take the average color around them: down to one pixel, and back up.
const levels = [level]
while (level.n > 1) {
  const n = level.n / 2, next = { n, c: new Float32Array(n * n * 3), w: new Float32Array(n * n) }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let w = 0
    for (const j of [0, 1, level.n, level.n + 1]) { const i = y * 2 * level.n + x * 2 + j; w += level.w[i]; for (let k = 0; k < 3; k++) next.c[(y * n + x) * 3 + k] += level.c[i * 3 + k] }
    const full = Math.min(1, w)
    if (w) for (let k = 0; k < 3; k++) next.c[(y * n + x) * 3 + k] *= full / w
    next.w[y * n + x] = full
  }
  levels.push(level = next)
}
for (let l = levels.length - 2; l >= 0; l--) {
  const { n, c, w } = levels[l], up = levels[l + 1]
  const at = (x, y, k) => up.c[(Math.min(up.n - 1, Math.max(0, y)) * up.n + Math.min(up.n - 1, Math.max(0, x))) * 3 + k]
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, [fx, fy] = [(x - 0.5) / 2, (y - 0.5) / 2], [x0, y0] = [Math.floor(fx), Math.floor(fy)], [a, b] = [fx - x0, fy - y0]
    for (let k = 0; k < 3; k++) c[i * 3 + k] += (1 - w[i]) * ((at(x0, y0, k) * (1 - a) + at(x0 + 1, y0, k) * a) * (1 - b) + (at(x0, y0 + 1, k) * (1 - a) + at(x0 + 1, y0 + 1, k) * a) * b)
  }
}
const fill = levels[0].c
const soft = await sharp(Buffer.from(Float32Array.from(keep, (k) => k * 255).map(Math.round)), { raw: { width: S, height: S, channels: 1 } }).blur(2).raw().toBuffer({ resolveWithObject: true })
const skull = [152, 103, 68]
let seed = 7
const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const out = Buffer.alloc(S * S * 3)
for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
  const i = y * S + x, [u, v] = [(x + 0.5) / S, (y + 0.5) / S]
  const skinHere = lends(x, y), own = keep[i] ? soft.data[i * soft.info.channels] / 255 * (skinHere ? 1 - 0.8 * smooth(0.34, 0.42, v) * (1 - smooth(0.6, 0.66, v)) : 1) : 0, pore = 1 + (chance() - 0.5) * 0.07
  // The top of the head is another piece of the model. It takes one color, and the forehead turns into it.
  const top = MOUTH_AND_EYE(u, v) ? 0 : Math.max(smooth(0.66, 0.7, v), 1 - smooth(0.2, 0.27, v), smooth(0.14, 0.2, Math.abs(u - 0.5)) * (1 - smooth(0.3, 0.43, v)), smooth(0.29, 0.34, Math.abs(u - 0.5)) * (1 - smooth(0.42, 0.56, v))) * (EARS.some((e) => inside(u, v, e)) ? 0 : 1)
  // The shadow of the shaved beard is green and dark. This skin takes the warm color of the cheeks.
  const [r, g, b] = fill.subarray(i * 3, i * 3 + 3), light = (r + g * 2 + b) / (skull[0] + skull[1] * 2 + skull[2])
  const shaved = smooth(0.33, 0.44, v) * (1 - smooth(0.62, 0.68, v)), warm = 0.72 + 0.24 * Math.max(shaved, 1 - smooth(0.2, 0.27, v))
  for (let k = 0; k < 3; k++) fill[i * 3 + k] += (skull[k] * (light + (1 - light) * 0.7 * shaved) - fill[i * 3 + k]) * warm
  for (let k = 0; k < 3; k++) {
    const skin = fill[i * 3 + k] * (1 - top) + skull[k] * top
    out[i * 3 + k] = MOUTH_AND_EYE(u, v) ? src[i * 3 + k] : Math.min(255, (src[i * 3 + k] * own * (1 - top) + skin * (1 - own * (1 - top))) * (own > 0.9 ? 1 : pore))
  }
}
const { size } = await sharp(out, { raw: { width: S, height: S, channels: 3 } }).webp({ quality: 80, effort: 6 }).toFile('src/people/cara.webp')
console.log(`cara.webp ${Math.round(size / 1000)} KB`)
