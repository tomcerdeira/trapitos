import * as THREE from 'three'

const W = 9
const H = 14
const N = W * H
/** Kinds of link: columns and rows it spans, and how stiff it is. Each end moves half of the pull. */
const KINDS = [[1, 0, 1], [0, 1, 1], [1, 1, 0.45], [-1, 1, 0.45], [2, 0, 0.16], [0, 2, 0.16]] as const
const PULL = KINDS.map((k) => 0.5 * k[2])
const STEP = 1 / 120
const LEVELS = [
  { base: '#8f8268', stripe: '#a5583a', shine: 0 },
  { base: '#f2c21a', stripe: '#1d3f91', shine: 0 },
  { base: '#74b4e0', stripe: '#ffffff', shine: 0 },
  { base: '#f4f1e8', stripe: '#c9281f', shine: 0 },
  { base: '#e2a81c', stripe: '#fff2b8', shine: 0.35 },
] as const

function weave(level: number): THREE.CanvasTexture {
  const { base, stripe } = LEVELS[level]
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 384
  const g = c.getContext('2d')!
  g.fillStyle = base
  g.fillRect(0, 0, 256, 384)
  g.fillStyle = stripe
  for (const [y, h] of [[26, 22], [56, 7], [299, 7], [314, 34]]) g.fillRect(0, y, 256, h)
  for (let y = 0; y < 384; y += 3) { g.fillStyle = `rgba(0,0,0,${0.05 + 0.05 * ((y / 3) % 2)})`; g.fillRect(0, y, 256, 1) }
  for (let x = 0; x < 256; x += 3) { g.fillStyle = 'rgba(255,255,255,.055)'; g.fillRect(x, 0, 1, 384) }
  for (let i = 0; i < 26; i++) {
    const [x, y, r] = [(i * 97) % 256, (i * 151) % 384, 8 + ((i * 37) % 26)]
    const s = g.createRadialGradient(x, y, 0, x, y, r)
    s.addColorStop(0, `rgba(40,26,14,${level === 4 ? 0.03 : 0.1})`)
    s.addColorStop(1, 'rgba(40,26,14,0)')
    g.fillStyle = s
    g.fillRect(0, 0, 256, 384)
  }
  g.strokeStyle = 'rgba(0,0,0,.28)'
  g.lineWidth = 3
  g.strokeRect(7, 7, 242, 370)
  if (!level) tear(g)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function tear(g: CanvasRenderingContext2D) {
  g.globalCompositeOperation = 'destination-out'
  const hole = (x: number, y: number, r: number) => {
    g.beginPath()
    for (let a = 0; a < 14; a++) { const q = r * (0.7 + 0.45 * Math.abs(Math.sin(a * 2.3 + x))); g.lineTo(x + Math.cos((a / 14) * Math.PI * 2) * q, y + Math.sin((a / 14) * Math.PI * 2) * q * 1.25) }
    g.fill()
  }
  for (const [x, y, r] of [[70, 150, 26], [178, 112, 17], [150, 236, 34], [52, 270, 20], [214, 292, 24], [110, 330, 15], [196, 190, 9]]) hole(x, y, r)
  g.beginPath(); g.moveTo(256, 236); g.lineTo(222, 262); g.lineTo(236, 300); g.lineTo(196, 330); g.lineTo(210, 384); g.lineTo(256, 384); g.fill()
  for (let x = 0; x < 256; x += 13) { const h = 14 + ((x * 31) % 46); g.beginPath(); g.moveTo(x, 384); g.lineTo(x + 5, 384 - h); g.lineTo(x + 10, 384); g.fill() }
  g.globalCompositeOperation = 'source-over'
}

export interface Capsule { a: THREE.Vector3; b: THREE.Vector3; r: number }

const TRAIL = 30

export class Cloth {
  readonly group = new THREE.Group()
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>
  private trail: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  private p = new Float64Array(N * 3)
  private o = new Float64Array(N * 3)
  /** Three numbers per link: where its two points start in p, and its kind. */
  private links: Uint16Array
  private left = 0
  private fresh = true
  private size: [number, number] = [0.44, 0.74]
  private textures = new Map<number, THREE.CanvasTexture>()
  private history: number[] = []
  private hand = new THREE.Vector3()
  tipSpeed = 0

  constructor() {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, W - 1, H - 1), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.92, alphaTest: 0.5 }))
    this.mesh.castShadow = this.mesh.receiveShadow = true
    this.mesh.frustumCulled = false
    this.trail = new THREE.Mesh(this.ribbon(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending }))
    this.trail.frustumCulled = false
    this.trail.visible = false
    this.group.add(this.mesh, this.trail)
    const links: number[][] = []
    const wave = new Uint16Array(N)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) KINDS.forEach(([dx, dy], kind) => {
      if (x + dx >= W || x + dx < 0 || y + dy >= H) return
      const a = y * W + x, b = a + dy * W + dx
      wave[a] = wave[b] = Math.max(wave[a], wave[b]) + 1
      links.push([wave[a], a * 3, b * 3, kind])
    })
    // Links of one wave share no point, so the CPU can overlap them. The result is the same as in grid order.
    this.links = Uint16Array.from(links.sort((a, b) => a[0] - b[0]).flatMap((l) => l.slice(1)))
    this.setLevel(0)
  }

  private ribbon() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3))
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TRAIL * 8), 4))
    g.setIndex(Array.from({ length: TRAIL - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat())
    return g
  }

  setLevel(level: number) {
    const k = Math.min(4, Math.max(0, Math.round(level)))
    if (!this.textures.has(k)) this.textures.set(k, weave(k))
    const m = this.mesh.material
    m.map = this.textures.get(k)!
    m.metalness = LEVELS[k].shine
    m.roughness = LEVELS[k].shine ? 0.42 : 0.92
    m.needsUpdate = true
    this.trail.material.color.set(LEVELS[k].base)
    this.size = [0.44 + k * 0.025, 0.74 + k * 0.05]
  }
  reset() { this.fresh = true }

  update(dt: number, t: number, hand: THREE.Vector3, down: THREE.Vector3, whip: number, body: readonly Capsule[], floor: number, wind: THREE.Vector2) {
    if (this.fresh || hand.distanceToSquared(this.hand) > 9) this.hang(hand)
    const from = this.hand.clone()
    this.left = Math.min(0.05, this.left + dt)
    const steps = Math.floor(this.left / STEP)
    const tip = (N - 1 - (W >> 1)) * 3
    const before = [this.p[tip], this.p[tip + 1], this.p[tip + 2]]
    for (let s = 1; s <= steps; s++) { this.tick(this.hand.lerpVectors(from, hand, s / steps), down, t + s * STEP, whip, body, floor, wind); this.remember() }
    this.left -= steps * STEP
    if (steps) this.tipSpeed = Math.hypot(this.p[tip] - before[0], this.p[tip + 1] - before[1], this.p[tip + 2] - before[2]) / (steps * STEP)
  }

  private hang(hand: THREE.Vector3) {
    for (let i = 0; i < N; i++) {
      this.p[i * 3] = hand.x + ((i % W) / (W - 1) - 0.5) * 0.1
      this.p[i * 3 + 1] = hand.y - Math.floor(i / W) * (this.size[1] / (H - 1))
      this.p[i * 3 + 2] = hand.z + Math.sin(i * 1.7) * 0.01
    }
    this.o.set(this.p)
    this.hand.copy(hand)
    this.history.length = 0
    this.fresh = false
  }

  private tick(hand: THREE.Vector3, down: THREE.Vector3, t: number, whip: number, body: readonly Capsule[], floor: number, wind: THREE.Vector2) {
    const { p, o } = this
    const drag = 0.988
    for (let i = 0; i < N; i++) {
      const k = i * 3
      const gust = 1 + 0.8 * Math.sin(t * 2.7 + p[k] * 3 + i * 0.05)
      const flap = Math.sin(t * 9 + (i % W) * 0.9 + Math.floor(i / W) * 0.6) * 0.7
      const vx = Math.max(-0.17, Math.min(0.17, p[k] - o[k])) * drag
      const vy = Math.max(-0.17, Math.min(0.17, p[k + 1] - o[k + 1])) * drag
      const vz = Math.max(-0.17, Math.min(0.17, p[k + 2] - o[k + 2])) * drag
      o[k] = p[k]; o[k + 1] = p[k + 1]; o[k + 2] = p[k + 2]
      p[k] += vx + (wind.x * 1.6 * gust + flap * wind.y) * STEP * STEP
      p[k + 1] += vy + (-9.8 + flap * 0.4) * STEP * STEP
      p[k + 2] += vz + (wind.y * 1.6 * gust + flap * wind.x) * STEP * STEP
    }
    const rx = (this.size[0] / (W - 1)) * (1 - whip * 0.62)
    const ry = (this.size[1] / (H - 1)) * (1 + whip * 0.36)
    const rest = KINDS.map(([dx, dy]) => Math.hypot(dx * rx, dy * ry))
    for (let it = 0; it < 7; it++) {
      this.solve(rest)
      this.pin(hand, down)
    }
    this.avoid(body, floor)
  }

  private solve(rest: readonly number[]) {
    const { p, links } = this
    for (let l = 0; l < links.length; l += 3) {
      const a = links[l], b = links[l + 1], kind = links[l + 2]
      const ax = p[a], ay = p[a + 1], az = p[a + 2], bx = p[b], by = p[b + 1], bz = p[b + 2]
      const dx = bx - ax, dy = by - ay, dz = bz - az
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6
      const k = ((d - rest[kind]) / d) * PULL[kind]
      p[a] = ax + dx * k; p[a + 1] = ay + dy * k; p[a + 2] = az + dz * k
      p[b] = bx - dx * k; p[b + 1] = by - dy * k; p[b + 2] = bz - dz * k
    }
  }

  private pin(hand: THREE.Vector3, down: THREE.Vector3) {
    for (let y = 0; y < 2; y++) for (let x = 0; x < W; x++) {
      const k = (y * W + x) * 3
      const fold = (x % 2 ? 1 : -1) * 0.011
      const s = (x / (W - 1) - 0.5) * 0.05
      this.p[k] = hand.x + s + down.x * y * 0.05
      this.p[k + 1] = hand.y + down.y * y * 0.05
      this.p[k + 2] = hand.z + fold + down.z * y * 0.05
    }
  }

  private avoid(body: readonly Capsule[], floor: number) {
    const { p, o } = this
    for (let i = W * 2; i < N; i++) {
      const k = i * 3
      for (const c of body) {
        const ax = c.b.x - c.a.x, ay = c.b.y - c.a.y, az = c.b.z - c.a.z
        const u = Math.min(1, Math.max(0, ((p[k] - c.a.x) * ax + (p[k + 1] - c.a.y) * ay + (p[k + 2] - c.a.z) * az) / (ax * ax + ay * ay + az * az || 1)))
        const dx = p[k] - c.a.x - ax * u, dy = p[k + 1] - c.a.y - ay * u, dz = p[k + 2] - c.a.z - az * u
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz)
        if (d >= c.r || d < 1e-6) continue
        const f = (c.r - d) / d
        p[k] += dx * f; p[k + 1] += dy * f; p[k + 2] += dz * f
      }
      if (p[k + 1] < floor + 0.015) { p[k + 1] = floor + 0.015; o[k] = p[k]; o[k + 2] = p[k + 2] }
    }
  }

  draw(origin: THREE.Vector3, strength: number) {
    this.group.position.copy(origin)
    const a = this.mesh.geometry.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < N; i++) a.setXYZ(i, this.p[i * 3] - origin.x, this.p[i * 3 + 1] - origin.y, this.p[i * 3 + 2] - origin.z)
    a.needsUpdate = true
    this.mesh.geometry.computeVertexNormals()
    this.drawTrail(origin, strength)
  }

  private remember() {
    const mid = (Math.floor(H * 0.72) * W + (W >> 1)) * 3
    const tip = (N - 1 - (W >> 1)) * 3
    this.history.unshift(this.p[mid], this.p[mid + 1], this.p[mid + 2], this.p[tip], this.p[tip + 1], this.p[tip + 2])
    if (this.history.length > TRAIL * 6) this.history.length = TRAIL * 6
  }

  private drawTrail(origin: THREE.Vector3, strength: number) {
    const power = THREE.MathUtils.clamp((this.tipSpeed - 5) / 9, 0, 1) * strength
    this.trail.visible = strength > 0.02
    if (!this.trail.visible) return
    const pos = this.trail.geometry.attributes.position as THREE.BufferAttribute
    const col = this.trail.geometry.attributes.color as THREE.BufferAttribute
    const last = this.history.length / 6 - 1
    for (let i = 0; i < TRAIL; i++) {
      const k = Math.min(i, last) * 6
      const fade = (1 - i / (TRAIL - 1)) ** 2 * (0.2 + 0.8 * power)
      for (let e = 0; e < 2; e++) {
        const q = k + e * 3
        pos.setXYZ(i * 2 + e, this.history[q] - origin.x, this.history[q + 1] - origin.y, this.history[q + 2] - origin.z)
        col.setXYZW(i * 2 + e, 1, 1, 1, fade * (e ? 0.7 : 0) * strength)
      }
    }
    pos.needsUpdate = col.needsUpdate = true
  }
}
