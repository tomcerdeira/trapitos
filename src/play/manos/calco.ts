import * as THREE from 'three'

const LIFT = 0.004
const COLUMNS = 40
const ROWS = 16
const PIXELS = 1024

export interface Toque { at: THREE.Vector3; normal: THREE.Vector3; u: number; v: number }

/** A thin copy of one part of a car, with a picture on it that the player draws or rubs out. */
export class Calco {
  readonly geometry: THREE.BufferGeometry
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
  readonly pen: CanvasRenderingContext2D
  readonly canvas = document.createElement('canvas')
  readonly center = new THREE.Vector3()
  readonly normal = new THREE.Vector3()
  readonly across: THREE.Vector3
  readonly up: THREE.Vector3
  readonly size = new THREE.Vector2()
  readonly inside: boolean[] = []
  private low = new THREE.Vector2(Infinity, Infinity)
  private texture: THREE.CanvasTexture

  constructor(skin: THREE.BufferGeometry, across: THREE.Vector3, look: THREE.MeshStandardMaterialParameters = {}, pixels = PIXELS) {
    const geometry = this.geometry = skin.clone()
    const { position, normal } = geometry.attributes
    const v = new THREE.Vector3()
    const n = new THREE.Vector3()
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).addScaledVector(n.fromBufferAttribute(normal, i), LIFT)
      position.setXYZ(i, v.x, v.y, v.z)
    }
    for (let i = 0; i < normal.count; i++) this.normal.add(v.fromBufferAttribute(normal, i))
    this.normal.normalize()
    this.across = across.clone().addScaledVector(this.normal, -across.dot(this.normal)).normalize()
    this.up = this.normal.clone().cross(this.across)
    const flat = Array.from({ length: position.count }, (_, i) => { v.fromBufferAttribute(position, i); return new THREE.Vector2(v.dot(this.across), v.dot(this.up)) })
    const high = new THREE.Vector2(-Infinity, -Infinity)
    for (const p of flat) { this.low.min(p); high.max(p) }
    this.size.subVectors(high, this.low)
    geometry.computeBoundingBox()
    geometry.boundingBox!.getCenter(this.center)
    const uv = flat.map((p) => p.sub(this.low).divide(this.size))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv.flatMap((p) => [p.x, p.y]), 2))
    this.canvas.width = pixels
    this.canvas.height = Math.round(pixels * Math.min(1, this.size.y / this.size.x))
    this.pen = this.canvas.getContext('2d')!
    this.texture = new THREE.CanvasTexture(this.canvas)
    this.texture.colorSpace = THREE.SRGBColorSpace
    this.texture.anisotropy = 4
    this.mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: this.texture, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...look }))
    this.mesh.matrixAutoUpdate = false
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 3
    this.fillCells(uv)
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
  /** The cells under a stroke of `wide` by `tall` meters, turned by `angle`. */
  near(t: Toque, wide: number, tall: number, angle = 0): number[] {
    const [c, s] = [Math.cos(angle), Math.sin(angle)]
    return this.inside.flatMap((on, k) => {
      const [x, y] = Calco.cell(k)
      const [dx, dy] = [(x - t.u) * this.size.x, (y - t.v) * this.size.y]
      return on && Math.abs(dx * c + dy * s) < wide / 2 && Math.abs(dy * c - dx * s) < tall / 2 ? [k] : []
    })
  }
  get cells(): number { return this.inside.filter(Boolean).length }

  place(m: THREE.Matrix4): void { this.mesh.matrix.copy(m); this.mesh.matrixWorldNeedsUpdate = true; this.mesh.updateMatrixWorld(true) }
  redraw(): void { this.texture.needsUpdate = true }
  pixel(t: Toque): [number, number] { return [t.u * this.canvas.width, (1 - t.v) * this.canvas.height] }
  get perMeter(): number { return this.canvas.width / this.size.x }

  /** The point under the pointer. Outside of the shape it slides on the flat plane, not farther than the edge. */
  under(ray: THREE.Raycaster): Toque {
    const m = this.mesh.matrixWorld
    const normal = this.normal.clone().transformDirection(m)
    const hit = ray.intersectObject(this.mesh)[0]
    if (hit) return { at: hit.point, normal, u: hit.uv!.x, v: hit.uv!.y }
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, this.center.clone().applyMatrix4(m))
    const p = ray.ray.intersectPlane(plane, new THREE.Vector3()) ?? this.center.clone().applyMatrix4(m)
    p.applyMatrix4(m.clone().invert())
    const off = p.clone().sub(this.center)
    const flat = new THREE.Vector2(p.dot(this.across), p.dot(this.up)).sub(this.low).divide(this.size).clampScalar(0, 1)
    const depth = off.dot(this.normal) + this.center.dot(this.normal)
    const at = this.across.clone().multiplyScalar(this.low.x + flat.x * this.size.x).addScaledVector(this.up, this.low.y + flat.y * this.size.y).addScaledVector(this.normal, depth)
    return { at: at.applyMatrix4(m), normal, u: flat.x, v: flat.y }
  }

  dispose(): void {
    this.mesh.removeFromParent()
    this.geometry.dispose()
    this.texture.dispose()
    this.mesh.material.dispose()
  }
}
