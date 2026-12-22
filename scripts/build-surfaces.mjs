// Materiales escaneados (Poly Haven), árboles, cielo y manzanas reales de CABA.
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'

const RAW = 'assets-raw/poly'
// gris: se guarda sin color para teñirlo por edificio
const SURFACES = {
  asphalt: ['asphalt_02'], cobble: ['cobblestone_floor_08'], tiles: ['concrete_tiles_02'], plaster: ['grey_plaster_02', true], worn: ['damaged_plaster', true],
  chapa: ['corrugated_iron_02', true], brick: ['brick_wall_10'], concrete: ['concrete_pavement', true], panel: ['concrete_tile_facade', true], grass: ['aerial_grass_rock'],
}
await Promise.all(Object.entries(SURFACES).map(async ([k, [src, grey]]) => {
  let d = sharp(`${RAW}/${src}_Diffuse.jpg`).resize(1024, 1024)
  if (grey) {
    const { channels } = await sharp(`${RAW}/${src}_Diffuse.jpg`).greyscale().stats()
    const k = Math.min(205 / channels[0].mean, 26 / channels[0].stdev) // contraste parejo: manchas suaves
    d = d.greyscale().linear(k, 205 - k * channels[0].mean)
  }
  await d.webp({ quality: 80 }).toFile(`public/a/${k}_d.webp`)
  await sharp(`${RAW}/${src}_nor_gl.jpg`).resize(1024, 1024).webp({ quality: 82 }).toFile(`public/a/${k}_n.webp`)
  if (existsSync(`${RAW}/${src}_Rough.jpg`)) await sharp(`${RAW}/${src}_Rough.jpg`).resize(512, 512).greyscale().webp({ quality: 75 }).toFile(`public/a/${k}_r.webp`)
}))
// Árboles: la copa verde se realza; 'jaca' es la misma copa en flor.
await Promise.all([['tree0', 0, false], ['tree1', 1, false], ['tree2', 2, false], ['jaca0', 0, true], ['jaca1', 1, true]].map(async ([out, i, bloom]) => {
  const { data, info } = await sharp(`assets-raw/conv/tree${i}.png`).resize(1024).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  for (let k = 0; k < data.length; k += 4) {
    const [r, g, b] = [data[k], data[k + 1], data[k + 2]]
    if (r > g * 1.06) continue // tronco
    const l = 14 + 118 * Math.min(1, (r + g + b) / 3 / 190) ** 1.35 // sin puntas blancas en el borde
    const tint = bloom ? [1.28, 0.98, 1.75] : [0.72, 0.92, 0.42]
    for (let c = 0; c < 3; c++) data[k + c] = Math.min(255, l * tint[c])
  }
  await sharp(data, { raw: info }).webp({ quality: 84, alphaQuality: 90 }).toFile(`public/a/${out}.webp`)
}))
copyFileSync(`${RAW}/german_town_street.hdr`, 'public/a/sol.hdr')

// ---------- Manzanas: Int16 [cantidad de puntos, tipo, x, y, ...] ----------
const ORIGIN = [-58.434, -34.615]
const KX = Math.cos((34.61 * Math.PI) / 180)
const UNIT = 1.6e5 // 1 grado de latitud = 160.000 pasos (0,7 m)
const toInt = ([lon, lat]) => [(lon - ORIGIN[0]) * KX * UNIT, -(lat - ORIGIN[1]) * UNIT]
const PARKS = [[-58.417, -34.567], [-58.4112, -34.5722], [-58.422, -34.5625], [-58.4355, -34.6065], [-58.4785, -34.6445], [-58.4415, -34.6355], [-58.3705, -34.6283], [-58.4905, -34.5945], [-58.4445, -34.5535], [-58.463, -34.676], [-58.461, -34.5905], [-58.3745, -34.5935], [-58.482, -34.5525], [-58.393, -34.5835], [-58.349, -34.612]].map(toInt)
function rdp(p, eps) {
  if (p.length < 3) return p
  const [a, b] = [p[0], p.at(-1)]
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  let [m, k] = [0, 0]
  for (let i = 1; i < p.length - 1; i++) {
    const d = L === 1 ? Math.hypot(p[i][0] - a[0], p[i][1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / L
    if (d > m) [m, k] = [d, i]
  }
  return m > eps ? [...rdp(p.slice(0, k + 1), eps).slice(0, -1), ...rdp(p.slice(k), eps)] : [a, b]
}
const inside = ([x, y], p) => { let h = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) h = !h; return h }
const data = []
let n = 0
let green = 0
for (const f of JSON.parse(readFileSync('assets-raw/city/manzanas.geojson')).features) {
  const polys = f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates]
  for (const poly of polys) {
    const ring = poly[0].map(toInt)
    const half = Math.floor(ring.length / 2)
    const p = [...rdp(ring.slice(0, half + 1), 4).slice(0, -1), ...rdp(ring.slice(half), 4).slice(0, -1)].map((v) => v.map(Math.round))
    const area = Math.abs(p.reduce((s, v, i) => { const w = p[(i + 1) % p.length]; return s + v[0] * w[1] - w[0] * v[1] }, 0)) / 2 * 0.483
    if (p.length < 3 || area < 150 || p.some((v) => Math.abs(v[0]) > 32000 || Math.abs(v[1]) > 32000)) continue
    const park = PARKS.some((q) => inside(q, p))
    if (park) green++
    data.push(p.length, park ? 1 : area > 60000 ? 2 : 0, ...p.flat())
    n++
  }
}
writeFileSync('public/a/manzanas.bin', Buffer.from(Int16Array.from(data).buffer))
console.log('manzanas', n, 'parques', green, 'KB', Math.round(data.length * 2 / 1000))
