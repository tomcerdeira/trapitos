import * as THREE from 'three'
import { onPlane } from './lado'

const LIFT = 0.004
const COLUMNS = 40
const ROWS = 16
const PIXELS = 1024

export interface Toque { at: THREE.Vector3; normal: THREE.Vector3; u: number; v: number }

export class Calco {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
  readonly pen: CanvasRenderingContext2D
  readonly canvas = document.createElement('canvas')
  readonly center = new THREE.Vector3()
  readonly normal = new THREE.Vector3()
  readonly across: THREE.Vector3
  readonly up: THREE.Vector3
  readonly size = new THREE.Vector2()
  readonly inside: boolean[] = []
  readonly cells: number
  private low = new THREE.Vector2()
  private geometry: THREE.BufferGeometry
  private depth: number
  private texture: THREE.CanvasTexture

  constructor(skin: THREE.BufferGeometry, across: THREE.Vector3, look: THREE.MeshStandardMaterialParameters = {}, pixels = PIXELS) {
    this.geometry = skin.clone()
    this.lift()
    this.across = across.clone().addScaledVector(this.normal, -across.dot(this.normal)).normalize()
    this.up = this.normal.clone().cross(this.across)
    const points = this.points()
    this.depth = Math.max(...points.map((p) => p.dot(this.normal)))
    const uv = this.flatten(points)
    this.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv.flatMap((p) => [p.x, p.y]), 2))
    this.geometry.computeBoundingBox()
    this.geometry.boundingBox!.getCenter(this.center)
    this.canvas.width = pixels
    this.canvas.height = Math.round(pixels * Math.min(1, this.size.y / this.size.x))
    this.pen = this.canvas.getContext('2d')!
    this.texture = new THREE.CanvasTexture(this.canvas)
    this.texture.colorSpace = THREE.SRGBColorSpace
    this.texture.anisotropy = 4
    this.mesh = new THREE.Mesh(this.geometry, new THREE.MeshStandardMaterial({ map: this.texture, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...look }))
    this.mesh.matrixAutoUpdate = false
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 3
    this.fillCells(uv)
    this.cells = this.inside.filter(Boolean).length
  }

  private points(): THREE.Vector3[] {
    const { position } = this.geometry.attributes
    return Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i))
  }
  private lift() {
    const { position, normal } = this.geometry.attributes
    const n = new THREE.Vector3()
    this.points().forEach((p, i) => {
      this.normal.add(n.fromBufferAttribute(normal, i))
      p.addScaledVector(n, LIFT)
      position.setXYZ(i, p.x, p.y, p.z)
    })
    this.normal.normalize()
  }
  private flatten(points: THREE.Vector3[]): THREE.Vector2[] {
    const flat = points.map((p) => new THREE.Vector2(p.dot(this.across), p.dot(this.up)))
    const { min, max } = new THREE.Box2().setFromPoints(flat)
    this.low.copy(min)
    this.size.subVectors(max, min)
    return flat.map((p) => p.sub(min).divide(this.size))
  }
  private fillCells(uv: THREE.Vector2[]) {
    const side = (a: THREE.Vector2, b: THREE.Vector2, x: number, y: number) => (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x)
    for (let k = 0; k < COLUMNS * ROWS; k++) {
      const [x, y] = Calco.cell(k)
      let hit = false
      for (let i = 0; i < uv.length && !hit; i += 3) {
        const s = [side(uv[i], uv[i + 1], x, y), side(uv[i + 1], uv[i + 2], x, y), side(uv[i + 2], uv[i], x, y)]
        hit = s.every((q) => q >= 0) || s.every((q) => q <= 0)
      }
      this.inside.push(hit)
    }
  }
  static cell(k: number): [number, number] { return [((k % COLUMNS) + 0.5) / COLUMNS, (Math.floor(k / COLUMNS) + 0.5) / ROWS] }
  near(t: Toque, wide: number, tall: number, angle = 0): number[] {
    const [c, s] = [Math.cos(angle), Math.sin(angle)]
    return this.inside.flatMap((on, k) => {
      const [x, y] = Calco.cell(k)
      const [dx, dy] = [(x - t.u) * this.size.x, (y - t.v) * this.size.y]
      return on && Math.abs(dx * c + dy * s) < wide / 2 && Math.abs(dy * c - dx * s) < tall / 2 ? [k] : []
    })
  }

  place(m: THREE.Matrix4): void { this.mesh.matrix.copy(m); this.mesh.matrixWorldNeedsUpdate = true; this.mesh.updateMatrixWorld(true) }
  redraw(): void { this.texture.needsUpdate = true }
  pixel(t: Toque): [number, number] { return [t.u * this.canvas.width, (1 - t.v) * this.canvas.height] }
  get perMeter(): number { return this.canvas.width / this.size.x }

  under(ray: THREE.Raycaster): Toque {
    const m = this.mesh.matrixWorld
    const normal = this.normal.clone().transformDirection(m)
    const hit = ray.intersectObject(this.mesh)[0]
    const back = m.clone().invert()
    if (hit) {
      this.depth = hit.point.clone().applyMatrix4(back).dot(this.normal)
      return { at: hit.point, normal, u: hit.uv!.x, v: hit.uv!.y }
    }
    const middle = this.center.clone().addScaledVector(this.normal, this.depth - this.center.dot(this.normal)).applyMatrix4(m)
    const p = onPlane(ray, normal, middle).applyMatrix4(back)
    const flat = new THREE.Vector2(p.dot(this.across), p.dot(this.up)).sub(this.low).divide(this.size).clampScalar(0, 1)
    const at = this.across.clone().multiplyScalar(this.low.x + flat.x * this.size.x).addScaledVector(this.up, this.low.y + flat.y * this.size.y).addScaledVector(this.normal, this.depth)
    return { at: at.applyMatrix4(m), normal, u: flat.x, v: flat.y }
  }

  dispose(): void {
    this.mesh.removeFromParent()
    this.geometry.dispose()
    this.texture.dispose() // not the material: its shader would go too, and the next game would build it again
  }
}
