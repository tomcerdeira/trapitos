import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { shareUniforms } from '../core/uniforms'

const { cos, sin, PI, hypot, abs, max, min, floor } = Math
const { smoothstep, clamp } = THREE.MathUtils

type Quad = readonly [number, number, number, number]
type Row = readonly number[]
const JOINT = { still: 0, leg: 1, head: 2, tail: 3, wing: 4, neck: 5, sheet: 6 } as const
const PATTERN = { plain: 0, fur: 1, wing: 2, neck: 3, print: 4, net: 5, wood: 6, plastic: 7, leaf: 8, metal: 9 } as const
export const PROP = { hat: 1, trash: 2, bag: 3, paper: 4 } as const
export const EAR = { floppy: 1, pointed: 2 } as const
export const WING = { folded: 1, open: 2 } as const
/** Height of the pigeon's soles over its origin. */
export const SOLE = .03
export const MARKING = { under: 0, saddle: 1, patches: 2, tabby: 3 } as const

interface Look {
  color?: THREE.ColorRepresentation
  coat?: number
  mark?: number
  rough?: number
  metal?: number
  pattern?: number
  only?: number
  rig?: Quad
  pivot?: Quad
}
type Paint = Look | ((p: THREE.Vector3, along: number, angle: number) => Look)
interface Loft { rows: readonly Row[]; rings: number; sides: number; paint: Paint; ref?: Row; mirror?: boolean; hollow?: boolean }

const ZERO: Quad = [0, 0, 0, 0]
const X: Row = [1, 0, 0]
const Z: Row = [0, 0, 1]

function spline(rows: readonly Row[], t: number): number[] {
  const at = t * (rows.length - 1), i = min(rows.length - 2, floor(at)), k = at - i
  const [a, b, c, d] = [rows[max(0, i - 1)], rows[i], rows[i + 1], rows[min(rows.length - 1, i + 2)]]
  return b.map((q, n) => q + .5 * k * (c[n] - a[n] + k * (2 * a[n] - 5 * q + 4 * c[n] - d[n] + k * (3 * (q - c[n]) + d[n] - a[n]))))
}

class Form {
  private data = { position: [] as number[], normal: [] as number[], aHue: [] as number[], aSkin: [] as number[], aLine: [] as number[], aRig: [] as number[], aPivot: [] as number[] }
  private index: number[] = []

  get vertices() { return this.data.position.length / 3 }

  private piece(g: THREE.BufferGeometry, lines: readonly number[], where: readonly number[], paint: Paint) {
    const { data } = this, base = this.vertices, hue = new THREE.Color(), p = new THREE.Vector3()
    const at = g.attributes.position, n = g.attributes.normal
    for (let i = 0; i < at.count; i++) {
      p.fromBufferAttribute(at, i)
      const look = typeof paint === 'function' ? paint(p, where[i * 2] ?? 0, where[i * 2 + 1] ?? 0) : paint
      hue.set(look.color ?? '#fff')
      data.position.push(p.x, p.y, p.z)
      data.normal.push(n.getX(i), n.getY(i), n.getZ(i))
      data.aHue.push(hue.r, hue.g, hue.b)
      data.aSkin.push(look.coat ?? 0, look.mark ?? 0, look.rough ?? .8, look.metal ?? 0)
      data.aLine.push(lines[i * 2] ?? p.x, lines[i * 2 + 1] ?? p.z, look.pattern ?? 0, look.only ?? 0)
      data.aRig.push(...look.rig ?? ZERO)
      data.aPivot.push(...look.pivot ?? ZERO)
    }
    const { index } = g
    for (let i = 0; i < (index ? index.count : at.count); i++) this.index.push(base + (index ? index.getX(i) : i))
    return this
  }

  private raw(position: number[], index: number[], lines: number[], where: number[], paint: Paint) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    g.setIndex(index)
    g.computeVertexNormals()
    return this.piece(g, lines, where, paint)
  }

  /** Each row: center x, y, z, half width, radius up, radius down. */
  loft({ rows, rings, sides, paint, ref = X, mirror = false, hollow = false }: Loft) {
    const position: number[] = [], index: number[] = [], lines: number[] = [], where: number[] = []
    const side = new THREE.Vector3(), up = new THREE.Vector3(), t = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Vector3(), last = new THREE.Vector3()
    const put = (s: number, a: number, run: number, r: number) => {
      position.push(mirror ? -q.x : q.x, q.y, q.z)
      lines.push(abs(atanTop(a)) * r, run)
      where.push(s, a)
    }
    let run = 0
    for (let i = 0; i < rings; i++) {
      const s = i / (rings - 1), row = spline(rows, s)
      const [a, b] = [spline(rows, max(0, s - .02)), spline(rows, min(1, s + .02))]
      t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()
      side.fromArray([...ref]).addScaledVector(t, -t.dot(side)).normalize()
      up.crossVectors(t, side)
      c.set(row[0], row[1], row[2])
      if (i) run += c.distanceTo(last)
      last.copy(c)
      for (let j = 0; j < sides; j++) {
        const angle = j / sides * PI * 2
        q.copy(c).addScaledVector(side, cos(angle) * row[3]).addScaledVector(up, sin(angle) * (sin(angle) > 0 ? row[4] : row[5]))
        put(s, angle, run, max(row[3], row[4]))
        if (!i) continue
        const k = (i - 1) * sides + j, l = (i - 1) * sides + (j + 1) % sides
        index.push(k, l, k + sides, l, l + sides, k + sides)
      }
    }
    if (!hollow) for (const end of [0, rings - 1]) {
      const [x, y, z] = spline(rows, end ? 1 : 0), k = position.length / 3
      q.set(x, y, z)
      put(end ? 1 : 0, 0, end ? run : 0, 0)
      for (let j = 0; j < sides; j++) {
        const a = end * sides + j, b = end * sides + (j + 1) % sides
        index.push(...end ? [a, b, k] : [b, a, k])
      }
    }
    if (mirror) index.reverse()
    return this.raw(position, index, lines, where, paint)
  }

  patch(cols: number, rows: number, at: (u: number, v: number) => Row, paint: Paint, mirror = false) {
    const position: number[] = [], index: number[] = [], lines: number[] = [], where: number[] = []
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const [u, v] = [i / cols, j / rows], [x, y, z] = at(u, v)
      position.push(mirror ? -x : x, y, z)
      lines.push(u, v)
      where.push(u, v)
      if (!i || !j) continue
      const k = j * (cols + 1) + i, l = k - cols - 1
      index.push(l - 1, l, k - 1, l, k, k - 1)
    }
    if (mirror) index.reverse()
    return this.raw(position, index, lines, where, paint)
  }

  solid(g: THREE.BufferGeometry, look: Paint, m?: THREE.Matrix4) {
    if (m) g.applyMatrix4(m)
    this.piece(g, [], [], look)
    g.dispose()
    return this
  }

  ball(x: number, y: number, z: number, r: number, look: Paint, w = 7, h = 5, sx = 1, sy = 1, sz = 1) {
    return this.solid(new THREE.SphereGeometry(r, w, h).scale(sx, sy, sz).translate(x, y, z), look)
  }

  resize(from: number, to: number, scale: number, [x, y, z]: Row, [mx, my, mz]: Row) {
    const { position: p } = this.data
    for (let i = from * 3; i < to * 3; i += 3) {
      p[i] = x + mx + (p[i] - x) * scale
      p[i + 1] = y + my + (p[i + 1] - y) * scale
      p[i + 2] = z + mz + (p[i + 2] - z) * scale
    }
  }

  /** Without this the joint shows a crease. */
  weld(body: readonly [number, number], limb: readonly [number, number], reach: number) {
    const { position: p, normal: n } = this.data
    for (let i = limb[0] * 3; i < limb[1] * 3; i += 3) {
      let near = Infinity, k = 0
      for (let j = body[0] * 3; j < body[1] * 3; j += 3) {
        const d = hypot(p[i] - p[j], p[i + 1] - p[j + 1], p[i + 2] - p[j + 2])
        if (d < near) { near = d; k = j }
      }
      if (near > reach * 4) continue
      const out = (p[i] - p[k]) * n[k] + (p[i + 1] - p[k + 1]) * n[k + 1] + (p[i + 2] - p[k + 2]) * n[k + 2]
      const mix = 1 - smoothstep(out, 0, reach)
      const v = [0, 1, 2].map((e) => n[i + e] * (1 - mix) + n[k + e] * mix), l = hypot(...v)
      for (let e = 0; e < 3; e++) n[i + e] = v[e] / l
    }
  }

  build() {
    const g = new THREE.BufferGeometry()
    for (const [name, list] of Object.entries(this.data)) g.setAttribute(name, new THREE.Float32BufferAttribute(list, name === 'position' || name === 'normal' || name === 'aHue' ? 3 : 4))
    g.setIndex(this.index)
    return g
  }
}

const atanTop = (a: number) => { const d = a - PI / 2; return d > PI ? d - PI * 2 : d }
const wave = (x: number, y: number, z: number) => sin(x * 41 + z * 17) * sin(y * 37 + z * 29) * .6 + sin(z * 71 + x * 53 + y * 61) * .4

interface Leg { rows: readonly Row[]; hip: readonly [number, number]; knee: readonly [number, number]; bend: readonly [number, number]; top: readonly [number, number]; phase: number }
interface Beast { sides: number; rings: number; mark: (p: THREE.Vector3) => number }

function legs(f: Form, list: readonly Leg[], { sides, rings, mark }: Beast, body: readonly [number, number], reach: number) {
  for (const leg of list) for (const mirror of [false, true]) {
    const from = f.vertices
    f.loft({ rows: leg.rows, rings, sides, mirror, paint: (p) => ({
      coat: 1, mark: mark(p), pattern: PATTERN.fur, rough: .95,
      rig: [JOINT.leg, 1 - smoothstep(p.y, leg.top[0], leg.top[1]), 1 - smoothstep(p.y, leg.bend[0], leg.bend[1]), leg.phase + (mirror ? PI : 0)],
      pivot: [...leg.hip, ...leg.knee],
    }) })
    f.weld(body, [from, f.vertices], reach)
  }
}

function tail(f: Form, base: readonly [number, number], length: number, radii: readonly number[], bend: number, sides: number, rings: number, mark: number) {
  f.loft({ rows: radii.map((r, i) => [0, base[0], base[1] - length * i / (radii.length - 1), r, r, r]), rings, sides, paint: (_p, s) => ({
    coat: 1, mark: s > .8 ? mark : 0, pattern: PATTERN.fur, rough: .95, rig: [JOINT.tail, s, length, bend], pivot: [...base, 0, 0],
  }) })
}

const DOG_NECK: Quad = [.46, .22, 0, 0]
const neckBend = (p: THREE.Vector3) => smoothstep(p.z * .7 + p.y * .7, .47, .58)
const dogMark = (p: THREE.Vector3) => {
  const n = wave(p.x, p.y, p.z) * .16
  const head = p.z > .38 && p.y > .53
  if (head) return clamp(smoothstep(p.z, .405, .45) + smoothstep(.61 - p.y, 0, .03) * .8 + n, 0, 1)
  const chest = smoothstep(p.z - abs(p.x) * .6, .17, .24) * smoothstep(.52 - p.y, 0, .08)
  const belly = smoothstep(.33 - p.y, 0, .05) * smoothstep(.08 - abs(p.x), 0, .03)
  const paws = smoothstep(.15 - p.y, 0, .07)
  const back = smoothstep(p.y, .39, .44) * smoothstep(p.z, -.36, -.24) * (1 - smoothstep(p.z, .17, .28))
  return clamp(max(chest, belly, paws) - back + n, -1, 1)
}

export function dogShape() {
  const f = new Form()
  const head = (look: Look): Look => ({ rough: .95, ...look, rig: [JOINT.head, 1, 0, 0], pivot: DOG_NECK })
  const fur = (p: THREE.Vector3): Look => ({ coat: 1, mark: dogMark(p), pattern: PATTERN.fur, rough: .95 })
  f.loft({ sides: 16, rings: 16, rows: [
    [0, .425, -.318, .02, .02, .02], [0, .42, -.295, .06, .056, .066], [0, .415, -.24, .086, .076, .09], [0, .412, -.15, .082, .074, .082],
    [0, .408, -.05, .081, .074, .09], [0, .402, .06, .093, .082, .122], [0, .4, .15, .099, .094, .142], [0, .425, .215, .088, .092, .122],
    [0, .47, .256, .076, .076, .084], [0, .518, .288, .066, .066, .068], [0, .565, .32, .06, .055, .056],
  ], paint: (p) => ({ ...fur(p), rig: [JOINT.head, neckBend(p), 0, 0], pivot: DOG_NECK }) })
  const body = [0, f.vertices] as const
  const skull = f.vertices
  f.loft({ sides: 14, rings: 13, rows: [
    [0, .628, .282, .014, .014, .014], [0, .63, .305, .05, .043, .05], [0, .632, .35, .066, .053, .058], [0, .626, .392, .061, .051, .052],
    [0, .611, .421, .045, .032, .036], [0, .601, .442, .0345, .024, .025], [0, .598, .468, .0305, .0225, .021], [0, .598, .488, .0245, .0195, .017], [0, .599, .498, .01, .01, .01],
  ], paint: (p) => {
    const socket = 1 - smoothstep(hypot(abs(p.x) - .043, p.y - .638, p.z - .408), .012, .03)
    return head({ ...fur(p), coat: 1 - socket * .75, color: '#1c1512' })
  } })
  f.loft({ sides: 8, rings: 4, rows: [[0, .578, .405, .034, .012, .022], [0, .574, .438, .028, .008, .015], [0, .577, .464, .022, .006, .011], [0, .581, .481, .009, .003, .005]], paint: (p) => head({ ...fur(p), mark: 1, coat: .82, color: '#2a1a16' }) })
  f.ball(0, .61, .492, .0142, head({ color: '#0e0b0b', rough: .55 }), 8, 5, 1.1, .85, .8)
  for (const s of [-1, 1]) f.ball(s * .0438, .637, .409, .0112, head({ color: '#1c0e07', rough: .22 }))
  for (const mirror of [false, true]) {
    f.loft({ sides: 8, rings: 5, mirror, ref: Z, rows: [[.03, .666, .335, .026, .008, .008], [.055, .669, .34, .034, .008, .008], [.07, .642, .35, .037, .006, .006], [.073, .6, .36, .027, .005, .005], [.069, .57, .366, .007, .003, .003]],
      paint: (p) => head({ coat: 1, mark: -.7, color: '#3a2622', pattern: PATTERN.fur, only: EAR.floppy, rough: p.y > .66 ? .95 : .9 }) })
    f.loft({ sides: 8, rings: 5, mirror, rows: [[.036, .655, .325, .034, .012, .016], [.043, .684, .325, .033, .011, .008], [.052, .714, .327, .021, .008, .004], [.059, .742, .332, .003, .003, .003]],
      paint: (_p, _s, a) => head({ coat: sin(a) < -.4 ? .35 : 1, mark: -.7, color: '#8a6357', pattern: PATTERN.fur, only: EAR.pointed }) })
  }
  f.resize(skull, f.vertices, 1.15, [0, .6, .335], [0, -.043, -.012])
  f.loft({ sides: 16, rings: 2, hollow: true, rows: [[0, .463, .25, .0835, .0835, .0905], [0, .483, .266, .0815, .0815, .086]], paint: (p) => ({ color: '#6e231d', rough: .6, rig: [JOINT.head, neckBend(p), 0, 0], pivot: DOG_NECK }) })
  legs(f, [
    { phase: 0, hip: [.4, .15], knee: [.135, .147], bend: [.105, .17], top: [.33, .45], rows: [
      [.05, .47, .13, .03, .04, .04], [.071, .42, .152, .034, .056, .06], [.08, .35, .148, .034, .046, .05], [.081, .285, .134, .028, .031, .038], [.079, .205, .142, .0215, .022, .023],
      [.078, .135, .147, .0195, .0205, .019], [.078, .075, .145, .0165, .0165, .0165], [.079, .036, .156, .0225, .025, .021], [.079, .016, .166, .0255, .037, .027], [.079, .002, .166, .022, .034, .025]] },
    { phase: PI, hip: [.41, -.22], knee: [.29, -.17], bend: [.23, .31], top: [.34, .46], rows: [
      [.05, .46, -.215, .03, .05, .05], [.07, .42, -.222, .038, .08, .07], [.081, .355, -.2, .037, .076, .072], [.083, .292, -.187, .031, .049, .058], [.081, .228, -.234, .0225, .031, .031],
      [.079, .17, -.284, .0165, .02, .022], [.078, .135, -.29, .0165, .019, .019], [.078, .08, -.277, .0155, .0165, .0165], [.079, .036, -.264, .0215, .025, .021], [.079, .016, -.254, .0245, .037, .027], [.079, .002, -.254, .021, .034, .025]] },
  ], { sides: 10, rings: 11, mark: dogMark }, body, .02)
  tail(f, [.45, -.3], .3, [.026, .024, .027, .03, .026, .015, .003], .9, 8, 8, 1)
  return f.build()
}

const CAT_NECK: Quad = [.225, .115, 0, 0]
const catMark = (p: THREE.Vector3) => {
  const n = wave(p.x * 2, p.y * 2, p.z * 2) * .12
  if (p.z > .19 && p.y > .25) return clamp(smoothstep(p.z - max(0, p.y - .28), .222, .24) + n, -1, 1)
  const chest = smoothstep(p.z - abs(p.x) * .6, .1, .13) * smoothstep(.255 - p.y, 0, .04)
  return clamp(max(chest, smoothstep(.175 - p.y, 0, .02) * smoothstep(.045 - abs(p.x), 0, .02), smoothstep(.055 - p.y, 0, .02)) + n, -1, 1)
}

export function catShape() {
  const f = new Form()
  const head = (look: Look): Look => ({ rough: .95, ...look, rig: [JOINT.head, 1, 0, 0], pivot: CAT_NECK })
  const fur = (p: THREE.Vector3): Look => ({ coat: 1, mark: catMark(p), pattern: PATTERN.fur, rough: .95 })
  f.loft({ sides: 14, rings: 15, rows: [
    [0, .214, -.193, .012, .012, .012], [0, .214, -.18, .034, .033, .038], [0, .212, -.145, .051, .042, .054], [0, .209, -.08, .052, .041, .055], [0, .206, 0, .053, .042, .062],
    [0, .207, .06, .051, .045, .06], [0, .214, .105, .046, .047, .053], [0, .238, .138, .036, .038, .04], [0, .262, .162, .032, .032, .033], [0, .284, .184, .03, .028, .028],
  ], paint: (p) => ({ ...fur(p), rig: [JOINT.head, smoothstep(p.z * .7 + p.y * .7, .24, .3), 0, 0], pivot: CAT_NECK }) })
  const body = [0, f.vertices] as const
  const skull = f.vertices
  f.loft({ sides: 14, rings: 11, rows: [
    [0, .29, .148, .01, .01, .01], [0, .291, .158, .034, .028, .03], [0, .293, .182, .0465, .038, .038], [0, .29, .208, .0455, .036, .036],
    [0, .282, .229, .035, .025, .028], [0, .276, .243, .025, .015, .02], [0, .275, .253, .015, .009, .013], [0, .275, .257, .004, .003, .003],
  ], paint: (p) => {
    const rim = 1 - smoothstep(hypot(abs(p.x) - .0225, p.y - .2935, p.z - .231), .009, .017)
    return head({ ...fur(p), coat: 1 - rim * .6, color: '#1b1613' })
  } })
  f.ball(0, .2805, .2545, .0045, head({ color: '#b0625c', rough: .45 }), 6, 3, 1.1, .7, .7)
  for (const s of [-1, 1]) {
    f.solid(new THREE.SphereGeometry(.0098, 8, 5).rotateX(PI / 2).rotateY(s * .42).translate(s * .0217, .2925, .2303), (p) => head({ color: p.z > .2376 ? '#050505' : '#8f8436', rough: .06 }))
    f.loft({ sides: 6, rings: 4, mirror: s < 0, rows: [[.027, .311, .184, .0235, .009, .011], [.031, .328, .184, .0185, .007, .004], [.0355, .342, .1855, .009, .004, .002], [.0385, .351, .187, .0015, .0015, .0015]],
      paint: (_p, _s, a) => head({ coat: sin(a) < -.4 ? .3 : 1, color: '#a87468', mark: -.4, pattern: PATTERN.fur }) })
  }
  f.resize(skull, f.vertices, 1.14, [0, .284, .184], [0, -.003, -.002])
  legs(f, [
    { phase: 0, hip: [.2, .1], knee: [.07, .102], bend: [.05, .09], top: [.165, .225], rows: [
      [.026, .232, .088, .015, .02, .02], [.036, .205, .1, .017, .03, .03], [.039, .165, .099, .0165, .024, .026], [.038, .13, .096, .0135, .0155, .017], [.036, .085, .1, .0115, .012, .012],
      [.035, .05, .102, .0105, .0105, .0105], [.035, .025, .104, .0115, .0125, .011], [.035, .012, .11, .014, .0195, .014], [.035, .001, .11, .012, .0175, .013]] },
    { phase: PI, hip: [.21, -.13], knee: [.145, -.105], bend: [.11, .155], top: [.17, .235], rows: [
      [.026, .235, -.125, .015, .03, .03], [.037, .21, -.13, .02, .044, .04], [.043, .172, -.12, .02, .042, .04], [.043, .138, -.115, .0165, .027, .031], [.041, .105, -.142, .0125, .017, .017],
      [.039, .076, -.168, .0095, .0115, .012], [.038, .045, -.166, .0095, .0105, .0105], [.038, .023, -.158, .0115, .0135, .011], [.038, .011, -.15, .0135, .0215, .015], [.038, .001, -.15, .012, .019, .014]] },
  ], { sides: 8, rings: 10, mark: catMark }, body, .012)
  tail(f, [.226, -.178], .27, [.015, .0135, .013, .0125, .012, .0105, .003], .75, 7, 10, 0)
  return f.build()
}

const FOLDED = (u: number, v: number): Row => {
  const narrow = 1 - smoothstep(u, .45, 1) * .93, a = 1.25 - v * 1.75 * narrow - smoothstep(u, .5, 1) * .35
  const bulge = 1 - max(0, u - .4) * .95 - (1 - smoothstep(u, 0, .16)) * .22
  return [cos(a) * .061 * bulge + .002, .131 + sin(a) * .05 * bulge - u * .012, .058 - u * .222 - v * (1 - v) * .012]
}
const OPEN = (u: number, v: number): Row => {
  const lead = .055 + sin(u * PI * .8) * .03 - u * u * .07, chord = (.115 + sin(u * 2.4) * .012) * (1 - .8 * u ** 4)
  return [.026 + u * .3, .158 + sin(u * PI) * .014 + sin(v * PI * .8) * .008 * (1 - u), lead - v * chord - (v === 1 ? (u * 7 % 2 > .9 ? .009 : 0) : 0)]
}

export function pigeonShape() {
  const f = new Form()
  const NECK: Quad = [.15, .07, 0, 0]
  const nod = (p: THREE.Vector3): Pick<Look, 'rig' | 'pivot'> => ({ rig: [JOINT.neck, smoothstep(p.y * .8 + p.z * .5, .15, .19), 0, 0], pivot: NECK })
  f.loft({ sides: 12, rings: 10, rows: [
    [0, .117, -.118, .016, .008, .012], [0, .121, -.082, .038, .026, .031], [0, .125, -.036, .051, .04, .045], [0, .128, .012, .0545, .046, .052], [0, .138, .05, .047, .045, .05],
    [0, .162, .075, .034, .033, .036], [0, .19, .083, .0235, .024, .025], [0, .211, .09, .02, .02, .02], [0, .222, .104, .0175, .0165, .0165], [0, .2205, .12, .006, .006, .006],
  ], paint: (p) => {
    const throat = smoothstep(p.y * .8 + p.z * .5, .143, .165) * (1 - smoothstep(p.y, .196, .206))
    const rump = smoothstep(-p.z, .055, .085) * smoothstep(p.y, .12, .135)
    return { ...nod(p), color: p.y > .2 ? '#4a515c' : rump > .5 ? '#c9ccd0' : '#7d838d', coat: 0, mark: throat, pattern: PATTERN.neck, rough: .8 }
  } })
  f.loft({ sides: 6, rings: 3, rows: [[0, .2185, .116, .0055, .0048, .0045], [0, .217, .128, .0042, .0042, .0028], [0, .2125, .1395, .001, .001, .001]], paint: (p, s) => ({ ...nod(p), color: s < .3 ? '#d8d2cb' : '#3a3536', rough: .45 }) })
  for (const s of [-1, 1]) f.solid(new THREE.SphereGeometry(.0044, 5, 3).rotateZ(-s * PI / 2).translate(s * .0142, .2235, .106), (p) => ({ ...nod(p), color: abs(p.x) > .0165 ? '#0a0605' : '#8a3c1a', rough: .1 }))
  f.patch(4, 2, (u, v) => [(u - .5) * (.036 + v * .036), .124 - v * .026 - abs(u - .5) * .012, -.082 - v * .118 - (v === 1 ? .008 * cos((u - .5) * PI) : 0)], (_p, _u, v) => ({ color: v > .8 ? '#23262c' : '#6c727d', rough: .8 }))
  for (const mirror of [false, true]) {
    f.patch(8, 4, FOLDED, { color: '#717883', pattern: PATTERN.wing, only: WING.folded, rough: .8 }, !mirror)
    f.patch(9, 3, OPEN, (p) => ({ color: '#7d848f', pattern: PATTERN.wing, only: WING.open, rough: .8, rig: [JOINT.wing, 1, smoothstep(abs(p.x), .11, .22), mirror ? 1 : -1], pivot: [.026, .158, .16, .17] }), !mirror)
    foot(f, mirror ? -1 : 1)
  }
  return f.build()
}

function foot(f: Form, s: number) {
  const skin: Look = { color: '#b4554e', rough: .6, only: WING.folded }
  f.loft({ sides: 5, rings: 3, rows: [[s * .02, .092, .002, .008, .008, .008], [s * .021, SOLE + .034, -.004, .0036, .0036, .0036], [s * .021, SOLE + .005, .004, .0036, .0036, .0036]], paint: skin })
  for (const [turn, length] of [[-.55, .027], [0, .032], [.55, .027], [PI, .017]]) {
    const [x, z] = [s * .021, .004]
    f.loft({ sides: 4, rings: 2, hollow: true, ref: [cos(turn), 0, -sin(turn)], rows: [[x, SOLE + .0045, z, .003, .003, .003], [x + sin(turn) * length, SOLE + .002, z + cos(turn) * length, .0012, .0014, .0014]], paint: skin })
  }
}

export function leafShape() {
  const f = new Form(), points = 31
  const radius = (a: number) => .05 + .036 * (1 - abs(sin(a * 2.5))) ** .85 * (1 - .22 * abs(a) / PI) + .0045 * cos(a * 15) - .022 * smoothstep(abs(a), 2.75, PI)
  f.patch(points - 1, 1, (u, v) => {
    const a = (u - .5) * PI * 2, r = v * radius(a)
    return [sin(a) * r, r * r * 1.1 + v * .003 * cos(a * 5), cos(a) * r]
  }, (_p, _u, v) => ({ coat: 1, color: '#5a3c1c', mark: v, pattern: PATTERN.leaf, rough: .78 }))
  f.loft({ sides: 3, rings: 4, hollow: true, rows: [[0, .001, .03, .0012, .0012, .0012], [.002, .003, -.03, .0014, .0014, .0014], [.008, .012, -.085, .0013, .0013, .0013]], paint: { coat: .45, color: '#6b4a25', rough: .8 } })
  return f.build()
}

function hat(f: Form) {
  const shell = (u: number, v: number): Row => {
    const a = u * PI * 2, rise = min(1, v / .78), b = rise * PI / 2, flare = max(0, v - .78) / .22
    const front = max(0, cos(a)) ** 2.2
    const ridge = .005 * max(0, 1 - abs(abs(sin(a) * sin(b)) * .118 - .022) / .011) * smoothstep(1 - rise, .06, .25)
    const r = 1 + flare * .09
    return [sin(a) * sin(b) * .118 * r, cos(b) * .108 + ridge - flare * (.006 + front * .012), cos(a) * sin(b) * .142 * r + flare * front * .034]
  }
  const look: Look = { coat: 1, rough: .38, only: PROP.hat }
  f.patch(24, 11, shell, look)
  f.patch(24, 1, (u, v) => { const a = u * PI * 2; return [sin(a) * .108, .02 - v * .032, cos(a) * .13] }, { color: '#26282b', rough: .8, only: PROP.hat })
}

function trash(f: Form) {
  const rows: Row[] = [[-.02, .02], [-.045, .03], [-.085, .085], [-.14, .15], [-.22, .195], [-.32, .215], [-.42, .205], [-.5, .165], [-.545, .1], [-.555, .002]]
  const look: Look = { color: '#121316', rough: .3, pattern: PATTERN.plastic, only: PROP.trash }
  f.patch(24, 13, (u, v) => {
    const [y, r] = spline(rows, v), a = -u * PI * 2, loose = 1 - smoothstep(v, .15, .62)
    const pleat = sin(a * 9 + sin(a * 2) * 1.5) * .11 * loose + sin(a * 5 + v * 7) * .045 * smoothstep(v, .2, .5) + sin(a * 3 - v * 11) * .04 * (1 - v)
    const k = r * (1 + pleat)
    return [cos(a) * k, y + sin(a * 4 + v * 5) * .008 * smoothstep(v, .2, .5), sin(a) * k * .94]
  }, look)
  f.solid(new THREE.TorusKnotGeometry(.02, .0125, 20, 5, 2, 3).scale(1, .9, 1).translate(0, -.008, 0), look)
  for (const s of [-1, 1]) f.patch(5, 4, (u, v) => [s * (.008 + v * .062) + (u - .5) * .02, v * .07 + sin(u * PI * 3) * .008 * v, (u - .5) * (.02 + v * .085)], look)
}

function carrier(f: Form) {
  const look: Look = { pattern: PATTERN.print, rough: .36, only: PROP.bag, rig: [JOINT.sheet, 1, 0, 0] }
  const crease = (x: number, z: number) => sin(x * 61 + z * 23) * .004 + sin(z * 47 - x * 31) * .005
  const skin = (side: number) => (u: number, v: number): Row => {
    const x = (u - .5) * .3 * (1 - .12 * sin(v * PI)), z = (v - .5) * .34
    const air = sin(min(1, v * 1.35) * PI * .62) * (1 - (2 * u - 1) ** 4)
    return [x, side * air * (side > 0 ? .062 : .026) + crease(x, z) * (side > 0 ? 1 : .6), z]
  }
  const paint = (p: THREE.Vector3): Look => ({ ...look, color: p.y > 0 ? '#e9ebe6' : '#d3d6d1' })
  f.patch(10, 9, skin(-1), paint).patch(10, 9, skin(1), paint)
  for (const s of [-1, 1]) f.loft({ sides: 6, rings: 9, hollow: true, ref: [0, 1, 0], rows: [
    [s * .14, .006, -.15, .003, .015, .015], [s * .128, .014, -.21, .004, .014, .014], [s * .108, .022, -.262, .004, .012, .012], [s * .085, .02, -.262, .004, .012, .012], [s * .066, .014, -.21, .004, .014, .014], [s * .06, .008, -.15, .003, .015, .015],
  ], paint: { ...look, color: '#dfe2dd', pattern: PATTERN.plastic } })
}

function paper(f: Form) {
  const look: Look = { color: '#fff', pattern: PATTERN.print, rough: .92, only: PROP.paper }
  const sheet = (turn: number, y: number, seed: number) => (u: number, v: number): Row => {
    const [x, z] = [(u - .5) * .56, (v - .5) * .38]
    const fold = abs(x) * .16 * (1 + .4 * sin(seed)), corner = max(0, (u - .72) + (v - .7)) ** 2 * .28
    const lift = y + fold + corner + sin(x * 13 + seed) * sin(z * 11 + seed * 2) * .007
    return [x * cos(turn) - z * sin(turn), lift, x * sin(turn) + z * cos(turn)]
  }
  for (const [turn, y, seed, cols] of [[.13, 0, 2.1, 8], [0, .006, .4, 14]]) f.patch(cols, cols / 2 + 2, sheet(turn, y, seed), (p) => ({ ...look, rig: [JOINT.sheet, smoothstep(abs(p.x), .06, .28), 0, 0] }))
}

export function propShape() {
  const f = new Form()
  hat(f)
  trash(f)
  carrier(f)
  paper(f)
  return f.build()
}

const Y_AXIS = new THREE.Vector3(0, 1, 0)
export function scaffoldShape() {
  const f = new Form()
  const steel: Look = { color: '#8d9091', rough: .46, metal: .75, pattern: PATTERN.metal }
  const painted: Look = { color: '#a5762f', rough: .58, metal: .25, pattern: PATTERN.metal }
  const wood = (i: number): Look => ({ color: ['#a08258', '#8f7350', '#ab8e64', '#97794f'][i % 4], rough: .9, pattern: PATTERN.wood })
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1)
  const tube = (a: Row, b: Row, r: number, look: Look, sides = 14) => {
    const [p, e] = [new THREE.Vector3(...a), new THREE.Vector3(...b)], d = e.clone().sub(p), length = d.length()
    f.solid(new THREE.CylinderGeometry(r, r, length, sides), look, m.compose(p.add(e).multiplyScalar(.5), q.setFromUnitVectors(Y_AXIS, d.normalize()), one))
  }
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, look: Look, turn = 0) =>
    f.solid(new RoundedBoxGeometry(w, h, d, 1, min(w, h, d) * .16), look, m.makeRotationY(turn).setPosition(x, y, z))
  const coupler = (x: number, y: number, z: number) => {
    tube([x, y - .032, z], [x, y + .032, z], .033, steel, 12)
    tube([x - .032, y, z + .044 * Math.sign(z)], [x + .032, y, z + .044 * Math.sign(z)], .032, steel, 12)
    tube([x + .034, y - .012, z], [x + .062, y - .012, z], .009, steel, 6)
  }
  for (const x of [-2, 2]) for (const z of [-.51, .51]) {
    box(x, .02, z, .3, .04, .2, wood(1), x * z * .1)
    box(x, .045, z, .15, .01, .15, steel)
    tube([x, .05, z], [x, .24, z], .017, steel)
    tube([x, .2, z], [x, 6.8, z], .0242, painted, 16)
    tube([x, .19, z], [x, .25, z], .031, steel)
    tube([x, 4.62, z], [x, 4.78, z], .0285, steel)
  }
  for (const y of [2.8, 5.55]) {
    for (const z of [-.51, .51]) for (const at of [y - .075, ...z > 0 ? [y + .52, y + 1] : [y + 1]]) {
      tube([-2.16, at, z * 1.095], [2.16, at, z * 1.095], .0225, steel)
      for (const x of [-2, 2]) coupler(x, at, z)
    }
    for (const x of [-1.95, 0, 1.95]) tube([x, y - .032, -.62], [x, y - .032, .62], .0215, steel, 12)
    for (let i = 0; i < 4; i++) {
      const x = (i % 2 - .5) * .07, z = (i - 1.5) * .243
      box(x, y + .03, z, 4.34, .044, .226, wood(i + floor(y)), (i % 3 - 1) * .0016)
      for (const s of [-1, 1]) box(x + s * 2.13, y + .03, z, .035, .048, .23, steel)
    }
    box(0, y + .13, .475, 4.2, .15, .026, wood(2))
    for (const x of [-2.03, 2.03]) box(x, y + .13, 0, .026, .15, .94, wood(3))
    const s = y > 4 ? -1 : 1
    tube([-2 * s, y - 2.45, .6], [2 * s, y - .16, .6], .0215, steel)
    for (const e of [-1, 1]) coupler(e * 2, y + (e === s ? -.2 : -2.42), .52)
  }
  for (const x of [1.18, 1.52]) tube([x, .02, .74], [x, 3.75, .6], .017, steel, 10)
  for (let i = 0; i < 12; i++) tube([1.18, .3 + i * .29, .73 - i * .0109], [1.52, .3 + i * .29, .73 - i * .0109], .012, steel, 8)
  f.patch(44, 7, (u, v) => {
    const slack = sin(v * PI) * (.5 + .5 * abs(sin(u * PI * 4)))
    return [(u - .5) * 4.06, 5.66 + v * .92 - (v > .9 ? .035 * abs(sin(u * PI * 8)) : 0), .592 + slack * .05 + sin(u * 37 + v * 5) * .008]
  }, { color: '#2c5b3d', rough: .85, pattern: PATTERN.net })
  return f.build()
}

function press() {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 512
  const g = c.getContext('2d')!
  const text = (t: string, x: number, y: number, font: string, color: string, width?: number) => { g.font = font; g.fillStyle = color; g.fillText(t, x, y, width) }
  g.fillStyle = '#d9d4c2'
  g.fillRect(0, 0, 704, 512)
  g.textAlign = 'center'
  text('LA VEREDA', 528, 58, '900 54px Georgia, serif', '#1d1d1f', 310)
  text('DIARIO DE LA CUADRA  ·  BUENOS AIRES', 528, 78, '11px Georgia, serif', '#444', 310)
  g.fillRect(372, 86, 312, 2)
  text('Subió la tarifa', 528, 126, '700 34px Georgia, serif', '#1d1d1f', 310)
  text('y nadie sabe por qué', 528, 158, '700 28px Georgia, serif', '#1d1d1f', 310)
  text('Se vende heladera', 176, 44, '700 26px Georgia, serif', '#1d1d1f', 310)
  const picture = (x: number, y: number, w: number, h: number) => {
    const sky = g.createLinearGradient(0, y, 0, y + h)
    sky.addColorStop(0, '#a9a69c'); sky.addColorStop(.6, '#77756e'); sky.addColorStop(1, '#4a4945')
    g.fillStyle = sky
    g.fillRect(x, y, w, h)
    g.fillStyle = '#35342f'
    for (let i = 0; i < 7; i++) g.fillRect(x + i * w / 7, y + h * (.3 + .2 * abs(sin(i * 2.3))), w / 7 - 3, h * .6)
  }
  picture(372, 176, 200, 140)
  picture(24, 60, 150, 96)
  const column = (x: number, y: number, w: number, to: number) => {
    for (let q = y, i = 0; q < to; q += 7, i++) {
      g.fillStyle = `rgba(40,40,42,${.5 + .2 * abs(sin(i * 3.1 + x))})`
      g.fillRect(x, q, w * (i % 9 === 8 ? .55 : 1 - .04 * abs(sin(i * 5.3))), 2.6)
    }
  }
  for (const x of [24, 132, 240]) column(x, x > 170 ? 62 : 170, 96, 490)
  column(586, 178, 98, 320)
  for (const x of [372, 478, 586]) column(x, 330, 98, 490)
  const crease = g.createLinearGradient(338, 0, 366, 0)
  crease.addColorStop(0, 'rgba(60,55,45,0)'); crease.addColorStop(.5, 'rgba(60,55,45,.35)'); crease.addColorStop(1, 'rgba(60,55,45,0)')
  g.fillStyle = crease
  g.fillRect(338, 0, 28, 512)
  g.fillStyle = '#eef0ec'
  g.fillRect(704, 0, 320, 512)
  text('AUTOSERVICIO', 864, 208, '700 26px Arial, sans-serif', '#4f7f62', 220)
  text('Don Tito', 864, 262, 'italic 900 54px Georgia, serif', '#4f7f62', 230)
  text('¡Gracias por su compra!', 864, 298, '18px Arial, sans-serif', '#4f7f62', 220)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

const VERTEX_PARS = /* glsl */`
attribute vec3 aHue;
attribute vec4 aSkin, aLine, aRig, aPivot, iPose, iShape, iMark;
varying vec3 vHue, vRest;
varying vec4 vSkin, vMark;
varying vec3 vLine;
void swing(inout vec3 p, inout vec3 n, vec2 pivot, float angle) {
  float c = cos(angle), s = sin(angle);
  mat2 r = mat2(c, -s, s, c);
  p.yz = pivot + r * (p.yz - pivot);
  n.yz = r * n.yz;
}
void pose(inout vec3 p, inout vec3 n) {
  int joint = int(aRig.x + .5);
  if (joint == 1) {
    float phase = iPose.x + aRig.w;
    swing(p, n, aPivot.zw, -1.5 * iPose.y * max(0., cos(phase)) * aRig.z);
    swing(p, n, aPivot.xy, iPose.y * sin(phase) * aRig.y);
  } else if (joint == 2) {
    swing(p, n, aPivot.xy, -iPose.z * aRig.y);
  } else if (joint == 3) {
    float bend = aRig.w, a = iShape.w, b = a + bend * aRig.y, r = p.y - aPivot.x;
    vec2 along = vec2(sin(b), -cos(b)), up = vec2(cos(b), sin(b));
    p.yz = aPivot.xy + aRig.z * vec2(cos(a) - cos(b), sin(a) - sin(b)) / bend + up * r;
    n.yz = up * n.y - along * n.z;
    float w = iPose.w * aRig.y, c = cos(w), s = sin(w);
    p.xz = vec2(0., aPivot.y) + mat2(c, -s, s, c) * (p.xz - vec2(0., aPivot.y));
    n.xz = mat2(c, -s, s, c) * n.xz;
  } else if (joint == 4) {
    for (int i = 0; i < 2; i++) {
      float w = i == 0 ? iPose.y * aRig.z : iPose.w * aRig.y;
      vec2 pivot = i == 0 ? aPivot.zw : aPivot.xy;
      pivot.x *= aRig.w;
      float c = cos(w), s = sin(w) * aRig.w;
      p.xy = pivot + mat2(c, s, -s, c) * (p.xy - pivot);
      n.xy = mat2(c, s, -s, c) * n.xy;
    }
  } else if (joint == 5) {
    swing(p, n, aPivot.xy, -iPose.z * aRig.y);
    p.z += iPose.x * aRig.y;
  } else if (joint == 6) {
    p += n * aRig.y * iPose.y * sin(iPose.x + p.x * 19. + p.z * 13.);
  }
  if (aRig.x < 3.5) {
    p.y += .035 * iPose.y * sin(iPose.x * 2.) * (joint == 1 ? 1. - aRig.y : 1.);
    p.y = p.y < .3 ? p.y * iShape.x : p.y - .3 * (1. - iShape.x);
    p.z += iShape.y * clamp(p.z, -.2, .2);
  }
  if (aLine.w > .5 && abs(aLine.w - iShape.z) > .5) p = vec3(0.);
}
`
const FRAGMENT_PARS = /* glsl */`
uniform sampler2D uPress;
varying vec3 vHue, vRest;
varying vec4 vSkin, vMark;
varying vec3 vLine;
vec3 rough3(vec3 n, float height) {
  vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
  vec3 a = cross(dy, n), b = cross(n, dx);
  float det = dot(dx, a);
  return normalize(abs(det) * n - sign(det) * (dFdx(height) * a + dFdy(height) * b));
}
float marking(float style, float seed) {
  float ragged = (lookNoise(vRest.zy * 34. + seed) - .5) * .35;
  if (style < .5) return smoothstep(.3, .55, vSkin.y + ragged);
  if (style < 1.5) return smoothstep(.3, .55, -vSkin.y + ragged);
  if (style < 2.5) return smoothstep(.52, .57, lookNoise(vRest.zy * vec2(9., 7.) + vec2(4., -6.) * vRest.x + seed) + ragged * .3);
  float warp = lookNoise(vRest.zy * 28. + seed) * 2.6;
  float stripe = vRest.y < .15 || vRest.z < -.19 ? vLine.y * 330. : vRest.z * 270. + vRest.y * 70.;
  float broken = smoothstep(.25, .6, lookNoise(vRest.yz * vec2(60., 40.) + seed)), spine = smoothstep(.012, .004, abs(vRest.x)) * step(.24, vRest.y);
  return max(smoothstep(-.1, .8, sin(stripe + warp * 1.6)) * broken * .62, spine * .6) * (1. - smoothstep(.2, .5, vSkin.y));
}
`
const SURFACE = /* glsl */`
{
  int kind = int(vLine.z + .5);
  float far = length(vViewPosition), close = 1. - smoothstep(3., 9., far);
  vec3 tint = vColor.rgb, base = mix(vHue, tint, clamp(vSkin.x, 0., 1.));
  roughnessFactor = vSkin.z;
  metalnessFactor = vSkin.w;
  if (kind == 1) {
    float seed = fract(vMark.w) * 40.;
    vec3 coat = mix(tint, vMark.rgb, marking(floor(vMark.w), seed));
    float lock = lookNoise(vec2(vLine.x * 330. + lookNoise(vLine.xy * 60.) * 2.5, vLine.y * 62.));
    float hair = lookNoise(vec2(vLine.x * 850. + lock * 3., vLine.y * 130.));
    float fine = 1. - smoothstep(.45, 1.3, fwidth(vLine.x) * 850.);
    if (vMark.w >= 3.) coat = mix(coat, coat * 1.35 + .05, smoothstep(.2, .7, vSkin.y));
    coat *= 1. + close * ((lock - .5) * .22 + fine * (hair - .5) * .42);
    base = mix(vHue, coat, vSkin.x);
    normal = rough3(normal, close * fine * lock * .0006);
    base *= 1. + .35 * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.);
  } else if (kind == 2) {
    float u = vLine.x, v = vLine.y, open = step(1.5, vMark.w);
    float bar = mix(max(smoothstep(.028, .018, abs(u - .5 - v * .07)), smoothstep(.03, .02, abs(u - .66 - v * .05))) * smoothstep(.1, .24, v), smoothstep(.62, .72, v) * (1. - smoothstep(.86, .95, v)) * (1. - smoothstep(.5, .6, u)), open);
    float tip = mix(smoothstep(.72, .8, u), max(smoothstep(.72, .86, u), smoothstep(.93, .97, v)), open);
    vec2 scale = vec2(u * 15., v * 7.) + vec2(0., .5 * mod(floor(u * 15.), 2.));
    float feather = smoothstep(.3, .62, length(fract(scale) - vec2(.2, .5)));
    base *= tint * (1.06 - .13 * feather * close);
    base = mix(base, vec3(.022, .024, .03), clamp(max(bar, tip) * .94, 0., 1.));
  } else if (kind == 3) {
    float face = saturate(dot(normal, normalize(vViewPosition)));
    float turn = sin(face * 5. + vRest.y * 60.) * .5 + .5;
    vec3 sheen = mix(vec3(.035, .15, .09), vec3(.16, .055, .16), turn);
    base = mix(base * tint, sheen, vSkin.y * .85) * (.9 + .2 * lookNoise(vRest.zy * 380.) * close);
    roughnessFactor = mix(roughnessFactor, .42, vSkin.y);
  } else if (kind == 4) {
    bool bag = vMark.w > 2.5 && vMark.w < 3.5;
    vec2 at = bag ? vec2(.6875 + vLine.x * .3125, 1. - vLine.y) : vec2(vLine.x * .6875, 1. - vLine.y);
    base *= texture2D(uPress, at).rgb;
    if (bag) normal = rough3(normal, (abs(lookNoise(mat2(.8, .6, -.6, .8) * vRest.xz * vec2(26., 44.)) - .5) * .012 + lookNoise(mat2(.5, .87, -.87, .5) * vRest.xz * 31.) * .005) * close);
  } else if (kind == 5) {
    vec2 grid = vRest.xy * 75.;
    vec2 cell = abs(fract(grid) - .5);
    float holes = smoothstep(.3, .24, max(cell.x, cell.y));
    float blur = saturate(max(fwidth(grid.x), fwidth(grid.y)) * 1.2);
    diffuseColor.a = mix(1. - holes, .72, blur);
    if (diffuseColor.a < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard;
    diffuseColor.a = 1.;
    base *= .8 + .4 * lookNoise(vRest.xy * vec2(9., 3.));
  } else if (kind == 6) {
    float lane = floor(vRest.z * 4.1 + 8.) * 7.3;
    float grain = lookNoise(vec2(vRest.x * 3.5 + lane, (vRest.z + vRest.y) * 130. + lookNoise(vec2(vRest.x * 1.6, lane)) * 7.));
    float stain = lookNoise(vec2(vRest.x * 2.3 + lane, vRest.z * 6.));
    base *= .68 + mix(grain, .5, smoothstep(.4, 1.2, fwidth(vRest.z + vRest.y) * 130.)) * .42 + stain * .2;
    base = mix(base, vec3(.42, .4, .36), smoothstep(.74, .9, lookNoise(vRest.xz * 13. + vRest.y * 11. + lane)) * .35);
  } else if (kind == 7) {
    float fold = abs(lookNoise(vRest.xy * 23. + vRest.z * 9.) - .5) * .018 + lookNoise(vRest.zy * 61. + vRest.x * 30.) * .004;
    normal = rough3(normal, fold * close);
  } else if (kind == 8) {
    float vein = abs(fract(atan(vRest.x, vRest.z) * .7957747 + .5) - .5) * length(vRest.xz);
    base = tint * (.74 + .5 * lookNoise(vRest.xz * 70. + vMark.w * 9.));
    base = mix(base, vHue, .55 * smoothstep(.75, 1., vSkin.y) + .3 * smoothstep(.0022, .0006, vein) * close);
  } else if (kind == 9) {
    float wear = lookNoise(vec2(vRest.y * 3. + vRest.x * 5., vRest.x * 9. + vRest.z * 31.)) * .6 + lookNoise(vRest.yx * 27. + vRest.z * 19.) * .4;
    base = mix(base * (.75 + wear * .45), vec3(.13, .062, .03), smoothstep(.66, .8, wear) * .7);
    roughnessFactor = mix(roughnessFactor, .9, smoothstep(.6, .8, wear));
    metalnessFactor *= 1. - smoothstep(.6, .8, wear);
  }
  diffuseColor.rgb = base;
}
`
const DULL = /* glsl */`
#include <lights_physical_fragment>
if (abs(vLine.z - 1.) < .5) { material.specularColor *= .35; material.specularF90 *= .3; }
`

export function streetMaterial() {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide })
  const uPress = { value: press() }
  m.onBeforeCompile = (s) => {
    shareUniforms(s)
    s.uniforms.uPress = uPress
    s.vertexShader = s.vertexShader.replace('void main() {', `${VERTEX_PARS}\nvoid main() {\nvHue = aHue; vRest = position; vSkin = aSkin; vMark = iMark; vLine = aLine.xyz;`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 posed = position;\npose(posed, objectNormal);')
      .replace('#include <begin_vertex>', 'vec3 transformed = posed;')
    s.fragmentShader = s.fragmentShader.replace('void main() {', `${FRAGMENT_PARS}\nvoid main() {`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${SURFACE}`)
      .replace('#include <lights_physical_fragment>', DULL)
  }
  m.customProgramCacheKey = () => 'vida-calle'
  return m
}
