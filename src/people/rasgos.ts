import * as THREE from 'three'
import { BEARDS, EYE_COLORS, HAIR_COLORS, MARKS, type Persona, REACH, SKINS, SLIDERS, type Slider, isWoman } from '../persona'
import { FACE_SKIN, Mask, Paint } from './pintura'

// Axes of the model: x to the sides, -y to the front, z up. The head has the eyes at z 0.19 and the chin at -0.55. The body goes from z -1 to 1.

const { lerp, smoothstep: ease } = THREE.MathUtils
const near = (x: number, y: number, z: number, [cx, cy, cz]: readonly number[], [rx, ry, rz]: readonly number[]) => 1 - ease(Math.hypot((x - cx) / rx, (y - cy) / ry, (z - cz) / rz), 0, 1)

type Point = [x: number, y: number, z: number]
type Sliders = Record<Slider, number>
const WOMAN_FACE: Partial<Sliders> = { jaw: -0.5, chin: -0.45, cheeks: 0.3, eyeSize: 0.55, eyeTilt: 0.2, brows: -0.7, noseWidth: -0.6, noseSize: -0.6, noseLength: -0.45, mouthWidth: -0.1, lips: 0.45, earSize: -0.6 }
function share(p: Persona): Sliders {
  const base = isWoman(p) ? WOMAN_FACE : {}
  return Object.fromEntries(SLIDERS.map((k) => { const from = base[k] ?? 0; return [k, from + p[k] / REACH * (1 - Math.abs(from))] })) as Sliders
}

const EYE = [0.21, -0.4, 0.19] as const
function bendFace([x, y, z]: Point, u: number, v: number, s: Sliders, beard: number, woman: boolean): Point {
  const side = Math.sign(x) || 1
  const ball = v > 0.63 && v < 0.8 && u < 0.28 && z > 0 && y < -0.28
  if (v > 0.6 && u < 0.2 && !ball) return woman ? [x * (0.76 + 0.1 * s.mouthWidth), y + 0.05, z + 0.02] : [x * (1 + 0.1 * s.mouthWidth), y, z]
  const face = 1 - ease(v, 0.5, 0.62)
  const out: Point = [x, y, z]

  const a = Math.abs(x)
  const eye = ball ? 1 : near(a, y, z, EYE, [0.24, 0.36, 0.22])
  if (eye > 0) {
    const [dx, dz] = [(a - EYE[0]) * side, z - EYE[2]]
    const grow = 1 + (ball ? 0.1 : 0.42) * s.eyeSize * eye, turn = 0.34 * s.eyeTilt * eye * side
    out[0] = side * EYE[0] + (dx * Math.cos(turn) - dz * Math.sin(turn)) * grow + side * 0.058 * s.eyeGap * eye
    out[2] = EYE[2] + (dx * Math.sin(turn) + dz * Math.cos(turn)) * grow
  }
  if (ball) return out

  const low = 1 - ease(z, -0.3, 0.12)
  const wide = (0.2 * s.jaw + 0.13 * s.weight) * low * face
  out[0] += x * wide
  const chin = near(x, y, z, [0, -0.4, -0.52], [0.34, 0.42, 0.3]) * face
  out[2] -= 0.14 * s.chin * chin
  out[1] -= 0.045 * s.chin * chin
  const under = near(x, y, z, [0, -0.12, -0.62], [0.42, 0.42, 0.24])
  out[2] -= 0.07 * Math.max(0, s.weight) * under
  out[1] -= 0.05 * Math.max(0, s.weight) * under
  const cheek = near(a, y, z, [0.34, -0.34, -0.08], [0.26, 0.34, 0.3])
  const puff = 0.08 * s.cheeks + 0.045 * s.weight
  out[0] += side * puff * cheek
  out[1] -= puff * 0.6 * cheek

  const nose = near(x, y, z, [0, -0.54, -0.02], [0.2, 0.22, 0.2])
  out[0] += x * (s.noseWidth > 0 ? 0.7 : 0.42) * s.noseWidth * nose
  out[2] -= 0.06 * s.noseLength * near(x, y, z, [0, -0.58, -0.05], [0.18, 0.24, 0.24])
  out[1] -= 0.09 * s.noseSize * near(x, y, z, [0, -0.6, 0.03], [0.16, 0.24, 0.26])

  const mouth = near(x, y, z, [0, -0.46, -0.255], [0.36, 0.26, 0.17])
  out[0] += x * 0.32 * s.mouthWidth * mouth
  const lips = near(x, y, z, [0, -0.5, -0.255], [0.25, 0.2, 0.12])
  out[2] += (z + 0.255) * 0.75 * s.lips * lips
  out[1] -= 0.03 * s.lips * lips

  const ear = 1 - ease(Math.hypot((Math.abs(u - 0.5) - 0.252) / 0.045, (v - 0.362) / 0.066), 0.5, 1)
  if (ear > 0) {
    const grow = 0.38 * s.earSize * ear
    out[0] += (x - side * 0.47) * grow + side * Math.max(0, y - 0.03) * 0.75 * s.earAngle * ear
    out[1] += (y - 0.08) * grow
    out[2] += (z - 0.1) * grow
  }
  if (woman) {
    const neck = ease(-z, 0.25, 0.6) * (1 - ease(-z, 0.85, 1.05)) * ease(y, -0.3, -0.05)
    out[0] -= x * 0.24 * neck
    out[1] -= (y - 0.28) * 0.2 * neck
    out[0] -= x * (0.05 * low + 0.14 * chin) * face
    out[1] -= 0.035 * chin * face
    out[2] += 0.03 * under + 0.06 * Math.max(0, -0.12 - z) * (1 - neck) * face
    out[2] += Math.max(0, a - 0.05) * 0.24 * mouth + 0.03 * near(a, y, z, [0.24, -0.46, 0.4], [0.24, 0.3, 0.16])
  }
  if (beard) {
    const hairy = near(x, y, z, [0, -0.32, -0.48], [0.5, 0.45, 0.3]) * face
    out[1] -= beard * hairy
    out[2] -= beard * hairy
  }
  return out
}

interface Parts { torso: number; arm: number; leg: number; neck: number }
function partsOf(mesh: THREE.SkinnedMesh, g: THREE.BufferGeometry): Parts[] {
  const kinds = mesh.skeleton.bones.map((b): [keyof Parts, number] | null => {
    if (/Neck/.test(b.name)) return ['neck', 1]
    if (/Thigh/.test(b.name)) return ['leg', 1]
    if (/Calf/.test(b.name)) return ['leg', 0.5]
    if (/UpperArm/.test(b.name)) return ['arm', 1]
    if (/Forearm/.test(b.name)) return ['arm', 0.6]
    return /Pelvis|Spine|Clavicle|Bip01$/.test(b.name) ? ['torso', 1] : null
  })
  const { skinIndex, skinWeight, position } = g.attributes
  return Array.from({ length: position.count }, (_, i) => {
    const parts: Parts = { torso: 0, arm: 0, leg: 0, neck: 0 }
    for (let k = 0; k < 4; k++) {
      const kind = kinds[skinIndex.getComponent(i, k)]
      if (kind) parts[kind[0]] += kind[1] * skinWeight.getComponent(i, k)
    }
    return parts
  })
}
function fatten([x, y, z]: Point, n: Point, { torso, arm, leg, neck }: Parts, weight: number): Point {
  const s = weight > 0 ? weight : weight * 0.55
  const hump = (at: number, wide: number) => Math.exp(-(((z - at) / wide) ** 2))
  const belly = hump(0.2, 0.2), chest = hump(0.6, 0.2), front = ease(-y, -0.05, 0.12)
  const limb = 0.034 * leg * ease(z, -0.85, -0.2) + 0.024 * arm + 0.018 * neck
  return [
    x + s * (x * torso * (0.36 * belly + 0.13 * chest) + n[0] * limb),
    y + s * (torso * (y * 0.2 * belly - front * (0.12 * belly + 0.03 * chest)) + n[1] * limb),
    z + s * n[2] * limb * 0.5,
  ]
}
const hump = (z: number, at: number, wide: number) => Math.exp(-(((z - at) / wide) ** 2))
function strengthen([x, y, z]: Point, [rx, ry, rz]: Point, n: Point, { torso, arm, leg, neck }: Parts, muscle: number): Point {
  const s = muscle > 0 ? muscle : muscle * 0.5
  const chest = hump(rz, 0.55, 0.2), limb = 0.03 * arm + 0.014 * leg + 0.02 * neck
  const waist = Math.max(0, muscle) * 0.13 * torso * hump(rz, 0.16, 0.17)
  return [x + s * (rx * torso * 0.17 * chest + n[0] * limb) - rx * waist, y + s * (n[1] * (0.022 * torso * chest + limb)) - ry * waist, z + s * n[2] * limb * 0.5]
}
function womanize([x, y, z]: Point, [rx, ry, rz]: Point, n: Point, { torso, arm, leg, neck }: Parts): Point {
  const front = ease(-ry, -0.02, 0.1), a = Math.abs(rx)
  const bust = near(a, 0, rz, [0.1, 0, 0.56], [0.13, 1, 0.17]) * front * torso
  const waist = hump(rz, 0.31, 0.16), hips = hump(rz, 0.02, 0.14), body = Math.min(1, torso + leg)
  const slim = 0.024 * arm + 0.02 * neck + 0.02 * leg * ease(-rz, 0.1, 0.5)
  const foot = ease(-rz, 0.8, 0.88), together = 0.16 * ease(-rz, 0.1, 0.6)
  return [
    x + rx * (torso * (-0.36 * waist - 0.24 * ease(rz, 0.5, 0.8)) + 0.13 * hips * body - together) - n[0] * (slim + 0.008 * foot),
    y - 0.05 * bust - ry * (torso * (0.32 * waist + 0.18 * hump(rz, 0.85, 0.2)) + 0.14 * foot) - n[1] * slim,
    z - n[2] * slim * 0.5,
  ]
}

class Shape {
  private rest: Float32Array
  private restNormal: Float32Array
  private smooth: Float32Array
  private at: THREE.BufferAttribute
  private normal: THREE.BufferAttribute
  private twin: Uint32Array

  constructor(private g: THREE.BufferGeometry) {
    const { position: p, normal: n } = g.attributes
    const read = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => Float32Array.from({ length: a.count * 3 }, (_, i) => a.getComponent(Math.floor(i / 3), i % 3))
    this.rest = read(p)
    this.restNormal = read(n)
    this.at = new THREE.BufferAttribute(this.rest.slice(), 3)
    this.normal = new THREE.BufferAttribute(this.restNormal.slice(), 3)
    g.setAttribute('position', this.at)
    g.setAttribute('normal', this.normal)
    const first = new Map<string, number>()
    this.twin = Uint32Array.from({ length: p.count }, (_, i) => {
      const key = [0, 1, 2].map((k) => Math.round(this.rest[i * 3 + k] * 4000)).join()
      if (!first.has(key)) first.set(key, i)
      return first.get(key)!
    })
    this.smooth = this.bulge()
  }

  bend(move: (at: Point, normal: Point, i: number) => Point) {
    const { rest, restNormal: n } = this
    for (let i = 0; i < rest.length; i += 3) this.at.array.set(move([rest[i], rest[i + 1], rest[i + 2]], [n[i], n[i + 1], n[i + 2]], i / 3), i)
    const now = this.bulge()
    for (let i = 0; i < n.length; i += 3) {
      const [x, y, z] = [0, 1, 2].map((k) => n[i + k] + now[i + k] - this.smooth[i + k])
      const l = Math.hypot(x, y, z) || 1
      this.normal.setXYZ(i / 3, x / l, y / l, z / l)
    }
    this.at.needsUpdate = this.normal.needsUpdate = true
  }

  normals(): Float32Array { return this.smooth }

  private bulge(): Float32Array {
    const { twin } = this, p = this.at.array, index = this.g.index!, sum = new Float32Array(p.length)
    for (let t = 0; t < index.count; t += 3) {
      const [a, b, c] = [index.getX(t) * 3, index.getX(t + 1) * 3, index.getX(t + 2) * 3]
      const [ux, uy, uz, vx, vy, vz] = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2], p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]]
      const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
      for (const v of [a, b, c]) { const j = twin[v / 3] * 3; sum[j] += x; sum[j + 1] += y; sum[j + 2] += z }
    }
    const out = new Float32Array(p.length)
    for (let i = 0; i < p.length; i += 3) {
      const j = twin[i / 3] * 3, l = Math.hypot(sum[j], sum[j + 1], sum[j + 2]) || 1
      out[i] = sum[j] / l; out[i + 1] = sum[j + 1] / l; out[i + 2] = sum[j + 2] / l
    }
    return out
  }
}

const onSkull = (u: number, v: number) => u > 0.2 && v > 0.69
const onTemple = (u: number, v: number) => v < 0.22 && Math.abs(u - 0.5) > 0.2
interface HeadParts { head: THREE.BufferGeometry; whole: THREE.BufferGeometry; all: number[]; skull: number[] }

function closeSkull(head: THREE.SkinnedMesh, whole: THREE.BufferGeometry) {
  const { uv } = head.geometry.attributes, all = Array.from({ length: uv.count }, (_, i) => i)
  const parts = { head: head.geometry, whole, all, skull: all.filter((i) => onSkull(uv.getX(i), uv.getY(i))) }
  joinSkullToFace(parts)
  closeCrown(parts)
  smoothSeam(parts)
  flattenFolds(head.material as THREE.MeshStandardMaterial)
}

function faceRim(whole: THREE.BufferGeometry): THREE.Line3[] {
  const { position, uv } = whole.attributes, index = whole.index!, open = new Map<string, [number, number]>()
  for (let t = 0; t < index.count; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
    const ends: [number, number] = [index.getX(t + a), index.getX(t + b)]
    if (ends.some((i) => uv.getY(i) > 0.34 || onTemple(uv.getX(i), uv.getY(i)))) continue
    const id = ends.sort((x, y) => x - y).join()
    if (!open.delete(id)) open.set(id, ends)
  }
  return [...open.values()].map(([a, b]) => new THREE.Line3(new THREE.Vector3().fromBufferAttribute(position, a), new THREE.Vector3().fromBufferAttribute(position, b)))
}

const HEM_REACH = 0.09
function joinSkullToFace({ head, whole, skull }: HeadParts) {
  const { position, uv } = head.attributes, rim = faceRim(whole)
  const spot = new THREE.Vector3(), best = new THREE.Vector3(), from = new THREE.Vector3()
  for (const i of skull) {
    if (uv.getY(i) < 0.95) continue
    from.fromBufferAttribute(whole.attributes.position, i)
    let gap = HEM_REACH
    for (const side of rim) {
      const d = side.closestPointToPoint(from, true, spot).distanceTo(from)
      if (d < gap) { gap = d; best.copy(spot) }
    }
    if (gap < HEM_REACH) position.setXYZ(i, best.x, best.y, best.z)
  }
}

function closeCrown({ head, skull }: HeadParts) {
  const { position, uv } = head.attributes, spot = new THREE.Vector3()
  // The eyes use the same part of the texture, up to u 0.25.
  const hole = skull.filter((i) => uv.getY(i) < 0.74 && uv.getX(i) > 0.255)
  const middle = hole.reduce((sum, i) => sum.add(spot.fromBufferAttribute(position, i)), new THREE.Vector3()).divideScalar(hole.length)
  for (const i of hole) position.setXYZ(i, middle.x, middle.y, middle.z)
}

function smoothSeam({ head, whole, all }: HeadParts) {
  const { uv, normal } = head.attributes, { position } = whole.attributes
  const key = (i: number) => [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 3000)).join()
  const round = new Shape(head).normals(), seam = new Set(all.filter((i) => onSkull(uv.getX(i), uv.getY(i)) || onTemple(uv.getX(i), uv.getY(i))).map(key))
  const smooth = new THREE.BufferAttribute(new Float32Array(uv.count * 3), 3)
  for (const i of all) {
    if (seam.has(key(i))) smooth.setXYZ(i, round[i * 3], round[i * 3 + 1], round[i * 3 + 2])
    else smooth.setXYZ(i, normal.getX(i), normal.getY(i), normal.getZ(i))
  }
  head.setAttribute('normal', smooth)
}

const flat = new WeakMap<object, THREE.Texture>()
function flattenFolds(m: THREE.MeshStandardMaterial) {
  const image = m.normalMap!.image as ImageBitmap
  const made = flat.get(image)
  if (made) { m.normalMap = made; return }
  const c = document.createElement('canvas')
  c.width = image.width
  c.height = image.height
  const g = c.getContext('2d')!
  g.drawImage(image, 0, 0)
  g.fillStyle = '#8080ff'
  g.fillRect(0.272 * c.width, 0.69 * c.height, c.width, c.height)
  g.fillRect(0.2 * c.width, 0.8 * c.height, c.width, c.height)
  m.normalMap = new THREE.CanvasTexture(c)
  m.normalMap.flipY = false
  flat.set(image, m.normalMap)
}

/** The average colors in outfit.ts and cara.webp. Change them with those files. */
const BODY_SKIN = '#7c563e', IRIS = '#4a2f1f'
type Colors = Record<'uSkin' | 'uHair' | 'uIris', { value: THREE.Color }>
function dye(m: THREE.MeshStandardMaterial, mask: THREE.Texture, colors: Colors, onlySkin: boolean) {
  const rest = onlySkin ? '' : ' * mix(vec3(1.), uIris, k.b); diffuseColor.rgb = mix(diffuseColor.rgb, uHair, 1. - pow(1. - k.g, 2.2))'
  const shared = m.onBeforeCompile
  m.onBeforeCompile = (shader, renderer) => {
    shared.call(m, shader, renderer)
    Object.assign(shader.uniforms, colors, { uMask: { value: mask } })
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uMask;\nuniform vec3 uSkin, uHair, uIris;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n{ vec3 k = texture2D(uMask, vMapUv).rgb; diffuseColor.rgb *= mix(vec3(1.), uSkin, k.r)' + rest + '; }')
  }
  m.customProgramCacheKey = () => `rasgos${onlySkin}`
}
const tint = (color: string, base: string) => { const [a, b] = [new THREE.Color(color), new THREE.Color(base)]; return new THREE.Color(a.r / b.r, a.g / b.g, a.b / b.b) }

export class Features {
  private face: Shape
  private torso: { shape: Shape; parts: Parts[] }[]
  private mask: Mask
  private paint: Paint | null = null
  private head: Colors = { uSkin: { value: new THREE.Color() }, uHair: { value: new THREE.Color() }, uIris: { value: new THREE.Color() } }
  private body: Colors = { uSkin: { value: new THREE.Color() }, uHair: this.head.uHair, uIris: this.head.uIris }
  private strand = { uStrand: { value: new THREE.Color() }, uDepth: { value: 1 } }
  private skin: THREE.MeshStandardMaterial
  private uv: THREE.BufferAttribute | THREE.InterleavedBufferAttribute
  private last: Partial<Persona> = {}

  /** Make Outfit and Head first: both change the meshes that this class reads. */
  constructor(head: THREE.SkinnedMesh, body: THREE.SkinnedMesh, whole: THREE.BufferGeometry, private clean: THREE.Texture, bare: THREE.Texture, hair: THREE.MeshPhysicalMaterial, private size: number) {
    this.uv = head.geometry.attributes.uv
    closeSkull(head, whole)
    this.face = new Shape(head.geometry)
    this.torso = [body, ...body.children].filter((o) => o instanceof THREE.SkinnedMesh && o.visible).map((o) => {
      const { geometry } = o as THREE.SkinnedMesh
      return { shape: new Shape(geometry), parts: partsOf(body, geometry) }
    })
    this.mask = new Mask(size)
    const m = head.material as THREE.MeshStandardMaterial
    m.map = clean
    this.skin = m
    dye(m, this.mask.texture, this.head, false)
    dye(body.material as THREE.MeshStandardMaterial, bare, this.body, true)
    const shared = hair.onBeforeCompile
    hair.onBeforeCompile = (shader, renderer) => {
      shared.call(hair, shader, renderer)
      Object.assign(shader.uniforms, this.strand)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uStrand;\nuniform float uDepth;')
        .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = uStrand * pow(diffuseColor.g / 0.0112, uDepth);')
    }
  }

  wear(p: Persona) {
    const changed = (...keys: (keyof Persona)[]) => keys.some((k) => p[k] !== this.last[k])
    const s = share(p)
    this.head.uSkin.value.copy(tint(SKINS[p.skin], FACE_SKIN))
    this.body.uSkin.value.copy(tint(SKINS[p.skin], BODY_SKIN))
    this.head.uIris.value.copy(tint(EYE_COLORS[p.eyeColor], IRIS))
    this.head.uHair.value.set(HAIR_COLORS[p.hairColor]).multiplyScalar(0.8)
    this.strand.uStrand.value.set(HAIR_COLORS[p.hairColor])
    this.strand.uDepth.value = lerp(1, 0.3, ease(this.strand.uStrand.value.g, 0.02, 0.3))
    if (changed('hair', 'beard', 'brows', 'body')) this.mask.draw(p, s.brows)
    if (changed('body', 'mark')) this.skin.map = this.painted(p)
    const bulk = BEARDS[p.beard] === 'full' ? 0.035 : 0
    this.face.bend((at, _, i) => bendFace(at, this.uv.getX(i), this.uv.getY(i), s, bulk, isWoman(p)))
    if (changed('weight', 'muscle', 'body')) for (const { shape, parts } of this.torso) shape.bend((rest, n, i) => {
      const at = strengthen(fatten(rest, n, parts[i], s.weight), rest, n, parts[i], s.muscle)
      return isWoman(p) ? womanize(at, rest, n, parts[i]) : at
    })
    this.last = { ...p }
  }

  private painted(p: Persona): THREE.Texture {
    if (!isWoman(p) && MARKS[p.mark] === 'none') return this.clean
    this.paint ??= new Paint(this.clean, this.size)
    this.paint.draw(p)
    return this.paint.texture
  }
}
