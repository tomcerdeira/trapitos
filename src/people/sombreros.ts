import * as THREE from 'three'
import { seeded } from '../rules'
import { makeGorro } from './gorro'
import { mesh, sheet, tinted } from './malla'
import { makePelo, scalp } from './pelo'

const { lerp, smoothstep } = THREE.MathUtils
const DEG = Math.PI / 180

function picture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

const BOINA = { cols: 34, rim: 36, nape: 3 }
/** Out from the head and up from the headband, in meters. The last rows close the top toward the center. */
const FELT: readonly (readonly [number, number, number])[] = [[0.002, -0.004, 1], [0.0055, -0.003, 1], [0.0055, 0.013, 1], [0.011, 0.018, 1], [0.024, 0.026, 1], [0.031, 0.036, 1], [0.03, 0.046, 1], [0.022, 0.053, 0.97], [0.01, 0.055, 0.86], [0, 0.055, 0.66], [0, 0.055, 0.36], [0, 0.055, 0]]

function makeBoina(): THREE.Mesh {
  const felt = picture(256, 256, (g) => {
    const r = seeded(8)
    g.fillStyle = '#fff'
    g.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 9000; i++) {
      g.strokeStyle = r() < 0.5 ? 'rgba(0,0,0,.2)' : 'rgba(255,240,225,.5)'
      const [x, y, a] = [r() * 256, r() * 256, r() * 6.3]
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5); g.stroke()
    }
  })
  felt.wrapS = felt.wrapT = THREE.RepeatWrapping
  const [wool, leather] = [new THREE.Color('#24242a'), new THREE.Color('#0c0a09')]
  const top = new THREE.Vector3(-0.012, 0.21, 0.018)
  const crown = sheet(BOINA.cols, FELT.length - 1, (i, j) => {
    const turn = i / BOINA.cols * 360
    const a = turn * DEG
    const [out, up, wide] = FELT[j]
    const back = (1 - Math.cos(a)) / 2
    const base = scalp(turn > 180 ? turn - 360 : turn, lerp(BOINA.rim, BOINA.nape, smoothstep(back, 0, 1)))
    const loose = smoothstep(up, 0.014, 0.036)
    const droop = ((1 - Math.sin(a + 0.35)) / 2) ** 1.6
    const fold = 0.0016 * loose * wide * (Math.sin(a * 9 + 1) + 0.7 * Math.sin(a * 14 + up * 90))
    const away = out + loose * (0.012 * droop - 0.006 * (1 - droop)) + fold
    const flat = new THREE.Vector3(Math.sin(a), 0, Math.cos(a))
    const edge = base.clone().addScaledVector(flat, away)
    edge.y += up * lerp(1, 0.55, droop * loose) + fold * 0.8 - 0.016 * droop * loose + 0.03 * back * loose
    const height = 1 - wide ** 2.4
    const at = new THREE.Vector3(lerp(top.x, edge.x, wide), lerp(edge.y, top.y, height), lerp(top.z, edge.z, wide))
    return { at, uv: [turn / 60, j / 3], color: j < 3 ? leather : wool }
  }, true)
  const stem = tinted(new THREE.CylinderGeometry(0.0014, 0.0024, 0.013, 7, 2).rotateZ(0.35).translate(top.x - 0.002, top.y + 0.005, top.z), '#1b1b20', [0.5, 0.5])
  return mesh([crown, stem], new THREE.MeshPhysicalMaterial({ map: felt, vertexColors: true, roughness: 1, specularIntensity: 0.1, side: THREE.DoubleSide }))
}

export interface CapLook { cloth: string; thread: string; under: string; word: string }
type Skin = (turn: number, up: number, lift: number) => THREE.Vector3
interface CapShape { skin: Skin; rim: (turn: number) => number; long: number }
const BRIM_V = 0.3
const PANELS = 6

function capPaint({ cloth, thread, under, word }: CapLook) {
  return picture(1024, 512, (g) => {
    const crown = 512 * (1 - BRIM_V)
    const twill = (color: string, y: number, h: number) => {
      g.fillStyle = color
      g.fillRect(0, y, 1024, h)
      g.save()
      g.beginPath(); g.rect(0, y, 1024, h); g.clip()
      for (let x = -512; x < 1024; x += 4) { g.strokeStyle = x % 8 ? 'rgba(0,0,0,.1)' : 'rgba(255,255,255,.06)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + h, y + h); g.stroke() }
      g.restore()
    }
    const line = (x0: number, y0: number, x1: number, y1: number, dash = true) => { g.setLineDash(dash ? [5, 3] : []); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.setLineDash([]) }
    twill(cloth, 0, crown)
    twill(cloth, crown, 512 * BRIM_V / 2)
    twill(under, crown + 512 * BRIM_V / 2, 512 * BRIM_V / 2)
    for (let i = 0; i <= PANELS; i++) {
      const x = i / PANELS * 1024
      const shade = g.createLinearGradient(x - 5, 0, x + 5, 0)
      shade.addColorStop(0, 'rgba(0,0,0,0)'); shade.addColorStop(0.5, 'rgba(0,0,0,.42)'); shade.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = shade
      g.fillRect(x - 5, 0, 10, crown)
      g.strokeStyle = thread
      g.lineWidth = 1.2
      for (const s of [-7, 7]) line(x + s, 0, x + s, crown)
      const hole = x + 1024 / PANELS / 2
      g.beginPath(); g.ellipse(hole, crown * 0.42, 9, 6, 0, 0, 7); g.fillStyle = 'rgba(0,0,0,.35)'; g.fill()
      g.beginPath(); g.ellipse(hole, crown * 0.42, 4.5, 3, 0, 0, 7); g.fillStyle = '#0a0808'; g.fill()
    }
    for (const y of [crown - 5, crown - 24]) line(0, y, 1024, y)
    for (const x of [0, 1024]) {
      g.fillStyle = '#120d0b'
      g.beginPath(); g.ellipse(x, crown - 32, 66, 74, 0, Math.PI, 0); g.fill()
      g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.5)'; g.stroke()
    }
    g.lineWidth = 0.9
    g.strokeStyle = thread
    g.globalAlpha = 0.75
    for (let k = 1; k < 7; k++) line(0, crown + k * 11, 1024, crown + k * 11)
    g.globalAlpha = 1
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = '900 78px "Archivo Variable", sans-serif'
    g.lineWidth = 7
    g.strokeStyle = 'rgba(0,0,0,.35)'
    g.strokeText(word, 512, crown * 0.66 + 2)
    g.fillStyle = thread
    g.fillText(word, 512, crown * 0.66)
  })
}

export function makeCap(look: CapLook, { skin, rim, long }: CapShape): THREE.Mesh {
  const [cols, rows, half] = [30, 7, 64]
  const crown = sheet(cols, rows, (i, j) => {
    const turn = i / cols * 360 - 180
    const k = 1 - (1 - j / rows) ** 1.25
    const seam = 1 - smoothstep(Math.abs(((turn + 180) % 60 + 60) % 60 - 30), 20, 30)
    const front = 1 - smoothstep(Math.abs(turn), 25, 75)
    const lift = 0.0065 + 0.006 * Math.sin(k * Math.PI) + 0.008 * front * Math.sin(Math.min(1, k * 1.3) * Math.PI) - 0.0016 * (1 - seam)
    return { at: skin(turn, lerp(rim(turn), 90, k), lift), uv: [i / cols, BRIM_V + (1 - BRIM_V) * k] }
  }, true)
  const wing = (side: 0 | 1) => (i: number, j: number) => {
    const s = i / 16 * 2 - 1, k = j / 4
    const at = skin(s * half, rim(s * half), 0.006)
    const reach = long * Math.sqrt(Math.max(0, 1 - s ** 4)) * k
    at.z += reach
    at.x *= 1 + 0.06 * k * (1 - Math.abs(s))
    at.y += 0.001 - reach * 0.09 - 2.4 * at.x * at.x * reach / long - side * 0.0032
    return { at, uv: [0.5 + s * 0.45, side ? 0.13 * k + 0.005 : BRIM_V - 0.004 - 0.14 * k] as const }
  }
  const lip = sheet(16, 1, (i, j) => ({ ...wing(j as 0 | 1)(i, 4), uv: [i / 16, 0.2] }))
  const under = sheet(16, 4, wing(1))
  under.setIndex(Array.from(under.index!.array).reverse())
  under.computeVertexNormals()
  const peak = skin(0, 90, 0.0075)
  const button = tinted(new THREE.SphereGeometry(0.0075, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1).translate(peak.x, peak.y - 0.001, peak.z), '#ffffff', [0.08, 0.5])
  return mesh([crown, sheet(16, 4, wing(0)), under, lip, button], new THREE.MeshPhysicalMaterial({ map: capPaint(look), vertexColors: true, roughness: 0.95, specularIntensity: 0.15, side: THREE.DoubleSide }))
}

const LENS: readonly (readonly [number, number])[] = [[-0.0215, 0.0135], [-0.006, 0.0165], [0.012, 0.0165], [0.0255, 0.0145], [0.0265, 0.004], [0.022, -0.011], [0.01, -0.0185], [-0.006, -0.0185], [-0.0175, -0.0105], [-0.0218, 0.001]]
const EYE = 0.0345
const LEVEL = 0.084
const FACE = 0.1245
const POINTS = 18
const outline = (grow: number) => new THREE.CatmullRomCurve3(LENS.map(([x, y]) => new THREE.Vector3(x + Math.sign(x) * grow, y + Math.sign(y) * grow, 0)), true, 'catmullrom', 0.45).getPoints(POINTS).slice(0, -1)
/** Wraps a flat front piece around the face. */
function wrap(g: THREE.BufferGeometry, side: number): THREE.BufferGeometry {
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + EYE; p.setXYZ(i, x * side, p.getY(i) + LEVEL, p.getZ(i) + FACE - x * x * 4.4) }
  if (side < 0) { g.setIndex(Array.from(g.index!.array).reverse()) }
  g.computeVertexNormals()
  return g
}
const indexed = (g: THREE.BufferGeometry) => g.index ? g : g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i))

function makeAnteojos(): { anteojos: THREE.Mesh; frames: THREE.Mesh } {
  const parts: THREE.BufferGeometry[] = [], wire: THREE.BufferGeometry[] = []
  for (const side of [1, -1]) {
    const rim = new THREE.Shape(outline(0.0042).map((p) => new THREE.Vector2(p.x, p.y)))
    rim.holes.push(new THREE.Path(outline(-0.0004).map((p) => new THREE.Vector2(p.x, p.y))))
    parts.push(tinted(wrap(indexed(new THREE.ExtrudeGeometry(rim, { depth: 0.0026, bevelThickness: 0.0007, bevelSize: 0.0007, bevelSegments: 1, curveSegments: 1 })), side), '#1d1310'))
    const glass = new THREE.CircleGeometry(1, POINTS)
    const p = glass.attributes.position, edge = outline(0.0004)
    p.setXYZ(0, 0.002, -0.001, 0.0032)
    for (let i = 1; i < p.count; i++) { const q = edge[(i - 1) % edge.length]; p.setXYZ(i, q.x, q.y, 0.0012) }
    const lens = tinted(wrap(indexed(glass), side), '#0b0e0d')
    const c = lens.attributes.color
    for (let i = 0; i < c.count; i++) { const k = smoothstep(lens.attributes.position.getY(i) - LEVEL, 0.004, -0.019); c.setXYZ(i, 0.004 + 0.035 * k, 0.005 + 0.026 * k, 0.005 + 0.014 * k) }
    parts.push(lens)
    const arm = new THREE.CatmullRomCurve3([[0.0655, 0.0905, 0.1085], [0.0735, 0.0905, 0.092], [0.0795, 0.0895, 0.05], [0.083, 0.0875, 0.012], [0.0825, 0.077, -0.006], [0.079, 0.061, -0.014]].map(([x, y, z]) => new THREE.Vector3(x * side, y, z)))
    const temple = new THREE.TubeGeometry(arm, 10, 0.0019, 5)
    const t = temple.attributes.position
    for (let i = 0; i < t.count; i++) { const c = arm.getPointAt(Math.floor(i / 6) / 10); t.setY(i, c.y + (t.getY(i) - c.y) * lerp(2.1, 1.3, Math.floor(i / 6) / 10)) }
    temple.computeVertexNormals()
    parts.push(tinted(temple, '#1d1310'))
    const line = new THREE.CatmullRomCurve3(outline(0.0004).map((q) => q.setZ(0.0039)), true)
    wire.push(wrap(indexed(new THREE.TubeGeometry(line, 24, 0.0006, 3, true)), side))
    wire.push(new THREE.CylinderGeometry(0.0012, 0.0012, 0.007, 8).translate(0.0665 * side, 0.0905, 0.1115))
  }
  const bridge = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.0125, 0.084, 0.1252], [-0.005, 0.0878, 0.1268], [0.005, 0.0878, 0.1268], [0.0125, 0.084, 0.1252]].map((p) => new THREE.Vector3(...p))), 6, 0.0024, 7)
  parts.push(tinted(bridge, '#1d1310'))
  return {
    anteojos: mesh(parts, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.14, side: THREE.DoubleSide })),
    frames: mesh(wire, new THREE.MeshStandardMaterial({ color: '#c7a35a', roughness: 0.28, metalness: 0.9 })),
  }
}

const RIM = [38, 25, 8, 2, 0]
const rim = (turn: number) => { const x = Math.min(3.999, Math.abs(turn) / 45), i = Math.floor(x); return lerp(RIM[i], RIM[i + 1], x - i) }

export function makeHats() {
  const { pelo, crest } = makePelo()
  const gorra = makeCap({ cloth: '#84201f', thread: '#eadfce', under: '#3f4038', word: 'BS AS' }, { skin: scalp, rim, long: 0.068 })
  const hats = { boina: makeBoina(), gorra, navidad: new THREE.Group().add(...makeGorro()), ...makeAnteojos(), pelo, crest }
  for (const o of Object.values(hats)) o.visible = false
  return hats
}
