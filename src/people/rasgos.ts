import * as THREE from 'three'
import { BEARDS, EYE_COLORS, HAIRS, HAIR_COLORS, type Persona, REACH, SKINS, type Slider } from '../persona'
import { seeded } from '../rules'

// The features that a player can change. Shapes move the points of the model once per change, and colors are numbers
// in the shader, so a finished character costs the same per frame as the one of the solo game.
// Face, in the space of the head mesh: x to the sides, -y to the front, z up. Eyes at z 0.19, mouth at -0.255, chin at -0.55.

const { lerp, smoothstep: ease } = THREE.MathUtils
/** 1 at the center of an egg shape, 0 at its skin. */
const near = (x: number, y: number, z: number, [cx, cy, cz]: readonly number[], [rx, ry, rz]: readonly number[]) => 1 - ease(Math.hypot((x - cx) / rx, (y - cy) / ry, (z - cz) / rz), 0, 1)

type Point = [x: number, y: number, z: number]
type Sliders = Record<Slider, number>
const share = (p: Persona): Sliders => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v / REACH])) as Sliders

const EYE = [0.21, -0.4, 0.19] as const
function bendFace([x, y, z]: Point, u: number, v: number, s: Sliders, beard: number): Point {
  const side = Math.sign(x) || 1
  const ball = v > 0.63 && v < 0.8 && u < 0.28 && z > 0 && y < -0.28
  if (v > 0.6 && u < 0.2 && !ball) return [x * (1 + 0.1 * s.mouthWidth), y, z]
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
  if (beard) {
    const hairy = near(x, y, z, [0, -0.32, -0.48], [0.5, 0.45, 0.3]) * face
    out[1] -= beard * hairy
    out[2] -= beard * hairy
  }
  return out
}

/** Share of each part of the body in a point, from the bones that move it. */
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
/** Body: x to the sides, -y to the front, z from -1 at the feet to 1. Fat goes to the belly first, and thin has less room. */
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

/** Moves the points of a shape and turns its normals by the same amount. */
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
    // Points that a seam of the picture splits count as one, or the light would show the seam.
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
/** The top of the head was a cap. Hair hides its edge, but a bald head needs one surface with no folds. */
function closeSkull(head: THREE.SkinnedMesh, whole: THREE.BufferGeometry) {
  const { position, uv, normal } = head.geometry.attributes, was = whole.attributes.position
  const key = (i: number) => [was.getX(i), was.getY(i), was.getZ(i)].map((v) => Math.round(v * 3000)).join()
  const all = Array.from({ length: uv.count }, (_, i) => i), top = all.filter((i) => onSkull(uv.getX(i), uv.getY(i)))
  // The brim of the cap was between the hem and the forehead, so the hem goes to the nearest place of the edge of the face.
  const sides = new Map<string, [number, number]>(), index = whole.index!
  for (let t = 0; t < index.count; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
    const ends: [number, number] = [index.getX(t + a), index.getX(t + b)]
    if (ends.some((i) => uv.getY(i) > 0.34 || onTemple(uv.getX(i), uv.getY(i)))) continue
    const id = ends.sort((x, y) => x - y).join()
    if (!sides.delete(id)) sides.set(id, ends)
  }
  const rims = [...sides.values()].map(([a, b]) => new THREE.Line3(new THREE.Vector3().fromBufferAttribute(was, a), new THREE.Vector3().fromBufferAttribute(was, b)))
  const spot = new THREE.Vector3(), best = new THREE.Vector3(), from = new THREE.Vector3()
  for (const i of top) {
    if (uv.getY(i) < 0.95) continue
    from.fromBufferAttribute(was, i)
    let gap = 0.09
    for (const rim of rims) {
      const d = rim.closestPointToPoint(from, true, spot).distanceTo(from)
      if (d < gap) { gap = d; best.copy(spot) }
    }
    if (gap < 0.09) position.setXYZ(i, best.x, best.y, best.z)
  }
  // The button of the cap was on a small hole. The eyes are in the same part of the picture, up to u 0.25.
  const hole = top.filter((i) => uv.getY(i) < 0.74 && uv.getX(i) > 0.255), middle = hole.reduce((sum, i) => sum.add(spot.fromBufferAttribute(position, i)), new THREE.Vector3()).divideScalar(hole.length)
  for (const i of hole) position.setXYZ(i, middle.x, middle.y, middle.z)
  const round = new Shape(head.geometry).normals()
  const flat = new THREE.BufferAttribute(new Float32Array(uv.count * 3), 3)
  const rim = new Set(all.filter((i) => onSkull(uv.getX(i), uv.getY(i)) || onTemple(uv.getX(i), uv.getY(i))).map(key))
  for (const i of all) {
    if (rim.has(key(i))) flat.setXYZ(i, round[i * 3], round[i * 3 + 1], round[i * 3 + 2])
    else flat.setXYZ(i, normal.getX(i), normal.getY(i), normal.getZ(i))
  }
  head.geometry.setAttribute('normal', flat)
  const m = head.material as THREE.MeshStandardMaterial, folds = m.normalMap!, image = folds.image as ImageBitmap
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
}

type Pen = CanvasRenderingContext2D
type Spot = readonly [u: number, v: number]
const LIPS = [0.5, 0.404, 0.051, 0.0165] as const
const path = (g: Pen, points: readonly Spot[]) => { g.beginPath(); for (const [u, v] of points) g.lineTo(u, v); g.closePath() }
const both = (half: readonly Spot[]): Spot[] => [...half, ...half.map(([u, v]): Spot => [1 - u, v]).reverse()]
const FULL = both([[0.305, 0.31], [0.333, 0.31], [0.35, 0.395], [0.41, 0.4], [0.44, 0.376], [0.5, 0.37]]).concat([[0.7, 0.43], [0.63, 0.515], [0.56, 0.55], [0.44, 0.55], [0.37, 0.515], [0.3, 0.43]])
const TASH = both([[0.428, 0.42], [0.436, 0.386], [0.47, 0.371], [0.5, 0.374]]).concat([[0.56, 0.405], [0.5, 0.392], [0.44, 0.405]])
const CHIN = both([[0.425, 0.43], [0.434, 0.385], [0.47, 0.371], [0.5, 0.374]]).concat([[0.578, 0.47], [0.565, 0.535], [0.5, 0.548], [0.435, 0.535], [0.422, 0.47]])
/** Sides of the head, with the sideburn in front of the ear and the nape behind it. */
const SIDES: readonly Spot[] = [[-0.1, -0.1], [0.37, -0.1], [0.37, 0.15], [0.342, 0.21], [0.335, 0.3], [0.318, 0.335], [0.297, 0.34], [0.287, 0.305], [0.268, 0.292], [0.24, 0.296], [0.213, 0.32], [0.2, 0.39], [0.165, 0.45], [-0.1, 0.45]]

/** Red says where the skin color goes, green where the hair color goes, and blue where the eye color goes. */
class Mask {
  readonly texture: THREE.CanvasTexture
  private g: Pen

  constructor(size: number) {
    const c = document.createElement('canvas')
    c.width = c.height = size
    this.g = c.getContext('2d')!
    this.texture = new THREE.CanvasTexture(c)
    this.texture.flipY = false
    this.texture.anisotropy = 4
  }

  draw({ hair, beard, brows }: Persona) {
    const { g } = this, size = g.canvas.width, style = HAIRS[hair], r = seeded(17)
    g.setTransform(size, 0, 0, size, 0, 0)
    g.globalCompositeOperation = 'source-over'
    g.fillStyle = '#f00'
    g.fillRect(0, 0, 1, 1)
    g.fillStyle = '#000'
    path(g, [[0, 0.585], [0.12, 0.585], [0.197, 0.63], [0.197, 1], [0, 1]])
    g.fill()
    g.beginPath(); g.ellipse(0.193, 0.717, 0.08, 0.055, 0, 0, 7); g.fill()
    g.fillStyle = 'rgba(0,0,0,.45)'
    g.beginPath(); g.ellipse(...LIPS, 0, 0, 7); g.fill()
    g.globalCompositeOperation = 'lighter'
    g.fillStyle = '#00f'
    g.beginPath(); g.arc(0.1885, 0.7155, 0.0175, 0, 7); g.fill()
    g.lineCap = 'round'

    const hairs = (area: readonly Spot[], count: number, alpha: number, long: number, thick: number, sway = 0.4) => {
      const [us, vs] = [area.map(([u]) => u), area.map(([, v]) => v)]
      const [u0, v0, u1, v1] = [Math.max(0, Math.min(...us)), Math.max(0, Math.min(...vs)), Math.min(1, Math.max(...us)), Math.min(1, Math.max(...vs))]
      const shape = new Path2D()
      for (const [u, v] of area) shape.lineTo(u, v)
      g.lineWidth = thick
      g.strokeStyle = `rgba(0,255,0,${alpha})`
      g.beginPath()
      for (let i = 0; i < count; i++) {
        const u = u0 + r() * (u1 - u0), v = v0 + r() * (v1 - v0)
        if (Math.hypot((u - LIPS[0]) / LIPS[2], (v - LIPS[1]) / LIPS[3]) < 1.02) continue
        const [ju, jv] = [u + (r() - 0.5) * 0.014, v + (r() - 0.5) * 0.014]
        if (!g.isPointInPath(shape, ju * size, jv * size)) continue
        g.moveTo(u, v)
        g.lineTo(u + (r() - 0.5) * long * sway + (u - 0.5) * long * 0.4, v + long * (0.6 + r() * 0.5))
        if (i % 40 === 39) { g.stroke(); g.beginPath() }
      }
      g.stroke()
    }

    if (style !== 'bald') {
      const thin = style === 'buzz' || style === 'mohawk'
      for (const flip of [1, -1]) {
        g.save()
        if (flip < 0) { g.translate(1, 0); g.scale(-1, 1) }
        path(g, SIDES)
        g.fillStyle = `rgba(0,255,0,${thin ? 0.62 : 0.8})`
        g.fill()
        g.restore()
      }
      g.fillStyle = `rgba(0,255,0,${thin ? 0.62 : 1})`
      g.fillRect(0.272, 0.69, 0.728, 0.31)
      g.fillRect(0.2, 0.8, 0.072, 0.2)
      for (const area of [SIDES, SIDES.map(([u, v]): Spot => [1 - u, v])]) hairs(area, 2600, 0.5, 0.022, 0.0018)
      if (thin) hairs([[0.2, 0.69], [1, 0.69], [1, 1], [0.2, 1]], 3600, 0.4, 0.008, 0.0016, 1)
    }
    const kind = BEARDS[beard]
    if (kind === 'stubble') hairs(FULL, 5200, 0.42, 0.0035, 0.0015, 1)
    if (kind === 'moustache') hairs(TASH, 1500, 0.6, 0.011, 0.0018, 0.8)
    if (kind === 'goatee') { hairs(CHIN, 3600, 0.55, 0.013, 0.0018); hairs(FULL, 1800, 0.25, 0.0035, 0.0015, 1) }
    if (kind === 'full') hairs(FULL, 9000, 0.6, 0.014, 0.0019)
    this.brows(1 + 0.75 * brows / REACH, r)
    this.texture.needsUpdate = true
  }

  private brows(thick: number, r: () => number) {
    const { g } = this
    g.strokeStyle = 'rgba(0,255,0,.62)'
    g.lineWidth = 0.0016
    g.beginPath()
    for (const side of [-1, 1]) for (let i = 0; i < 260; i++) {
      const k = r(), at = 0.024 + 0.094 * k
      const arch = 0.2525 - 0.0135 * Math.sin(Math.min(1, k * 1.35) * Math.PI * 0.62) + 0.011 * ease(k, 0.6, 1)
      const tall = 0.0062 * thick * (1 - 0.65 * ease(k, 0.45, 1)) * ease(k, -0.12, 0.14)
      const v = arch + (r() - 0.5) * 2 * tall
      g.moveTo(0.5 + side * at, v)
      g.lineTo(0.5 + side * (at + 0.007 + r() * 0.005), v - 0.004 * (1 - k * 1.6))
    }
    g.stroke()
  }
}

/** Average skin of cara.webp and of the clothes painter in outfit.ts. The color of the player divides by it. */
const FACE_SKIN = '#966442', BODY_SKIN = '#7c563e', IRIS = '#4a2f1f'
type Colors = Record<'uSkin' | 'uHair' | 'uIris', { value: THREE.Color }>
function dye(m: THREE.MeshStandardMaterial, mask: THREE.Texture, colors: Colors, onlySkin: boolean) {
  const rest = onlySkin ? '' : ' * mix(vec3(1.), uIris, k.b); diffuseColor.rgb = mix(diffuseColor.rgb, uHair, 1. - pow(1. - k.g, 2.2))'
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, colors, { uMask: { value: mask } })
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uMask;\nuniform vec3 uSkin, uHair, uIris;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n{ vec3 k = texture2D(uMask, vMapUv).rgb; diffuseColor.rgb *= mix(vec3(1.), uSkin, k.r)' + rest + '; }')
  }
  m.customProgramCacheKey = () => `rasgos${onlySkin}`
}
const over = (color: string, base: string) => { const [a, b] = [new THREE.Color(color), new THREE.Color(base)]; return new THREE.Color(a.r / b.r, a.g / b.g, a.b / b.b) }

export class Features {
  private face: Shape
  private torso: { shape: Shape; parts: Parts[] }[]
  private mask: Mask
  private head: Colors = { uSkin: { value: new THREE.Color() }, uHair: { value: new THREE.Color() }, uIris: { value: new THREE.Color() } }
  private body: Colors = { uSkin: { value: new THREE.Color() }, uHair: this.head.uHair, uIris: this.head.uIris }
  private strand = { uStrand: { value: new THREE.Color() }, uDepth: { value: 1 } }
  private uv: THREE.BufferAttribute | THREE.InterleavedBufferAttribute
  private last: Partial<Persona> = {}

  /** Call it after Outfit and Head, with the clothes on. `whole` is the head as the file has it, and `skin` the picture with the bare skin of the body in red. */
  constructor(head: THREE.SkinnedMesh, body: THREE.SkinnedMesh, whole: THREE.BufferGeometry, clean: THREE.Texture, skin: THREE.Texture, hair: THREE.MeshPhysicalMaterial, size: number) {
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
    dye(m, this.mask.texture, this.head, false)
    dye(body.material as THREE.MeshStandardMaterial, skin, this.body, true)
    // The picture has black strands. Light hair with the same depth looks like metal.
    hair.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.strand)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uStrand;\nuniform float uDepth;')
        .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = uStrand * pow(diffuseColor.g / 0.0112, uDepth);')
    }
  }

  wear(p: Persona) {
    const changed = (...keys: (keyof Persona)[]) => keys.some((k) => p[k] !== this.last[k])
    const s = share(p)
    this.head.uSkin.value.copy(over(SKINS[p.skin], FACE_SKIN))
    this.body.uSkin.value.copy(over(SKINS[p.skin], BODY_SKIN))
    this.head.uIris.value.copy(over(EYE_COLORS[p.eyeColor], IRIS))
    this.head.uHair.value.set(HAIR_COLORS[p.hairColor]).multiplyScalar(0.8)
    this.strand.uStrand.value.set(HAIR_COLORS[p.hairColor])
    this.strand.uDepth.value = lerp(1, 0.3, ease(this.strand.uStrand.value.g, 0.02, 0.3))
    if (changed('hair', 'beard', 'brows')) this.mask.draw(p)
    const bulk = BEARDS[p.beard] === 'full' ? 0.035 : 0
    this.face.bend((at, _, i) => bendFace(at, this.uv.getX(i), this.uv.getY(i), s, bulk))
    if (changed('weight')) for (const { shape, parts } of this.torso) shape.bend((at, n, i) => fatten(at, n, parts[i], s.weight))
    this.last = { ...p }
  }
}
