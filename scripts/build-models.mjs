import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions'
import { compressTexture, dedup, join, meshopt, prune, resample, simplify, textureCompress, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import { existsSync, readdirSync, statSync } from 'node:fs'
import sharp from 'sharp'

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready])
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
const only = process.argv.slice(2)
const RAW = 'assets-raw'

// len in meters. still: wheels do not spin (they share material with weatherstrips). flip: the front ended up toward +x. paint/glass/drop: expressions on the material name. plain: the game gives it one color. large: its stripes blur in a smaller picture. whole: not drawn on a car sheet, so it keeps every picture at full size.
const CARS = {
  fiat147: { flip: true, len: 3.64, paint: /^body$/, glass: /glass/, tris: 34000 },
  p405: { flip: true, len: 4.4, paint: /_Body/, glass: /^$/, plain: /Plastic/, drop: /Collision|Shadow/ },
  limo: { flip: true, file: 'p405', len: 7.8, stretch: true, paint: /_Body/, glass: /^$/, plain: /Plastic/, drop: /Collision|Shadow/ },
  p504b: { len: 4.8, paint: /^metal$/, glass: /^glass$/ },
  coupe: { file: 'pack', node: /^Coupe Body/, wheels: true, len: 4.4, paint: /^Body/, glass: /^Glass/ },
  hatch: { flip: true, file: 'pack', node: /^Hatchback Body/, wheels: true, len: 3.9, paint: /^Body/, glass: /^Glass/ },
  minivan: { flip: true, file: 'pack', node: /^minivan body/, wheels: true, len: 4.7, paint: /^Body/, glass: /^Glass/ },
  offroad: { file: 'pack', node: /^Offroad Body/, wheels: true, len: 4.6, paint: /^Body/, glass: /^Glass/ },
  pickup: { flip: true, file: 'pack', node: /^Pickup Body/, wheels: true, len: 5.2, paint: /^Body/, glass: /^Glass/ },
  sedan: { file: 'pack', node: /^Sedan Body/, wheels: true, len: 4.5, paint: /^Body/, glass: /^Glass/ },
  sport: { flip: true, file: 'pack', node: /^Sport body/, wheels: true, len: 4.3, paint: /^Body/, glass: /^Glass/ },
  truck: { flip: true, len: 5.9, paint: /bodycolor/, glass: /GLASS/ },
  tow: { file: 'civil', node: /^towtruck/, len: 6.4, large: true, paint: /^$/, glass: /glass/ },
  bus: { flip: true, still: true, len: 10.4, paint: /^$/, glass: /^glass$/, tris: 40000 },
  campeones: { flip: true, still: true, file: 'bus', hue: 195, len: 9, paint: /^$/, glass: /^glass$/, tris: 40000 },
  ufo: { len: 5, paint: /^$/, glass: /Glass/, spin: true },
  barolo: { len: 30, paint: /^$/, glass: /^$/, spin: true, tris: 14000, whole: true },
  dumpster: { node: /^4Y/, len: 1.9, paint: /^$/, glass: /^$/, whole: true },
}

const pathOf = (n) => { const o = []; for (let p = n; p; p = p.getParentNode()) o.push(p.getName()); return o }

function triangles(node, prim) {
  const m = node.getWorldMatrix()
  const pos = prim.getAttribute('POSITION')
  const nor = prim.getAttribute('NORMAL')
  const uv = prim.getAttribute('TEXCOORD_0')
  const idx = prim.getIndices()
  const count = idx ? idx.getCount() : pos.getCount()
  const out = { p: [], n: [], t: [] }
  const e = [0, 0, 0]
  const w = [0, 0]
  for (let i = 0; i < count; i++) {
    const k = idx ? idx.getScalar(i) : i
    pos.getElement(k, e)
    out.p.push(m[0] * e[0] + m[4] * e[1] + m[8] * e[2] + m[12], m[1] * e[0] + m[5] * e[1] + m[9] * e[2] + m[13], m[2] * e[0] + m[6] * e[1] + m[10] * e[2] + m[14])
    if (nor) {
      nor.getElement(k, e)
      const v = [m[0] * e[0] + m[4] * e[1] + m[8] * e[2], m[1] * e[0] + m[5] * e[1] + m[9] * e[2], m[2] * e[0] + m[6] * e[1] + m[10] * e[2]]
      const l = Math.hypot(...v) || 1
      out.n.push(v[0] / l, v[1] / l, v[2] / l)
    } else out.n.push(0, 1, 0)
    if (uv) uv.getElement(k, w)
    out.t.push(w[0], w[1])
  }
  return out
}

const bounds = (list) => {
  const b = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] }
  for (const { g } of list) for (let i = 0; i < g.p.length; i++) { const a = i % 3; b.min[a] = Math.min(b.min[a], g.p[i]); b.max[a] = Math.max(b.max[a], g.p[i]) }
  return b
}
const rotateY = (g, a) => {
  const [c, s] = [Math.cos(a), Math.sin(a)]
  for (const v of [g.p, g.n]) for (let i = 0; i < v.length; i += 3) { const [x, z] = [v[i], v[i + 2]]; v[i] = c * x + s * z; v[i + 2] = -s * x + c * z }
}

async function neutral(img) {
  const { data } = await sharp(img).resize(32, 32, { fit: 'fill' }).greyscale().raw().toBuffer({ resolveWithObject: true })
  const hi = [...data].sort((a, b) => a - b)[Math.floor(data.length * 0.7)] || 128
  return sharp(img).greyscale().linear(Math.min(6, 225 / Math.max(hi, 20)), 0).toColourspace('srgb').png().toBuffer()
}

async function buildCar(name, c) {
  const src = await io.read(`${RAW}/${c.path ?? `cars/${c.file ?? name}.glb`}`)
  let parts = []
  for (const node of src.getRoot().listNodes()) {
    if (!node.getMesh()) continue
    const names = pathOf(node)
    const isWheelNode = /^Wheel_/.test(names[1] ?? '')
    if (c.node && !names.some((n) => c.node.test(n)) && !(c.wheels && isWheelNode)) continue
    for (const prim of node.getMesh().listPrimitives()) {
      const mat = prim.getMaterial()
      const mn = mat?.getName() ?? ''
      if (c.drop?.test(mn)) continue
      const tag = `${names.slice(0, 2).join(' ')} ${mn}`
      const wheel = !c.still && /wheel|ruedas|tire|tier_1o|rezina|wheek|RIMSTOCK/i.test(tag) && !/steer|spare|escape|DrivWheel|arch/i.test(tag)
      parts.push({ g: triangles(node, prim), mat, mn, wheel, loose: c.wheels && isWheelNode })
    }
  }
  if (c.wheels) {
    const b = bounds(parts.filter((p) => !p.loose))
    parts = parts.filter((p) => { if (!p.loose) return true; const w = bounds([p]); return [0, 2].every((a) => (w.min[a] + w.max[a]) / 2 > b.min[a] - 0.1 && (w.min[a] + w.max[a]) / 2 < b.max[a] + 0.1) })
  }
  if (!c.spin) {
    let best = [1e9, 0]
    const probe = parts.filter((p) => !p.wheel)
    const pts = probe.flatMap((p) => { const o = []; for (let i = 0; i < p.g.p.length; i += 33 * 3) o.push([p.g.p[i], p.g.p[i + 2]]); return o })
    for (let d = 0; d < 180; d += 0.25) {
      const a = (d * Math.PI) / 180
      let [lo, hi] = [1e9, -1e9]
      for (const [x, z] of pts) { const v = -Math.sin(a) * x + Math.cos(a) * z; lo = Math.min(lo, v); hi = Math.max(hi, v) }
      if (hi - lo < best[0]) best = [hi - lo, a]
    }
    parts.forEach((p) => rotateY(p.g, best[1] + (c.flip ? Math.PI : 0)))
  }
  let b = bounds(parts)
  const base = c.stretch ? 4.4 : c.len
  const k = base / (b.max[0] - b.min[0])
  const mid = [(b.min[0] + b.max[0]) / 2, b.min[1], (b.min[2] + b.max[2]) / 2]
  for (const { g } of parts) for (let i = 0; i < g.p.length; i++) g.p[i] = (g.p[i] - mid[i % 3]) * k
  if (c.stretch) for (const { g } of parts) for (let i = 0; i < g.p.length; i += 3) g.p[i] += (g.p[i] > 0.12 ? 0.5 : -0.5) * (c.len - base)

  const doc = new Document()
  const buf = doc.createBuffer()
  const scene = doc.createScene()
  const cache = new Map()
  async function material(mat, mn) {
    const role = c.paint.test(mn) ? 'paint' : c.glass.test(mn) ? 'glass' : mn
    if (cache.has(role)) return cache.get(role)
    const m = doc.createMaterial(role).setBaseColorFactor(mat?.getBaseColorFactor() ?? [1, 1, 1, 1]).setRoughnessFactor(mat?.getRoughnessFactor() ?? 0.7).setMetallicFactor(mat?.getMetallicFactor() ?? 0).setAlphaMode(mat?.getAlphaMode() ?? 'OPAQUE').setDoubleSided(true)
    const copy = async (t, fn) => t && doc.createTexture(role).setImage(fn ? new Uint8Array(await fn(t.getImage())) : t.getImage()).setMimeType(fn ? 'image/png' : t.getMimeType())
    if (role !== 'glass' && !c.plain?.test(role)) {
      m.setBaseColorTexture(await copy(mat?.getBaseColorTexture(), role === 'paint' ? neutral : null))
      if (c.whole) m.setNormalTexture(await copy(mat?.getNormalTexture())).setMetallicRoughnessTexture(await copy(mat?.getMetallicRoughnessTexture()))
    }
    if (c.hue) {
      const [r, g, bl, al] = m.getBaseColorFactor()
      const px = await sharp({ create: { width: 1, height: 1, channels: 3, background: { r: r * 255, g: g * 255, b: bl * 255 } } }).modulate({ hue: c.hue }).raw().toBuffer()
      m.setBaseColorFactor([px[0] / 255, px[1] / 255, px[2] / 255, al])
      const t = m.getBaseColorTexture()
      if (t) t.setImage(new Uint8Array(await sharp(t.getImage()).modulate({ hue: c.hue }).png().toBuffer())).setMimeType('image/png')
    }
    if (role === 'paint') m.setBaseColorFactor([1, 1, 1, 1])
    cache.set(role, m)
    return m
  }
  const groups = new Map()
  for (const p of parts) {
    for (let i = 0; i < p.g.p.length; i += 9) {
      const cx = (p.g.p[i] + p.g.p[i + 3] + p.g.p[i + 6]) / 3
      const cz = (p.g.p[i + 2] + p.g.p[i + 5] + p.g.p[i + 8]) / 3
      const part = p.wheel ? `wheel${(cx > 0 ? 2 : 0) + (cz > 0 ? 1 : 0)}` : 'body'
      const key = `${part}|${p.mn}`
      if (!groups.has(key)) groups.set(key, { part, mat: p.mat, mn: p.mn, g: { p: [], n: [], t: [] } })
      const o = groups.get(key).g
      for (let j = 0; j < 9; j++) { o.p.push(p.g.p[i + j]); o.n.push(p.g.n[i + j]) }
      const ti = (i / 3) * 2
      for (let j = 0; j < 6; j++) o.t.push(p.g.t[ti + j])
    }
  }
  const nodes = new Map()
  for (const part of new Set([...groups.values()].map((g) => g.part))) {
    const list = [...groups.values()].filter((g) => g.part === part)
    const wb = bounds(list)
    const pivot = part === 'body' ? [0, 0, 0] : wb.min.map((v, i) => (v + wb.max[i]) / 2)
    const mesh = doc.createMesh(part)
    for (const { g, mat, mn } of list) {
      for (let i = 0; i < g.p.length; i++) g.p[i] -= pivot[i % 3]
      const acc = (type, a) => doc.createAccessor().setType(type).setArray(new Float32Array(a)).setBuffer(buf)
      mesh.addPrimitive(doc.createPrimitive().setAttribute('POSITION', acc('VEC3', g.p)).setAttribute('NORMAL', acc('VEC3', g.n)).setAttribute('TEXCOORD_0', acc('VEC2', g.t)).setMaterial(await material(mat, mn)))
    }
    const node = doc.createNode(part).setMesh(mesh).setTranslation(pivot)
    nodes.set(part, node)
    scene.addChild(node)
  }
  b = bounds(parts)
  const total = parts.reduce((a, p) => a + p.g.p.length / 9, 0)
  const steps = [weld()]
  if (c.tris && total > c.tris) steps.push(simplify({ simplifier: MeshoptSimplifier, ratio: c.tris / total, error: 0.004 }))
  await finish(doc, `public/a/${name}.glb`, c.whole ? 1024 : (d) => fitCells(d, c.large), [...steps, join({ keepNamed: true })])
  return `${Math.round(total)} tri, ancho ${((b.max[2] - b.min[2]) * 1).toFixed(2)}, alto ${b.max[1].toFixed(2)}, ruedas ${nodes.size - 1}`
}

/** The game copies the pictures of a car to one sheet: same cells and same order as src/cars/atlas.ts and buildVehicle. */
const CELLS = [1024, 512, 512, 512, 256, 256, 256]
async function fitCells(doc, large) {
  const rank = (p) => { const n = p.getMaterial().getName(); return n === 'paint' ? 9 : /light|optics/i.test(n) ? 8 : p.getIndices().getCount() / 1e6 }
  const prims = (part) => doc.getRoot().listNodes().find((n) => n.getName() === part)?.getMesh().listPrimitives() ?? []
  const pictures = new Set([...prims('body').sort((a, b) => rank(b) - rank(a)), ...prims('wheel1')].map((p) => p.getMaterial().getBaseColorTexture()).filter(Boolean))
  await Promise.all([...pictures].map((t, i) => { const size = large ? 1024 : CELLS[i]; return compressTexture(t, { encoder: sharp, targetFormat: 'webp', resize: [size, size], quality: 82 }) }))
}

async function finish(doc, out, size, steps = []) {
  doc.createExtension(EXTTextureWebP).setRequired(true)
  const pictures = typeof size === 'function' ? [size] : [textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [size, size], quality: 82, slots: /baseColor/ }), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 80, slots: /^(?!baseColor)/ })]
  await doc.transform(...steps, dedup(), prune({ keepAttributes: false }), ...pictures, meshopt({ encoder: MeshoptEncoder, level: 'medium' }))
  await io.write(out, doc)
}

const PEOPLE = {
  trapito: { body: 'Construction_Male_07', head: 'Male_Adult_17', size: 1024 },
  rival: { body: 'Construction_Male_08', head: 'Male_Adult_20' },
  chorro: { body: 'Male_Adult_18' },
  m01: { body: 'Male_Adult_01' }, m08: { body: 'Male_Adult_08' }, m16: { body: 'Male_Adult_16' }, m14: { body: 'Male_Adult_14' },
  f01: { body: 'Female_Adult_01' }, f08: { body: 'Female_Adult_08' }, f12: { body: 'Female_Adult_12' },
  perro: { body: 'Dog_Beagle_01' },
}

async function buildPerson(name, c) {
  const doc = await io.read(`${RAW}/conv/${c.body}.glb`)
  const root = doc.getRoot()
  root.listAnimations().forEach((a) => a.dispose())
  root.listTextures().forEach((t) => t.dispose())
  const node = root.listNodes().find((n) => n.getMesh() && n.getSkin())
  const mesh = node.getMesh()
  for (const p of mesh.listPrimitives()) if (/helmet|tools/.test(p.getMaterial().getName()) || (c.head && /_head/.test(p.getMaterial().getName()))) { mesh.removePrimitive(p); p.dispose() }
  const texFor = (dir, m) => {
    const base = `${RAW}/people/${dir}/${m === 'beagle' ? 'beagle' : m}`
    return [`${base}_color.png`, `${base}_normal.png`]
  }
  async function dress(prim, dir) {
    const m = prim.getMaterial()
    const [col, nor] = texFor(dir, m.getName())
    const img = async (f) => doc.createTexture(f.split('/').pop()).setImage(new Uint8Array(await sharp(f).png().toBuffer())).setMimeType('image/png')
    m.setBaseColorTexture(await img(col)).setBaseColorFactor([1, 1, 1, 1]).setMetallicFactor(0).setRoughnessFactor(/head/.test(m.getName()) ? 0.62 : 0.85)
    if (existsSync(nor)) m.setNormalTexture(await img(nor))
    if (/opacity/.test(m.getName())) m.setAlphaMode('MASK').setAlphaCutoff(0.4).setDoubleSided(true)
  }
  for (const p of mesh.listPrimitives()) await dress(p, c.body)
  if (c.head) {
    const other = await io.read(`${RAW}/conv/${c.head}.glb`)
    const on = other.getRoot().listNodes().find((n) => n.getMesh() && n.getSkin())
    const prim = on.getMesh().listPrimitives().find((p) => /_head/.test(p.getMaterial().getName()))
    const buf = root.listBuffers()[0]
    const clone = (a) => doc.createAccessor().setType(a.getType()).setArray(a.getArray().slice()).setNormalized(a.getNormalized()).setBuffer(buf)
    const np = doc.createPrimitive().setIndices(clone(prim.getIndices())).setMaterial(doc.createMaterial(prim.getMaterial().getName()))
    for (const s of prim.listSemantics()) np.setAttribute(s, clone(prim.getAttribute(s)))
    const skin = doc.createSkin('head').setInverseBindMatrices(clone(on.getSkin().getInverseBindMatrices()))
    const byName = new Map(root.listNodes().map((n) => [n.getName(), n]))
    for (const j of on.getSkin().listJoints()) skin.addJoint(byName.get(j.getName()))
    await dress(np, c.head)
    const hn = doc.createNode('head').setMesh(doc.createMesh('head').addPrimitive(np)).setSkin(skin)
    ;(node.getParentNode() ?? root.listScenes()[0]).addChild(hn)
  }
  await finish(doc, `public/a/${name}.glb`, c.size ?? 512)
  return 'ok'
}

const CLIPS = { idle: 'm_idle_neutral_01', walk: 'm_walk_neutral', run: 'm_run_neutral', wave: 'm_wave_02' }

async function buildClips() {
  const doc = new Document()
  const buf = doc.createBuffer()
  const scene = doc.createScene()
  const nodes = new Map()
  for (const [clip, file] of Object.entries(CLIPS)) {
    const src = await io.read(`${RAW}/conv/${file}.glb`)
    const anim = doc.createAnimation(clip)
    for (const ch of src.getRoot().listAnimations()[0].listChannels()) {
      const name = ch.getTargetNode().getName()
      const root = name === 'Bip01'
      const path = ch.getTargetPath()
      if (path === 'scale' || (path === 'translation' && !root) || /Finger[1-4]?[12]$|Nub/.test(name)) continue
      if (!nodes.has(name)) { const n = doc.createNode(name); nodes.set(name, n); scene.addChild(n) }
      const s = ch.getSampler()
      const out = s.getOutput().getArray().slice()
      if (path === 'translation') for (let i = 0; i < out.length; i += 3) out[i] = out[i + 2] = 0
      const acc = (type, a) => doc.createAccessor().setType(type).setArray(new Float32Array(a)).setBuffer(buf)
      const samp = doc.createAnimationSampler().setInput(acc('SCALAR', s.getInput().getArray())).setOutput(acc(s.getOutput().getType(), out)).setInterpolation('LINEAR')
      anim.addSampler(samp).addChannel(doc.createAnimationChannel().setTargetNode(nodes.get(name)).setTargetPath(path).setSampler(samp))
    }
  }
  await doc.transform(resample({ tolerance: 0.002 }), dedup(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }))
  await io.write('public/a/clips.glb', doc)
  return 'ok'
}

const jobs = [...Object.entries(CARS).map(([n, c]) => [n, () => buildCar(n, c)]), ...Object.entries(PEOPLE).map(([n, c]) => [n, () => buildPerson(n, c)]), ['clips', buildClips]].filter(([n]) => !only.length || only.includes(n))
await Promise.all(jobs.map(async ([n, run]) => {
  try { const r = await run(); console.log(n, r, `${Math.round(statSync(`public/a/${n}.glb`).size / 1000)} KB`) } catch (e) { console.error('FALLA', n, e); process.exitCode = 1 }
}))
console.log('total', readdirSync('public/a').reduce((a, f) => a + statSync(`public/a/${f}`).size, 0) / 1e6, 'MB')
