// Real street trees, one entry per street segment of city.bin. Run again after build-city: bun scripts/build-trees.mjs
// Source: "Arbolado Público Lineal 2017-2018", Buenos Aires Data, CC BY 2.5 AR, saved as assets-raw/city/arbolado.csv (or give the path)
import { readFileSync, writeFileSync } from 'node:fs'
import { City, toMeters } from '../src/city/city.ts'
import { SPECIES } from '../src/city/streets/zone.ts'

const LOOKS = {
  fresno: /^(Fraxinus|Melia|Styphnolobium|Acer negundo|Robinia|Ailanthus|Koelreuteria|Gleditsia|Schinus)/,
  platano: /^(Platanus|Tilia|Liquidambar|Acer|Populus|Quercus|Ulmus|Morus|Celtis|Catalpa|Firmiana|Brachychiton)/,
  ficus: /^(Ficus|Ligustrum|Citrus|Persea|Eriobotrya|Lagerstroemia|Magnolia|Callistemon|Laurus|Prunus|Hibiscus|Bauhinia|Photinia)/,
  jacaranda: /^Jacaranda/,
  tipa: /^(Tipuana|Peltophorum|Enterolobium|Albizia|Tecoma)/,
  borracho: /^(Ceiba|Handroanthus|Tabebuia)/,
}
const lookOf = (name) => Object.keys(LOOKS).find((k) => LOOKS[k].test(name))
const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
const NEAR = 6
const FAR = 400
/** Meters of sidewalk per tree in the game, after poles, lamps and gaps take their places. */
const PACE = 15

const bin = readFileSync('public/a/city.bin')
const city = new City(new Int16Array(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length)))
const lines = readFileSync(process.argv[2] ?? 'assets-raw/city/arbolado.csv', 'utf8').split('\n')
const counts = city.edges.map(() => ({ all: 0, looks: {} }))
const seen = new Set()
let [read, lost, other] = [0, 0, 0]
for (const line of lines.slice(1)) {
  const [lon, lat] = line.split(',', 2).map(Number)
  if (!lon || !lat) continue
  read++
  const { x, z } = toMeters(lon, lat)
  seen.add(`${Math.floor(x / FAR)},${Math.floor(z / FAR)}`)
  let [best, d] = [null, Infinity]
  for (const e of city.edgesNear(x, z, 40)) { const q = city.onEdge(e, x, z).dist - e.width / 2; if (q < d) [best, d] = [e, q] }
  if (!best || d > NEAR) { lost++; continue }
  const c = counts[best.id]
  c.all++
  const look = lookOf(line.match(/,([A-Z][a-z]+ [^,]*),(?:[\d.]*|"[\d.,]*"),[^,]*ocupada *,/i)?.[1] ?? '')
  if (look) c.looks[look] = (c.looks[look] ?? 0) + 1
  else other++
}

const covered = (e) => {
  const p = city.pointOn(e, e.length / 2)
  const [i, j] = [Math.floor(p.x / FAR), Math.floor(p.z / FAR)]
  return [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => seen.has(`${i + a},${j + b}`)))
}
let blank = 0
const code = city.edges.map((e) => {
  const { all, looks } = counts[e.id]
  if (!covered(e)) { blank++; return '..' }
  const rank = Object.entries(looks).sort((a, b) => b[1] - a[1])
  const [first, second = first] = rank
  if (!first) return 'AA'
  const total = rank.reduce((s, [, n]) => s + n, 0)
  const fill = Math.min(3, Math.max(1, Math.round((all / Math.max(1, (2 * Math.max(e.length - 14, PACE)) / PACE)) * 3)))
  const share = Math.min(3, Math.floor((first[1] / total) * 4))
  return DIGITS[SPECIES.indexOf(first[0]) * 8 + SPECIES.indexOf(second[0])] + DIGITS[fill * 4 + share]
}).join('')
writeFileSync('src/city/streets/censo.ts', `// Made by scripts/build-trees.mjs from the 2017-2018 street tree census (Buenos Aires Data, CC BY 2.5 AR). Do not edit.\n/** Two characters per edge: [first * 8 + second species], [fill * 4 + share of the first]. '..' has no data. */\nexport const CENSO = '${code}'\n`)
const sum = {}
for (const c of counts) for (const [k, n] of Object.entries(c.looks)) sum[k] = (sum[k] ?? 0) + n
console.log({ edges: city.edges.length, read, lost, other, blank, empty: code.match(/../g).filter((c) => c === 'AA').length, sum })
