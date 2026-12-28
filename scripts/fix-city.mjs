// Corrects public/a/city.bin where the block map is wrong: squares that were drawn as houses, and streets that
// build-city skips because they are wider than its 75 m reach. All places are game meters (x east, z south).
// build-city runs it at the end. It only adds at the end or changes in place, so every old block and street keeps its number. A second run changes nothing.
// New streets need two characters each at the end of CENSO in src/city/streets/censo.ts.
import { readFileSync, writeFileSync } from 'node:fs'

const FILE = 'public/a/city.bin'
/** One point inside each square: Constitución (two halves), Lorea. */
const SQUARES = [[4850, 1325], [4830, 1190], [4247, -645]]
/** Plaza Mariano Moreno: the map has only its west half. */
const MORENO = { inside: [4160, -607], pts: [
  [4137, -646], [4177, -649], [4183, -647], [4187, -643], [4189, -633], [4194, -619], [4200, -611], [4222, -607], [4250, -604], [4268, -601],
  [4270, -590], [4266, -581], [4258, -574], [4248, -571], [4190, -569], [4148, -568], [4138, -571], [4134, -575], [4132, -582], [4129, -585], [4131, -592], [4132, -600], [4131, -612], [4129, -620], [4125, -627], [4127, -635], [4129, -639], [4133, -642],
] }
/** Paseo Pita y Pedernera, the garden between La Rural and Avenida Sarmiento. */
const PASEO = [[1203, -3834], [1220, -3829], [1233, -3827], [1240, -3833], [1256, -3855], [1399, -4039], [1506, -4180], [1500, -4186], [1484, -4197], [1476, -4194]]
const MOVED = [[[4255, -545], [4255, -560]]]
/** [from, to, width, street number]. An end that is no junction yet becomes one. */
const STREETS = [
  [[4119, -543], [4146, -552], 22, 305], [[4190, -557], [4255, -560], 22, 305], [[4255, -560], [4280, -583], 17, 1056], [[4280, -583], [4289, -618], 17, 1056],
  [[4289, -618], [4210, -622], 26, 400], [[4194, -665], [4246, -677], 16, 298],
  [[1249, -3791], [1268, -3838], 38, 227], [[1268, -3838], [1414, -4027], 38, 227], [[1414, -4027], [1560, -4215], 38, 227],
  [[5349, -2452], [5384, -2467], 24, 20], [[5384, -2467], [5513, -2387], 46, 20],
]

const bytes = readFileSync(FILE)
const a = new Int16Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length))
const before = [a[0], a[1], a[2]]
const blocks = [], nodes = [], edges = []
let i = 3
for (let k = 0; k < a[0]; k++) { const n = 4 + a[i] * 2; blocks.push([...a.slice(i, i + n)]); i += n }
for (let k = 0; k < a[1]; k++, i += 4) nodes.push([...a.slice(i, i + 4)])
for (let k = 0; k < a[2]; k++, i += 4) edges.push([...a.slice(i, i + 4)])

const points = (b) => Array.from({ length: b[0] }, (_, k) => [b[2] + b[4 + k * 2] / 10, b[3] + b[5 + k * 2] / 10])
const inside = ([x, y], p) => { let h = false; for (let k = 0, j = p.length - 1; k < p.length; j = k++) if (p[k][1] > y !== p[j][1] > y && x < ((p[j][0] - p[k][0]) * (y - p[k][1])) / (p[j][1] - p[k][1]) + p[k][0]) h = !h; return h }
const blockAt = (q) => blocks.findIndex((b) => inside(q, points(b)))
const park = (raw) => {
  const p = raw.reduce((s, v, k) => { const w = raw[(k + 1) % raw.length]; return s + v[0] * w[1] - w[0] * v[1] }, 0) < 0 ? [...raw].reverse() : raw
  const [cx, cz] = [0, 1].map((k) => Math.round(p.reduce((s, v) => s + v[k], 0) / p.length))
  return [p.length, 1, cx, cz, ...p.flatMap(([x, z]) => [Math.round((x - cx) * 10), Math.round((z - cz) * 10)])]
}
const split = (v) => { const m = Math.floor(v); return [m, Math.round((v - m) * 100)] }
const nodeAt = ([x, z]) => nodes.findIndex((n) => Math.hypot(n[0] + n[1] / 100 - x, n[2] + n[3] / 100 - z) < 2)
const junction = (p) => { const k = nodeAt(p); return k >= 0 ? k : nodes.push([...split(p[0]), ...split(p[1])]) - 1 }

for (const q of SQUARES) {
  const k = blockAt(q)
  if (k < 0) throw new Error(`No block at ${q}`)
  blocks[k][1] = 1
}
blocks[blockAt(MORENO.inside)] = park(MORENO.pts)
if (blockAt([1350, -3990]) < 0) blocks.push(park(PASEO))
for (const [from, to] of MOVED) { const k = nodeAt(from); if (k >= 0) nodes[k] = [...split(to[0]), ...split(to[1])] }
for (const [p, q, width, street] of STREETS) {
  const [m, n] = [junction(p), junction(q)]
  if (!edges.some(([x, y]) => (x === m && y === n) || (x === n && y === m))) edges.push([m, n, width * 10, street])
}
writeFileSync(FILE, Buffer.from(Int16Array.from([blocks.length, nodes.length, edges.length, ...blocks.flat(), ...nodes.flat(), ...edges.flat()]).buffer))
const trees = readFileSync('src/city/streets/censo.ts', 'utf8').match(/CENSO = '(.*)'/)[1].length / 2
if (trees !== edges.length) console.warn(`CENSO has ${trees} streets and the map has ${edges.length}. Run build-trees, or add the missing ones.`)
console.log({ before, now: [blocks.length, nodes.length, edges.length] })
