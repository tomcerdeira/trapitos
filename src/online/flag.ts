import * as THREE from 'three'

export const POLE = 4.4
const COLUMNS = 15, ROWS = 8
const WIDTH = 2.5, HEIGHT = 1.55
const STEP = 1 / 90
const TURNS = 5
const GRAVITY = 5
const DRAG = 2.2
const FAR = 3

/** A kitchen rag in the color of the team, with the grid of the weave. */
export function weave(color: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = 240
  const g = canvas.getContext('2d')!
  g.fillStyle = color
  g.fillRect(0, 0, 384, 240)
  g.fillStyle = 'rgba(255, 255, 255, 0.92)'
  for (const y of [26, 196]) g.fillRect(0, y, 384, 18)
  for (const x of [26, 340]) g.fillRect(x, 0, 18, 240)
  g.fillStyle = 'rgba(20, 24, 40, 0.16)'
  for (let x = 0; x < 384; x += 16) g.fillRect(x, 0, 5, 240)
  for (let y = 0; y < 240; y += 16) g.fillRect(0, y, 384, 5)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

export const clothOf = (color: string) => {
  const map = weave(color)
  return new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 0.9, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.25 })
}

/** A rag on a pole. The cloth is a net of points that the pole pulls and the wind pushes. */
export class Flag {
  readonly root = new THREE.Group()
  /** The foot of the pole, its direction and its size. The cloth goes after them. */
  readonly foot = new THREE.Vector3()
  readonly up = new THREE.Vector3(0, 1, 0)
  size = 1
  private readonly pole: THREE.Mesh
  private readonly cloth: THREE.Mesh<THREE.PlaneGeometry>
  private readonly at = new Float64Array(COLUMNS * ROWS * 3)
  private readonly old = new Float64Array(COLUMNS * ROWS * 3)
  /** Two points, the length between them, and how much of the pull moves each one. The pole holds the first column. */
  private readonly links: { i: number; j: number; length: number; ka: number; kb: number }[] = []
  private readonly last = new THREE.Vector3(Infinity)
  private left = 0

  constructor(color: string) {
    this.cloth = new THREE.Mesh(new THREE.PlaneGeometry(WIDTH, HEIGHT, COLUMNS - 1, ROWS - 1), clothOf(color))
    this.cloth.castShadow = true
    this.cloth.frustumCulled = false
    const wood = new THREE.MeshStandardMaterial({ color: '#b98a55', roughness: 0.8 })
    this.pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, POLE, 10).translate(0, POLE / 2, 0), wood)
    this.pole.add(new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10).translate(0, POLE, 0), new THREE.MeshStandardMaterial({ color: '#e8b93c', roughness: 0.35, metalness: 0.6 })))
    this.pole.castShadow = true
    this.root.add(this.pole, this.cloth)
    const w = WIDTH / (COLUMNS - 1), h = HEIGHT / (ROWS - 1)
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLUMNS; c++) for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [-1, 1], [2, 0]]) {
      if (c + dc < 0 || c + dc >= COLUMNS || r + dr >= ROWS) continue
      const share = c && c + dc ? 0.5 : 1
      this.links.push({ i: (r * COLUMNS + c) * 3, j: ((r + dr) * COLUMNS + c + dc) * 3, length: Math.hypot(dc * w, dr * h), ka: c ? share : 0, kb: c + dc ? share : 0 })
    }
  }

  get top() { return this.foot.clone().addScaledVector(this.up, POLE * this.size) }

  private pin(r: number, out: THREE.Vector3) {
    return out.copy(this.foot).addScaledVector(this.up, (POLE - 0.1 - r * HEIGHT / (ROWS - 1)) * this.size)
  }

  private reset(wind: THREE.Vector3) {
    const p = new THREE.Vector3(), far = wind.clone().setY(0).normalize()
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLUMNS; c++) {
      this.pin(r, p).addScaledVector(far, c * WIDTH / (COLUMNS - 1) * this.size)
      for (const list of [this.at, this.old]) p.toArray(list, (r * COLUMNS + c) * 3)
    }
  }

  private step(t: number, wind: THREE.Vector3, floor: number) {
    const { at, old, links } = this, keep = Math.exp(-DRAG * STEP)
    for (let i = 0; i < at.length; i += 3) {
      const c = i / 3 % COLUMNS, r = Math.floor(i / 3 / COLUMNS)
      if (!c) continue
      const gust = 1 + 0.45 * Math.sin(t * 5.1 + r * 0.5) + 0.3 * Math.sin(t * 9.7 - c * 0.7)
      const side = 1.1 * Math.sin(t * 7.3 - c * 0.85 + r * 0.25)
      const x = at[i], y = at[i + 1], z = at[i + 2]
      at[i] = x + (x - old[i]) * keep + (wind.x * gust - wind.z * side) * DRAG * STEP * STEP
      at[i + 1] = y + (y - old[i + 1]) * keep + (-GRAVITY + 0.6 * Math.sin(t * 6 + c)) * STEP * STEP
      at[i + 2] = z + (z - old[i + 2]) * keep + (wind.z * gust + wind.x * side) * DRAG * STEP * STEP
      old[i] = x; old[i + 1] = y; old[i + 2] = z
    }
    const pin = new THREE.Vector3()
    for (let turn = 0; turn < TURNS; turn++) {
      for (let r = 0; r < ROWS; r++) this.pin(r, pin).toArray(at, r * COLUMNS * 3)
      for (const { i, j, length, ka, kb } of links) {
        const x = at[j] - at[i], y = at[j + 1] - at[i + 1], z = at[j + 2] - at[i + 2]
        const now = Math.sqrt(x * x + y * y + z * z) || 1e-6, pull = (now - length * this.size) / now
        at[i] += x * pull * ka; at[i + 1] += y * pull * ka; at[i + 2] += z * pull * ka
        at[j] -= x * pull * kb; at[j + 1] -= y * pull * kb; at[j + 2] -= z * pull * kb
      }
      for (let i = 1; i < at.length; i += 3) if (at[i] < floor + 0.04) at[i] = floor + 0.04
    }
  }

  /** `wind` is the air that the cloth feels: the wind less the speed of the pole. */
  update(dt: number, t: number, wind: THREE.Vector3, floor: number) {
    this.pole.position.copy(this.foot)
    this.pole.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, this.up)
    this.pole.scale.setScalar(this.size)
    if (!(this.last.distanceTo(this.foot) < FAR)) this.reset(wind)
    this.last.copy(this.foot)
    for (this.left = Math.min(this.left + dt, 0.05); this.left >= STEP; this.left -= STEP) this.step(t - this.left, wind, floor)
    const shape = this.cloth.geometry, place = shape.getAttribute('position')
    this.cloth.position.copy(this.foot)
    for (let i = 0; i < place.count; i++) place.setXYZ(i, this.at[i * 3] - this.foot.x, this.at[i * 3 + 1] - this.foot.y, this.at[i * 3 + 2] - this.foot.z)
    place.needsUpdate = true
    shape.computeVertexNormals()
  }
}
