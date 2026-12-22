// Real CABA city blocks in meters + street network deduced from the gaps between blocks.
import { readFileSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'

const ORIGIN = [-58.434, -34.615]
const M = 111_320
const KX = Math.cos((34.61 * Math.PI) / 180) * M
const toM = ([lon, lat]) => [(lon - ORIGIN[0]) * KX, -(lat - ORIGIN[1]) * M]
const PARKS = [[-58.417, -34.567], [-58.4112, -34.5722], [-58.422, -34.5625], [-58.4355, -34.6065], [-58.4785, -34.6445], [-58.4415, -34.6355], [-58.3705, -34.6283], [-58.4905, -34.5945], [-58.4445, -34.5535], [-58.463, -34.676], [-58.461, -34.5905], [-58.3745, -34.5935], [-58.482, -34.5525], [-58.393, -34.5835], [-58.349, -34.612], [-58.3722, -34.6083], [-58.376, -34.5953], [-58.385, -34.6015], [-58.3896, -34.6097], [-58.407, -34.5834], [-58.4098, -34.6098], [-58.3716, -34.6205]].map(toM)

const hyp = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
function rdp(p, eps) {
  if (p.length < 3) return p
  const [a, b] = [p[0], p.at(-1)]
  const L = hyp(a, b)
  let [m, k] = [0, 0]
  for (let i = 1; i < p.length - 1; i++) {
    const d = L < 1 ? hyp(p[i], a) : Math.abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / L
    if (d > m) [m, k] = [d, i]
  }
  return m > eps ? [...rdp(p.slice(0, k + 1), eps).slice(0, -1), ...rdp(p.slice(k), eps)] : [a, b]
}
const ringSimple = (ring, eps) => { const h = Math.floor(ring.length / 2); return [...rdp(ring.slice(0, h + 1), eps).slice(0, -1), ...rdp(ring.slice(h), eps).slice(0, -1)] }
const area2 = (p) => p.reduce((s, v, i) => { const w = p[(i + 1) % p.length]; return s + v[0] * w[1] - w[0] * v[1] }, 0)
const inside = ([x, y], p) => { let h = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) h = !h; return h }

// ---------- Blocks ----------
const blocks = []
for (const f of JSON.parse(readFileSync('assets-raw/city/manzanas.geojson')).features) {
  const polys = f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates]
  for (const poly of polys) {
    let p = ringSimple(poly[0].map(toM), 0.5)
    const area = Math.abs(area2(p)) / 2
    if (p.length < 3 || area < 60 || p.some((v) => Math.abs(v[0]) > 15000 || Math.abs(v[1]) > 15000)) continue
    if (area2(p) < 0) p.reverse() // the exterior is on the right of each side: normal (dz, -dx)
    blocks.push({ p, area, kind: PARKS.some((q) => inside(q, p)) ? 1 : area > 60000 ? 2 : 0 })
  }
}

// 9 de Julio median plazas: green islands, not buildings.
const OB = toM([-58.3816, -34.6037])
for (const b of blocks) if (b.p.every(([x, y]) => Math.abs(y - OB[1]) < 1500 && Math.abs(x - OB[0] - 0.047 * (y - OB[1])) < 63)) b.kind = 1

// ---------- Streets ----------
const CELL = 60
const grid = new Map()
const key = (x, y) => Math.floor(x / CELL) * 100003 + Math.floor(y / CELL)
blocks.forEach((b, id) => {
  b.side = ringSimple([...b.p, b.p[0]], 2.5)
  b.side.forEach((a, i) => {
    const c = b.side[(i + 1) % b.side.length]
    const L = hyp(a, c)
    const seen = new Set()
    for (let t = 0; t <= L; t += 20) {
      const k = key(a[0] + ((c[0] - a[0]) * t) / L, a[1] + ((c[1] - a[1]) * t) / L)
      if (!seen.has(k)) { seen.add(k); if (!grid.has(k)) grid.set(k, []); grid.get(k).push([a, c, id]) }
    }
  })
})
const pairs = new Map()
blocks.forEach((b, id) => {
  b.side.forEach((a, i) => {
    const c = b.side[(i + 1) % b.side.length]
    const L = hyp(a, c)
    if (L < 14) return
    const d = [(c[0] - a[0]) / L, (c[1] - a[1]) / L]
    const n = [d[1], -d[0]]
    const steps = Math.max(2, Math.round(L / 7))
    for (let s = 0; s <= steps; s++) {
      const t = 0.5 + ((L - 1) * s) / steps
      const o = [a[0] + d[0] * t, a[1] + d[1] * t]
      let best = 75
      let hit = null
      const near = new Set()
      for (let r = 0; r <= 90; r += 30) for (const [ox, oy] of [[0, 0], [30, 0], [-30, 0], [0, 30], [0, -30]]) near.add(key(o[0] + n[0] * r + ox, o[1] + n[1] * r + oy))
      for (const k of near) for (const e of grid.get(k) ?? []) {
        const [u, v, other] = e
        const ex = v[0] - u[0], ey = v[1] - u[1], El = Math.hypot(ex, ey)
        const den = n[0] * ey - n[1] * ex
        if (Math.abs(den) < 1e-6) continue
        const r = ((u[0] - o[0]) * ey - (u[1] - o[1]) * ex) / den
        const q = ((u[0] - o[0]) * n[1] - (u[1] - o[1]) * n[0]) / den
        if (r > 0.3 && q >= 0 && q <= 1 && r < best) { best = r; hit = { other, dot: (d[0] * ex + d[1] * ey) / El } }
      }
      if (!hit || hit.other === id || best < 5 || hit.dot > -0.93) continue
      const k = id < hit.other ? `${id},${hit.other}` : `${hit.other},${id}`
      if (!pairs.has(k)) pairs.set(k, [])
      pairs.get(k).push([o[0] + (n[0] * best) / 2, o[1] + (n[1] * best) / 2, best, d[0], d[1]])
    }
  })
})
let segs = []
for (const pts of pairs.values()) {
  if (pts.length < 3) continue
  const ref = pts[0]
  let dx = 0, dy = 0
  for (const p of pts) { const s = Math.sign(p[3] * ref[3] + p[4] * ref[4]) || 1; dx += p[3] * s; dy += p[4] * s }
  const l = Math.hypot(dx, dy); dx /= l; dy /= l
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length
  const ts = pts.map((p) => (p[0] - cx) * dx + (p[1] - cy) * dy)
  const [t0, t1] = [Math.min(...ts), Math.max(...ts)]
  const w = pts.map((p) => p[2]).sort((a, b) => a - b)[pts.length >> 1]
  if (t1 - t0 < 16) continue
  segs.push({ e: [[cx + dx * t0, cy + dy * t0], [cx + dx * t1, cy + dy * t1]], w })
}
// Intersections: nearby ends are joined.
const ends = segs.flatMap((s, i) => s.e.map((p, k) => ({ p, w: s.w, i, k })))
const up = ends.map((_, i) => i)
const find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }
const eg = new Map()
ends.forEach((e, i) => { const k = key(...e.p); if (!eg.has(k)) eg.set(k, []); eg.get(k).push(i) })
ends.forEach((e, i) => {
  for (const ox of [-60, 0, 60]) for (const oy of [-60, 0, 60]) for (const j of eg.get(key(e.p[0] + ox, e.p[1] + oy)) ?? []) {
    if (j <= i || ends[j].i === e.i) continue
    if (hyp(e.p, ends[j].p) < Math.min(48, ((e.w + ends[j].w) / 2) * 1.05 + 5)) up[find(i)] = find(j)
  }
})
const nodes = new Map()
ends.forEach((e, i) => { const r = find(i); if (!nodes.has(r)) nodes.set(r, []); nodes.get(r).push(e.p) })
const nodeId = new Map([...nodes.keys()].map((r, i) => [r, i]))
const nodeP = [...nodes.values()].map((l) => [l.reduce((s, p) => s + p[0], 0) / l.length, l.reduce((s, p) => s + p[1], 0) / l.length])
const seenEdge = new Set()
segs = segs.map((s, i) => ({ ...s, a: nodeId.get(find(i * 2)), b: nodeId.get(find(i * 2 + 1)) })).filter((s) => {
  const k = s.a < s.b ? `${s.a},${s.b}` : `${s.b},${s.a}`
  if (s.a === s.b || seenEdge.has(k)) return false
  seenEdge.add(k)
  return true
})
// Node at the crossing of the axes, not at the average of the corners.
const at = nodeP.map(() => [])
segs.forEach((s, i) => { at[s.a].push(i); at[s.b].push(i) })
nodeP.forEach((p, n) => {
  let [A, B, C, X, Y] = [1e-3, 0, 1e-3, 1e-3 * p[0], 1e-3 * p[1]]
  for (const i of at[n]) {
    const [u, v] = segs[i].e
    const l = hyp(u, v); const nx = -(v[1] - u[1]) / l, ny = (v[0] - u[0]) / l; const c = nx * u[0] + ny * u[1]
    A += nx * nx; B += nx * ny; C += ny * ny; X += nx * c; Y += ny * c
  }
  const det = A * C - B * B
  const q = [(X * C - Y * B) / det, (A * Y - B * X) / det]
  if (hyp(q, p) < 18) nodeP[n] = q
})
// Drop the segments that go through the inside of a block.
const cell = new Map()
blocks.forEach((b) => {
  const xs = b.p.map((p) => p[0]), ys = b.p.map((p) => p[1])
  for (let x = Math.floor(Math.min(...xs) / CELL); x <= Math.max(...xs) / CELL; x++) for (let y = Math.floor(Math.min(...ys) / CELL); y <= Math.max(...ys) / CELL; y++) { const k = x * 100003 + y; if (!cell.has(k)) cell.set(k, []); cell.get(k).push(b) }
})
const built = (q) => (cell.get(key(...q)) ?? []).some((b) => inside(q, b.p))
segs = segs.filter((s) => {
  const [a, b] = [nodeP[s.a], nodeP[s.b]]
  const n = Math.ceil(hyp(a, b) / 3)
  let bad = 0
  for (let i = 1; i < n; i++) if (built([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n])) bad++
  return bad <= 1
})
at.forEach((l) => { l.length = 0 })
segs.forEach((s, i) => { at[s.a].push(i); at[s.b].push(i) })
// Street = chain of segments that keep going straight.
const street = segs.map(() => -1)
let streets = 0
const dirFrom = (i, n) => { const s = segs[i]; const o = nodeP[s.a === n ? s.b : s.a]; const l = hyp(o, nodeP[n]); return [(o[0] - nodeP[n][0]) / l, (o[1] - nodeP[n][1]) / l] }
const order = segs.map((_, i) => i).sort((i, j) => segs[j].w - segs[i].w)
for (const i of order) {
  if (street[i] >= 0) continue
  const id = streets++
  street[i] = id
  for (const start of [segs[i].b, segs[i].a]) {
    let [cur, n] = [i, start]
    for (;;) {
      const d = dirFrom(cur, n)
      const next = at[n].filter((j) => street[j] < 0).map((j) => { const q = dirFrom(j, n); return [d[0] * q[0] + d[1] * q[1], j] }).sort((a, b) => a[0] - b[0])[0]
      if (!next || next[0] > -0.88) break
      cur = next[1]; street[cur] = id
      const forward = start === segs[i].b
      const s = segs[cur]
      if ((s.a === n) !== forward) { [s.a, s.b] = [s.b, s.a]; s.e.reverse() }
      n = forward ? s.b : s.a
    }
  }
}
// ---------- File: Int16. Header [blocks, nodes, segments] ----------
const R = Math.round
const out = [blocks.length, nodeP.length, segs.length]
for (const b of blocks) {
  const cx = R(b.p.reduce((s, p) => s + p[0], 0) / b.p.length), cz = R(b.p.reduce((s, p) => s + p[1], 0) / b.p.length)
  out.push(b.p.length, b.kind, cx, cz, ...b.p.flatMap((p) => [R((p[0] - cx) * 10), R((p[1] - cz) * 10)]))
}
const split = (v) => { const m = Math.floor(v); return [m, R((v - m) * 100)] }
for (const p of nodeP) out.push(...split(p[0]), ...split(p[1]))
segs.forEach((s, i) => out.push(s.a, s.b, R(s.w * 10), street[i]))
if (out.some((v) => v > 32767 || v < -32768)) throw new Error('fuera de rango')
writeFileSync('public/a/city.bin', Buffer.from(Int16Array.from(out).buffer))
console.log({ blocks: blocks.length, nodes: nodeP.length, segs: segs.length, streets, KB: R(out.length / 512), lonely: at.filter((l) => l.length === 1).length })

const dbg = process.argv[2]
if (dbg) for (const [name, lon, lat, r] of [['boca', -58.363, -34.6345, 420], ['obelisco', -58.3816, -34.6037, 420]]) {
  const [x, y] = toM([lon, lat]); const k = 1000 / (2 * r); const f = (p) => `${((p[0] - x + r) * k).toFixed(1)},${((p[1] - y + r) * k).toFixed(1)}`
  const near = (p) => Math.abs(p[0] - x) < r * 1.3 && Math.abs(p[1] - y) < r * 1.3
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000"><rect width="1000" height="1000" fill="#fff"/>${blocks.filter((b) => b.p.some(near)).map((b) => `<polygon points="${b.p.map(f).join(' ')}" fill="${['#ccc', '#9c9', '#cbb'][b.kind]}"/>`).join('')}${segs.map((s, i) => near(nodeP[s.a]) || near(nodeP[s.b]) ? `<polyline points="${f(nodeP[s.a])} ${f(nodeP[s.b])}" stroke="hsl(${(street[i] * 67) % 360} 80% 40%)" stroke-width="${Math.max(2, s.w / 5)}"/>` : '').join('')}${nodeP.filter(near).map((p) => `<circle cx="${f(p).split(',')[0]}" cy="${f(p).split(',')[1]}" r="4"/>`).join('')}</svg>`
  await sharp(Buffer.from(svg)).png().toFile(`${dbg}/red-${name}.png`)
}
