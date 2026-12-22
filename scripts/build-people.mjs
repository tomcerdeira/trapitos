// Gente para multitudes: una sola malla y un solo atlas por personaje, dos niveles de detalle, y los clips extra.
// Uso: node scripts/build-people.mjs [nombre ...]
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions'
import { dedup, meshopt, prune, resample, simplifyPrimitive, weldPrimitive } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import { existsSync, statSync } from 'node:fs'
import sharp from 'sharp'
import { Matrix3, Matrix4, Vector3 } from 'three'

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready])
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
const RAW = 'assets-raw'
const HALF = 512
const CELL = { body: [0, 0], head: [1, 0], opacity: [0, 1], extra: [1, 1] }

const PEOPLE = {
  m01: { body: 'Male_Adult_01', legs: [0, 0.25] }, m08: { body: 'Male_Adult_08' }, m14: { body: 'Male_Adult_14' }, m16: { body: 'Male_Adult_16' },
  f01: { body: 'Female_Adult_01', woman: true }, f08: { body: 'Female_Adult_08', woman: true }, f12: { body: 'Female_Adult_12', woman: true, legs: [0.48, 0.76] },
  m18: { body: 'Male_Adult_18' },
  chorro: { body: 'Male_Adult_18', head: 'Male_Adult_08', masked: true },
  rival: { body: 'Construction_Male_08', head: 'Male_Adult_20' },
  policia: { body: 'Male_Adult_08', police: true },
}
const CLIPS = { festejo: 'm_cheer_01', canchero: 'm_walk_cool_01' }

const kindOf = (material) => (/opacity/.test(material) ? 'opacity' : /head/.test(material) ? 'head' : 'body')
/** Huesos de la cara y puntas de dedos no se animan en la multitud: sus vértices pasan al hueso padre. */
const keepJoint = (n) => /^Bip01( (Pelvis|Spine\d?|Neck|Head|[LR] (Clavicle|UpperArm|Forearm|Hand|Finger\d1?|Thigh|Calf|Foot|Toe0)))?$/.test(n)

/** `to`: del espacio de la malla al del personaje, en metros y con la altura en y. */
function addPrimitive(out, prim, joints, slots, cell, to) {
  const base = out.p.length / 3
  const read = (s, n) => { const a = prim.getAttribute(s); const e = []; return Array.from({ length: a.getCount() }, (_, i) => a.getElement(i, e).slice(0, n)) }
  const [p, n, t, w, j] = [['POSITION', 3], ['NORMAL', 3], ['TEXCOORD_0', 2], ['WEIGHTS_0', 4], ['JOINTS_0', 4]].map(([s, k]) => read(s, k))
  const [cx, cy] = CELL[cell]
  const pad = 1.5 / HALF
  const turn = new Matrix3().getNormalMatrix(to)
  for (let i = 0; i < p.length; i++) {
    out.p.push(...new Vector3(...p[i]).applyMatrix4(to))
    out.n.push(...new Vector3(...n[i]).applyMatrix3(turn).normalize())
    out.t.push((cx + Math.min(1 - pad, Math.max(pad, t[i][0]))) / 2, (cy + Math.min(1 - pad, Math.max(pad, t[i][1]))) / 2)
    out.w.push(...w[i])
    out.j.push(...j[i].map((k) => slots.get(joints[k])))
  }
  const idx = prim.getIndices()
  for (let i = 0; i < idx.getCount(); i++) out.i.push(base + idx.getScalar(i))
}

/** Gorra de vigilante: casquete, banda y visera, pegada al hueso de la cabeza. */
function addCap(out, headSlot) {
  let [top, minX, maxX, minZ, maxZ] = [0, 9, -9, 9, -9]
  for (let i = 0; i < out.p.length; i += 3) top = Math.max(top, out.p[i + 1])
  for (let i = 0; i < out.p.length; i += 3) if (out.p[i + 1] > top - 0.1) { minX = Math.min(minX, out.p[i]); maxX = Math.max(maxX, out.p[i]); minZ = Math.min(minZ, out.p[i + 2]); maxZ = Math.max(maxZ, out.p[i + 2]) }
  const [cx, cz, rx, rz] = [(minX + maxX) / 2, (minZ + maxZ) / 2, (maxX - minX) / 2 + 0.012, (maxZ - minZ) / 2 + 0.012]
  const y0 = top - 0.085
  const N = 28
  const put = (x, y, z, nx, ny, nz, u, v) => { out.p.push(x, y, z); const l = Math.hypot(nx, ny, nz) || 1; out.n.push(nx / l, ny / l, nz / l); out.t.push(0.5 + u / 2, 0.5 + v / 2); out.w.push(1, 0, 0, 0); out.j.push(headSlot, 0, 0, 0) }
  const rings = [[1, 0, 0.98], [1.03, 0.045, 0.72], [1.02, 0.07, 0.6], [0.86, 0.1, 0.4], [0.5, 0.116, 0.2], [0.02, 0.12, 0.05]]
  const base = out.p.length / 3
  for (const [k, h, v] of rings) for (let a = 0; a <= N; a++) {
    const an = (a / N) * Math.PI * 2
    const s = [Math.sin(an), Math.cos(an)]
    put(cx + s[0] * rx * k, y0 + h, cz + s[1] * rz * k, s[0] * k, h * 9, s[1] * k, 0.02 + (a / N) * 0.96, v)
  }
  for (let r = 0; r < rings.length - 1; r++) for (let a = 0; a < N; a++) { const q = base + r * (N + 1) + a; out.i.push(q, q + 1, q + N + 2, q, q + N + 2, q + N + 1) }
  const visor = out.p.length / 3
  for (const [k, drop, v] of [[1, 0.004, 0.985], [1.62, -0.022, 0.99]]) for (let a = 0; a <= 12; a++) {
    const an = (a / 12 - 0.5) * 2.1
    const reach = 1 + (k - 1) * Math.cos(an) ** 0.7
    put(cx + Math.sin(an) * rx * (1 + (reach - 1) * 0.5), y0 + drop, cz + Math.cos(an) * rz * reach, 0, 1, 0.25, a / 12, v)
  }
  for (let a = 0; a < 12; a++) { const q = visor + a; out.i.push(q, q + 13, q + 14, q, q + 14, q + 1, q, q + 14, q + 13, q, q + 1, q + 14) }
}

const label = (w, h, size, text, bg, fg) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" rx="4" fill="${bg}"/><text x="50%" y="${h / 2 + size * 0.36}" font-family="Helvetica" font-weight="900" font-size="${size}" letter-spacing="1" text-anchor="middle" fill="${fg}">${text}</text></svg>`)
/** Uniforme: camisa azul noche, chaleco oscuro y cintas flúo. */
async function uniform(body) {
  const vest = (y) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="190" height="196"><rect width="190" height="196" fill="#0d1322"/><rect y="${y}" width="190" height="15" fill="#d9f23a"/><rect y="${y + 5}" width="190" height="4" fill="#e9eef2"/></svg>`)
  const back = await sharp(label(150, 38, 30, 'POLICÍA', '#0d1322', '#f2f5f8')).rotate(180).png().toBuffer()
  const dark = await sharp(body).linear([0.2, 0.27, 0.42], [0, 0, 2]).png().toBuffer()
  const skin = await sharp(body).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  for (let i = 0; i < skin.data.length; i += 4) skin.data[i + 3] = clothing(skin.data[i], skin.data[i + 1], skin.data[i + 2]) ? 0 : 255
  const limbs = await sharp(skin.data, { raw: { width: HALF, height: HALF, channels: 4 } }).png().toBuffer()
  return sharp(dark).composite([
    { input: vest(36), left: 161, top: 18, blend: 'over' }, { input: vest(150), left: 161, top: 262 },
    { input: back, left: 181, top: 92 }, { input: label(70, 18, 14, 'POLICÍA', '#0d1322', '#f2f5f8'), left: 268, top: 330 }, { input: limbs },
  ]).png().toBuffer()
}
const capPaint = () => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="#10182b"/><rect y="330" width="512" height="160" fill="#0a0f1c"/><rect y="372" width="512" height="10" fill="#c9d3dd"/><rect y="490" width="512" height="22" fill="#05070c"/><text x="506" y="450" font-family="Helvetica" font-weight="900" font-size="46" text-anchor="end" fill="#e9eef4">POLI</text><text x="6" y="450" font-family="Helvetica" font-weight="900" font-size="46" fill="#e9eef4">CÍA</text></svg>`)

/** Pasamontañas tejido y guantes: el chorro de historieta. */
async function balaclava(head) {
  const wool = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><defs><pattern id="p" width="5" height="6" patternUnits="userSpaceOnUse"><rect width="5" height="6" fill="#17181c"/><path d="M0 0L2.5 4L5 0" stroke="#2c2e35" stroke-width="1.3" fill="none"/></pattern><mask id="m"><rect width="512" height="512" fill="#fff"/><rect x="186" y="116" width="140" height="42" rx="20" fill="#000"/><rect x="0" y="300" width="190" height="212" fill="#000"/></mask></defs><rect width="512" height="512" fill="url(#p)" mask="url(#m)"/><rect x="184" y="114" width="144" height="46" rx="22" fill="none" stroke="#08090b" stroke-width="5"/></svg>`)
  return sharp(head).composite([{ input: wool }]).png().toBuffer()
}
async function gloves(body) {
  const { data } = await sharp(body).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  for (let i = 0; i < data.length; i += 3) if (Math.floor(i / 3 / HALF) > HALF * 0.82 && !clothing(data[i], data[i + 1], data[i + 2])) { const l = (data[i] + data[i + 1] + data[i + 2]) / 3; data[i] = 12 + l * 0.12; data[i + 1] = 12 + l * 0.12; data[i + 2] = 15 + l * 0.13 }
  return sharp(data, { raw: { width: HALF, height: HALF, channels: 3 } }).png().toBuffer()
}

/** Piel: rojo dominante y tono cálido parejo. Todo lo demás es ropa. */
function clothing(r, g, b) { return !(r > 70 && r > g * 1.12 && g > b * 1.02 && r - b > 32 && r - b < 125) }

/** R = remera, G = pantalón, B = pelo. */
async function mask(body, head, { woman, legs = woman ? [0.48, 1] : [0, 0.45] }) {
  const blur = async (f, make) => { const d = await sharp(f).blur(1.4).removeAlpha().raw().toBuffer(); const out = Buffer.alloc(HALF * HALF * 3); for (let i = 0; i < HALF * HALF; i++) make(out, i * 3, d[i * 3], d[i * 3 + 1], d[i * 3 + 2], (i % HALF) / HALF, Math.floor(i / HALF) / HALF); return sharp(out, { raw: { width: HALF, height: HALF, channels: 3 } }).blur(0.8).png().toBuffer() }
  const b = await blur(body, (o, i, r, g, bl, u, v) => {
    const x = Math.min(u, 1 - u)
    // El caqui tiene tono de piel: en las piernas manda la zona, no el color.
    if (x < 0.302 && v >= legs[0] && v <= legs[1]) { o[i + 1] = 255; return }
    if (!clothing(r, g, bl)) return
    const feet = woman ? v < 0.3 && x < 0.36 : (v > 0.7 && x > 0.225 && x < 0.315) || (v > 0.84 && x < 0.3) || (v > 0.87 && x < 0.43)
    if (!feet) o[i] = 255
  })
  const h = await blur(head, (o, i, r, g, bl, u, v) => { const l = (r + g + bl) / 3; if (v < 0.52 && l < 105 && Math.hypot(u - 0.5, (v - 0.33) * 1.2) > 0.19) o[i + 2] = 255 })
  return { b, h }
}

/** Los texeles vacíos toman el color medio del pelo: si no, el borde de cada mechón queda blanco. */
async function strands(image) {
  const { data, info } = await image.ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const sum = [0, 0, 0, 0]
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 200) { sum[0] += data[i]; sum[1] += data[i + 1]; sum[2] += data[i + 2]; sum[3]++ }
  for (let i = 0; i < data.length; i += 4) { const k = (data[i + 3] / 255) ** 6; for (let c = 0; c < 3; c++) data[i + c] = data[i + c] * k + (sum[c] / sum[3]) * (1 - k) }
  return sharp(data, { raw: info }).png().toBuffer()
}

/** Pega los cuadrantes a mano: componer con alfa arruina el color de los texeles transparentes. */
async function sheet(cells, background) {
  const out = Buffer.alloc(HALF * HALF * 16)
  for (let i = 0; i < out.length; i++) out[i] = background[i % 4]
  for (const [k, image] of Object.entries(cells)) {
    const data = await (Buffer.isBuffer(image) ? sharp(image) : image).ensureAlpha().raw().toBuffer()
    for (let y = 0; y < HALF; y++) data.copy(out, ((y + CELL[k][1] * HALF) * HALF * 2 + CELL[k][0] * HALF) * 4, y * HALF * 4, (y + 1) * HALF * 4)
  }
  return out
}

async function atlas(dir, headDir, tags, c) {
  const file = (d, tag, kind) => `${RAW}/people/${d}/${tag}_${kind}.png`
  const cell = (f) => sharp(f).resize(HALF, HALF, { fit: 'fill' })
  let body = await cell(file(dir, tags.body, 'color')).removeAlpha().png().toBuffer()
  let head = await cell(file(headDir, tags.head, 'color')).removeAlpha().png().toBuffer()
  const m = await mask(body, head, c)
  if (c.police) body = await uniform(body)
  if (c.masked) { body = await gloves(body); head = await balaclava(head) }
  const extra = c.police ? { extra: capPaint() } : {}
  const loose = tags.opacity ? { opacity: await strands(cell(file(dir, tags.opacity, 'color'))) } : {}
  const webp = async (cells, background, quality) => sharp(await sheet(cells, background), { raw: { width: HALF * 2, height: HALF * 2, channels: 4 } }).webp({ quality, exact: true }).toBuffer()
  return {
    color: await webp({ body, head, ...extra, ...loose }, [60, 45, 34, 0], 82),
    normal: await webp({ body: cell(file(dir, tags.body, 'normal')), head: cell(file(headDir, tags.head, 'normal')) }, [128, 128, 255, 255], 76),
    mask: await webp({ body: m.b, head: m.h }, [0, 0, 0, 255], 72),
  }
}

async function buildPerson(name, c) {
  const src = await io.read(`${RAW}/conv/${c.body}.glb`)
  const skinned = (d) => d.getRoot().listNodes().find((n) => n.getMesh() && n.getSkin())
  const node = skinned(src)
  const other = c.head ? skinned(await io.read(`${RAW}/conv/${c.head}.glb`)) : null
  const doc = new Document()
  const buf = doc.createBuffer()
  const scene = doc.createScene()

  const all = src.getRoot().listNodes().filter((n) => /^Bip01/.test(n.getName()))
  const kept = all.filter((n) => keepJoint(n.getName()))
  const slotOf = new Map(kept.map((n, i) => [n.getName(), i]))
  const slotFor = (n) => { for (let p = n; p; p = p.getParentNode()) if (slotOf.has(p.getName())) return slotOf.get(p.getName()); return 0 }
  const slots = (skin) => new Map(skin.listJoints().map((j) => [j, slotFor(j)]))

  const out = { p: [], n: [], t: [], w: [], j: [], i: [] }
  const tags = {}
  const add = (from, want) => {
    const joints = from.getSkin().listJoints()
    const to = new Matrix4().fromArray(joints[0].getWorldMatrix()).multiply(new Matrix4().fromArray(from.getSkin().getInverseBindMatrices().getElement(0, [])))
    for (const p of from.getMesh().listPrimitives()) {
      const m = p.getMaterial().getName()
      const kind = kindOf(m)
      if (/helmet|tools/.test(m) || !want(kind)) continue
      tags[kind] = m
      addPrimitive(out, p, joints, slots(from.getSkin()), kind, to)
    }
  }
  add(node, (k) => !(other && k !== 'body'))
  if (other) add(other, (k) => k === 'head' || (k === 'opacity' && !c.masked))
  if (c.police) addCap(out, slotOf.get('Bip01 Head'))

  const nodes = new Map()
  for (const n of kept) {
    const o = doc.createNode(n.getName()).setTranslation(n.getTranslation()).setRotation(n.getRotation())
    nodes.set(n.getName(), o)
    const up = n.getParentNode() && nodes.get(n.getParentNode().getName())
    if (up) up.addChild(o)
    else scene.addChild(o)
  }
  const inverse = kept.flatMap((n) => new Matrix4().fromArray(n.getWorldMatrix()).invert().toArray())
  const acc = (type, a) => doc.createAccessor().setType(type).setArray(a).setBuffer(buf)
  const skin = doc.createSkin(name).setInverseBindMatrices(acc('MAT4', new Float32Array(inverse)))
  kept.forEach((n) => skin.addJoint(nodes.get(n.getName())))

  const maps = await atlas(c.body, c.head ?? c.body, tags, c)
  const tex = (k) => doc.createTexture(k).setImage(new Uint8Array(maps[k])).setMimeType('image/webp')
  const material = doc.createMaterial(name).setBaseColorTexture(tex('color')).setNormalTexture(tex('normal')).setEmissiveTexture(tex('mask')).setRoughnessFactor(0.8).setMetallicFactor(0).setAlphaMode('MASK').setAlphaCutoff(0.4)
  const prim = () => doc.createPrimitive().setIndices(acc('SCALAR', new Uint32Array(out.i))).setAttribute('POSITION', acc('VEC3', new Float32Array(out.p))).setAttribute('NORMAL', acc('VEC3', new Float32Array(out.n))).setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(out.t))).setAttribute('WEIGHTS_0', acc('VEC4', new Float32Array(out.w))).setAttribute('JOINTS_0', acc('VEC4', new Uint8Array(out.j))).setMaterial(material)
  const counts = []
  for (const [lod, ratio] of [['cerca', 1], ['lejos', 0.2]]) {
    const p = prim()
    weldPrimitive(p)
    if (ratio < 1) simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio, error: 0.03 })
    counts.push(p.getIndices().getCount() / 3)
    scene.addChild(doc.createNode(lod).setMesh(doc.createMesh(lod).addPrimitive(p)).setSkin(skin))
  }
  doc.createExtension(EXTTextureWebP).setRequired(true)
  await doc.transform(dedup(), prune({ keepAttributes: true, keepLeaves: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }))
  await io.write(`public/a/gente-${name}.glb`, doc)
  return `${counts.join(' / ')} tri, ${kept.length} huesos, ${tags.opacity ? 'pelo suelto' : ''}`
}

async function buildClips() {
  const doc = new Document()
  const buf = doc.createBuffer()
  const scene = doc.createScene()
  const nodes = new Map()
  for (const [clip, file] of Object.entries(CLIPS)) {
    if (!existsSync(`${RAW}/conv/${file}.glb`)) throw new Error(`Falta ${file}`)
    const src = await io.read(`${RAW}/conv/${file}.glb`)
    const anim = doc.createAnimation(clip)
    for (const ch of src.getRoot().listAnimations()[0].listChannels()) {
      const name = ch.getTargetNode().getName()
      const path = ch.getTargetPath()
      if (path === 'scale' || !keepJoint(name) || /Finger/.test(name) || (path === 'translation' && name !== 'Bip01')) continue
      if (!nodes.has(name)) { const n = doc.createNode(name); nodes.set(name, n); scene.addChild(n) }
      const s = ch.getSampler()
      const o = s.getOutput().getArray().slice()
      if (path === 'translation') for (let i = 0; i < o.length; i += 3) o[i] = o[i + 2] = 0
      const acc = (type, a) => doc.createAccessor().setType(type).setArray(new Float32Array(a)).setBuffer(buf)
      const samp = doc.createAnimationSampler().setInput(acc('SCALAR', s.getInput().getArray())).setOutput(acc(s.getOutput().getType(), o)).setInterpolation('LINEAR')
      anim.addSampler(samp).addChannel(doc.createAnimationChannel().setTargetNode(nodes.get(name)).setTargetPath(path).setSampler(samp))
    }
  }
  await doc.transform(resample({ tolerance: 0.002 }), dedup(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }))
  await io.write('public/a/gente-clips.glb', doc)
  return doc.getRoot().listAnimations().map((a) => a.getName()).join(' ')
}

const only = process.argv.slice(2)
const jobs = [...Object.entries(PEOPLE).map(([n, c]) => [n, () => buildPerson(n, c)]), ['clips', buildClips]].filter(([n]) => !only.length || only.includes(n))
for (const [n, run] of jobs) {
  try { const r = await run(); console.log(n, r, `${Math.round(statSync(`public/a/gente-${n}.glb`).size / 1000)} KB`) } catch (e) { console.error('FALLA', n, e); process.exitCode = 1 }
}
