import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { atOnce, spread } from '../core/spread'
import { merged, sheet, tinted } from './malla'
import type { Rig } from './rig'
import { METER, Surface } from './superficie'

const { lerp, smoothstep } = THREE.MathUtils
const NECKLACE = [[0.1, 0.915], [0.092, 0.84], [0.07, 0.755], [0.038, 0.685], [0.012, 0.655], [0, 0.65]] as const
const LINKS = 80
const LINK = { long: 0.0051 * METER, wide: 0.003 * METER, wire: 0.0009 * METER }

function chainLinks(on: Surface) {
  const half = NECKLACE.map(([x, z]) => new THREE.Vector3(x, 0, z))
  const path = new THREE.CatmullRomCurve3([...half, ...half.slice(0, -1).reverse().map((p) => p.clone().setX(-p.x))])
  const at = path.getSpacedPoints(LINKS).map((p) => on.chest(p.x, p.z, LINK.wide * 0.55))
  const taut = at.map((p, i) => p.clone().setY(Math.min(p.y, ((at[i - 2] ?? p).y + (at[i + 2] ?? p).y) / 2)))
  const parts: THREE.BufferGeometry[] = [], anchors: THREE.Vector3[] = []
  const add = (g: THREE.BufferGeometry, anchor: THREE.Vector3) => { parts.push(g); for (let i = 0; i < g.attributes.position.count; i++) anchors.push(anchor) }
  const m = new THREE.Matrix4()
  const outward = (p: THREE.Vector3) => on.chest(p.x + 0.02, p.z).sub(on.chest(p.x - 0.02, p.z)).cross(on.chest(p.x, p.z + 0.02).sub(on.chest(p.x, p.z - 0.02))).normalize()
  for (let i = 1; i < LINKS; i++) {
    const along = taut[i + 1].clone().sub(taut[i - 1]).normalize()
    const out = outward(taut[i])
    if (out.y > 0) out.negate()
    const across = out.clone().cross(along).normalize()
    out.crossVectors(along, across).applyAxisAngle(along, i % 2 ? 0.5 : -0.5)
    across.crossVectors(out, along)
    const g = new THREE.TorusGeometry(1, LINK.wire / LINK.wide, 4, 9).scale(LINK.long, LINK.wide, LINK.wide)
    add(g.applyMatrix4(m.makeBasis(along, across, out).setPosition(taut[i])), taut[i])
  }
  const low = taut[LINKS / 2]
  const face = new THREE.LatheGeometry([[0, 0.0012], [0.009, 0.0014], [0.0098, 0.0026], [0.0112, 0.0028], [0.0118, 0.0016], [0.0118, -0.001], [0, -0.001]].map(([r, y]) => new THREE.Vector2(r * METER, y * METER)), 28)
  const star = new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const r = (i % 2 ? 0.0028 : 0.0066) * METER, a = i * Math.PI / 5; return new THREE.Vector2(Math.sin(a) * r, Math.cos(a) * r) }))
  const relief = new THREE.ExtrudeGeometry(star, { depth: 0.0006 * METER, bevelThickness: 0.0004 * METER, bevelSize: 0.0004 * METER, bevelSegments: 1 }).translate(0, 0, 0.0012 * METER).rotateX(-Math.PI / 2)
  const drop = low.z - 0.0175 * METER
  const hang = on.chest(0, drop, 0.0035 * METER)
  const n = outward(hang)
  if (n.y > 0) n.negate()
  const up = new THREE.Vector3(0, 0, 1).addScaledVector(n, -n.z).normalize()
  const basis = m.makeBasis(new THREE.Vector3().crossVectors(up, n), n, up.clone().negate()).setPosition(hang)
  for (const g of [face, relief]) add(g.applyMatrix4(basis), hang)
  add(new THREE.TorusGeometry(0.003 * METER, 0.0009 * METER, 5, 12).rotateY(Math.PI / 2).translate(0, (low.y + hang.y) / 2, (low.z + drop) / 2 + 0.0055 * METER), hang)
  return on.dress(merged(parts), (i) => anchors[i])
}

const WAIST = { height: 0.262, turns: 56 }
const BAG = { half: 0.64, up: 0.048 * METER, down: 0.072 * METER, deep: 0.05 * METER }
const FACE = 0.72

function waistline(on: Surface) {
  const reach = Array.from({ length: WAIST.turns }, (_, i) => on.girth(i / WAIST.turns * Math.PI * 2, WAIST.height))
  const near = (i: number) => reach[((i % WAIST.turns) + WAIST.turns) % WAIST.turns]
  const soft = reach.map((r, i) => Math.max(r, (near(i - 3) + near(i - 2) + near(i - 1) + r + near(i + 1) + near(i + 2) + near(i + 3)) / 7))
  return (angle: number, out: number, z: number) => {
    const x = ((angle / (Math.PI * 2)) % 1 + 1) % 1 * WAIST.turns
    const i = Math.floor(x) % WAIST.turns
    const r = lerp(soft[i], soft[(i + 1) % WAIST.turns], x - Math.floor(x)) + out
    return new THREE.Vector3(Math.sin(angle) * r, -Math.cos(angle) * r, WAIST.height + z)
  }
}

function pouchParts(on: Surface) {
  const around = waistline(on)
  const center = 0.1
  const web = 0.018 * METER
  const belt = sheet(64, 3, (i, j) => {
    const edge = j === 0 || j === 3
    return { at: around(i / 64 * Math.PI * 2, (edge ? 0.0008 : 0.0036) * METER, lerp(-web, web, [0, 0.06, 0.94, 1][j])), uv: [i / 64 * 2, lerp(FACE + 0.03, 0.98, j / 3)] }
  }, true)
  const shell = (s: number, h: number) => {
    const side = Math.sqrt(Math.max(0, 1 - Math.abs(s) ** 2.6))
    const z = h > 0 ? h * BAG.up * (0.45 + 0.55 * side) : h * BAG.down * side ** 0.8
    const out = BAG.deep * side ** 0.75 * Math.sqrt(Math.max(0, 1 - Math.abs(h) ** 3.4)) * (h < -0.15 ? 1 : lerp(0.72, 1, smoothstep(-h, -1, 0.15)))
    return around(center + s * BAG.half, 0.004 * METER + out, z)
  }
  const bag = sheet(26, 14, (i, j) => {
    const [s, h] = [Math.sin((i / 26 - 0.5) * Math.PI), Math.sin((j / 14 - 0.5) * Math.PI)]
    return { at: shell(s, h), uv: [0.02 + 0.96 * (s + 1) / 2, 0.01 + (FACE - 0.02) * (h + 1) / 2] }
  })
  const metal = '#c8c6c0', plastic = '#2b2d31'
  const puller = (s: number, h: number) => {
    const p = shell(s, h)
    return [
      tinted(new RoundedBoxGeometry(0.008, 0.01, 0.007, 1, 0.002).scale(METER, METER, METER).translate(p.x, p.y - 0.004, p.z), metal, [0.5, 0.995]),
      tinted(new RoundedBoxGeometry(0.0055, 0.0035, 0.021, 1, 0.0012).scale(METER, METER, METER).translate(p.x, p.y - 0.0095, p.z - 0.015), '#a03a2c', [0.5, 0.995]),
    ]
  }
  const clasp = around(1.62, 0.004 * METER, 0)
  const turned = (g: THREE.BufferGeometry, dy: number) => g.scale(METER, METER, METER).translate(0, dy * METER, 0).rotateZ(1.62 - Math.PI / 2 + Math.PI / 2).translate(clasp.x, clasp.y, clasp.z)
  const buckle = [
    tinted(turned(new RoundedBoxGeometry(0.026, 0.009, 0.042, 2, 0.003), -0.002), plastic, [0.5, 0.995]),
    tinted(turned(new RoundedBoxGeometry(0.03, 0.007, 0.03, 2, 0.003).translate(0.026, 0, 0), -0.002), plastic, [0.5, 0.995]),
    tinted(turned(new RoundedBoxGeometry(0.008, 0.008, 0.044, 1, 0.002).translate(-0.04, 0, 0), -0.001), plastic, [0.5, 0.995]),
  ]
  const parts = [belt, bag, ...puller(0.52, 0.47), ...puller(-0.3, -0.2), ...buckle]
  const whole = merged(parts)
  const spine = new THREE.Vector3(0, -0.1, WAIST.height)
  return on.dress(whole, () => spine)
}

function pouchPaint() {
  const c = document.createElement('canvas')
  const [w, h] = [c.width, c.height] = [1024, 512]
  const g = c.getContext('2d')!
  const y = (v: number) => (1 - v) * h
  g.fillStyle = '#fff'
  g.fillRect(0, 0, w, h)
  const split = y(FACE * 0.52)
  g.fillStyle = '#2b3038'
  g.fillRect(0, y(FACE), w, split - y(FACE))
  g.fillStyle = '#7f2f26'
  g.fillRect(0, split, w, h - split)
  g.fillStyle = '#23272d'
  g.fillRect(0, y(0.99), w, y(FACE + 0.02) - y(0.99))
  g.fillStyle = 'rgba(0,0,0,.16)'
  for (let i = 0; i < w; i += 4) g.fillRect(i, y(FACE), 2, h)
  g.fillStyle = 'rgba(255,255,255,.07)'
  for (let j = y(FACE); j < h; j += 4) g.fillRect(0, j, w, 2)
  g.fillStyle = 'rgba(255,255,255,.09)'
  for (let i = 0; i < w; i += 6) g.fillRect(i, y(0.98), 3, y(FACE + 0.03) - y(0.98))
  const zipper = (v: number, x0: number, x1: number) => {
    const t = y(v)
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x0, t - 21, x1 - x0, 42)
    g.fillStyle = '#17191d'; g.fillRect(x0, t - 17, x1 - x0, 34)
    g.fillStyle = '#aaa79f'
    for (let x = x0; x < x1; x += 7) { g.fillRect(x, t - 5, 4, 6); g.fillRect(x + 3.5, t - 1, 4, 6) }
    g.setLineDash([9, 5]); g.strokeStyle = 'rgba(230,225,214,.5)'; g.lineWidth = 2
    for (const d of [-26, 26]) { g.beginPath(); g.moveTo(x0, t + d); g.lineTo(x1, t + d); g.stroke() }
    g.setLineDash([])
  }
  zipper(FACE * 0.735, 60, w - 60)
  zipper(FACE * 0.4, 230, w - 230)
  g.fillStyle = '#16181c'
  g.fillRect(0, split - 5, w, 10)
  g.fillStyle = '#d9d2c0'
  g.fillRect(w * 0.44, y(FACE * 0.255), 128, 42)
  g.fillStyle = '#23272d'
  g.font = '800 23px "Archivo Variable", sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText('LA CUADRA', w * 0.44 + 64, y(FACE * 0.255) + 22)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = THREE.RepeatWrapping
  t.anisotropy = 4
  return t
}

export function accessories(_rig: Rig, body: THREE.Group) {
  const wearer = body.children.find((o): o is THREE.SkinnedMesh => o instanceof THREE.SkinnedMesh && /body/.test((o.material as THREE.Material).name))!
  const hang = (m: THREE.Material) => { const o = new Surface(wearer).hang(m); o.castShadow = true; o.morphTargetInfluences = wearer.morphTargetInfluences; return o }
  const pouch = hang(new THREE.MeshStandardMaterial({ map: pouchPaint(), vertexColors: true, roughness: 0.82, side: THREE.DoubleSide }))
  const chain = hang(new THREE.MeshStandardMaterial({ color: '#dcae54', roughness: 0.3, metalness: 0.72 }))
  body.add(pouch, chain)
  const fitted = new Map<THREE.SkinnedMesh, THREE.BufferGeometry | string>()
  let slowly = false
  function* fit(o: THREE.SkinnedMesh, make: (on: Surface) => Generator<void, THREE.BufferGeometry>): Generator<void, void> {
    const cloth = wearer.children.find((c): c is THREE.SkinnedMesh => c instanceof THREE.SkinnedMesh && c.visible)
    const now = cloth?.geometry ?? 'chaleco'
    if (!o.visible || fitted.get(o) === now) return
    fitted.set(o, now)
    const made = yield* make(new Surface(wearer, cloth ? [cloth.geometry] : []))
    o.geometry.dispose()
    o.geometry = made
  }
  function* both() { yield* fit(pouch, pouchParts); yield* fit(chain, chainLinks) }
  return {
    pouch, chain,
    update() { if (!slowly) atOnce(both()) },
    async updateSlowly() { slowly = true; await spread(both()); slowly = false },
  }
}
