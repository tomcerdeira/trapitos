import * as THREE from 'three'
import { shareUniforms, U } from '../core/uniforms'
import type { Auto } from './auto'
import type { Catalog } from './catalog'
import { bust, driverBust } from './bust'
import { farMaterial } from './material'
import { Esquirlas } from './esquirlas'
import { Sprites } from './sprites'

const PLATES = { cols: 4, rows: 12 }
const LETTERS = 'ABCDEFGHJKLMNPRSTUVWXYZ'
function plateSheet(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 1024
  const g = c.getContext('2d')!
  const [w, h] = [c.width / PLATES.cols, c.height / PLATES.rows]
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  for (let i = 0; i < PLATES.cols * PLATES.rows; i++) {
    const [x, y] = [(i % PLATES.cols) * w, Math.floor(i / PLATES.cols) * h]
    g.fillStyle = '#eef0ee'
    g.fillRect(x, y, w, h)
    g.fillStyle = '#16408f'
    g.fillRect(x, y, w, h * 0.25)
    g.fillStyle = '#fff'
    g.font = `600 ${h * 0.16}px "Archivo Variable", sans-serif`
    g.fillText('REPÚBLICA ARGENTINA', x + w / 2, y + h * 0.14)
    const l = (k: number) => LETTERS[(i * 7 + k * 11 + 3) % LETTERS.length]
    g.fillStyle = '#121317'
    g.font = `800 ${h * 0.62}px "Archivo Variable", sans-serif`
    g.fillText(`A${'ABCDEFG'[i % 7]} ${String((i * 137 + 211) % 1000).padStart(3, '0')} ${l(1)}${l(2)}`, x + w / 2, y + h * 0.65, w * 0.92)
    g.strokeStyle = '#33363c'
    g.lineWidth = 3
    g.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  return new THREE.CanvasTexture(c)
}
const shadowSheet = () => canvasTexture(64, 128, (g) => {
  g.filter = 'blur(6px)'
  g.fillStyle = '#000'
  g.beginPath()
  g.roundRect(13, 13, 38, 102, 9)
  g.fill()
})
const poolSheet = () => canvasTexture(128, 256, (g) => {
  g.fillStyle = '#000'
  g.fillRect(0, 0, 128, 256)
  g.globalCompositeOperation = 'lighter'
  for (const x of [46, 82]) {
    const f = g.createRadialGradient(x, 150, 4, x, 128, 118)
    f.addColorStop(0, 'rgba(255,232,190,.95)')
    f.addColorStop(0.35, 'rgba(255,214,150,.35)')
    f.addColorStop(1, 'rgba(0,0,0,0)')
    g.save()
    g.translate(x, 0)
    g.scale(0.42, 1)
    g.translate(-x, 0)
    g.fillStyle = f
    g.fillRect(-300, 0, 760, 256)
    g.restore()
  }
})

const m = new THREE.Matrix4()
const local = new THREE.Matrix4()
const p = new THREE.Vector3()
const q = new THREE.Quaternion()
const s = new THREE.Vector3()
const e = new THREE.Euler(0, 0, 0, 'YXZ')
const shirts = ['#30527a', '#8c3b2e', '#d8d2c2', '#3f5a42', '#202227', '#b58a3e'].map(color => new THREE.Color(color))

const DISTANT = 4
const faces: Record<string, number> = {
  Hincha: 0, Tachero: 0, 'Recién recibida': 1, 'Mamá al volante': 1, Influencer: 1,
  Jubilado: 2, 'Economista de la tele': 2, Turista: 3, Cheto: 3, 'Porteño de ley': 0,
}

class Copies {
  readonly mesh: THREE.InstancedMesh
  constructor(g: THREE.BufferGeometry, mat: THREE.Material, private cap: number, order = 0) {
    this.mesh = new THREE.InstancedMesh(g, mat, cap)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = order
    this.mesh.count = 0
  }
  push(matrix: THREE.Matrix4): number {
    if (this.mesh.count >= this.cap) return -1
    matrix.toArray(this.mesh.instanceMatrix.array, this.mesh.count * 16)
    return this.mesh.count++
  }
  end() { this.mesh.visible = this.mesh.count > 0; this.mesh.instanceMatrix.needsUpdate = true }
}

interface Puff { x: number; y: number; z: number; vx: number; vz: number; age: number; dark: number }

export class CarFx {
  readonly debris = new Esquirlas()
  readonly root = new THREE.Group()
  private shadow: Copies
  private plate: Copies
  private drivers: Copies[]
  private beam: Copies
  private pool: Copies
  private flares = new Sprites(420, true)
  private smoke = new Sprites(90, false)
  private puffs: Puff[] = []
  private cell = new THREE.InstancedBufferAttribute(new Float32Array(160 * 2), 2)
  private beamMat: THREE.ShaderMaterial

  constructor(private catalog: Catalog) {
    const flat = () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    const decal = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }
    this.shadow = new Copies(flat(), new THREE.MeshBasicMaterial({ map: shadowSheet(), color: '#000', opacity: 0.85, ...decal }), 420, 1)
    this.pool = new Copies(flat(), new THREE.MeshBasicMaterial({ map: poolSheet(), blending: THREE.AdditiveBlending, ...decal }), 24, 1)
    this.pool.mesh.setColorAt(0, new THREE.Color())
    this.plate = new Copies(new THREE.PlaneGeometry(0.4, 0.13).setAttribute('aCell', this.cell), this.plateMaterial(), 160)
    const cloth = farMaterial('', null)
    this.drivers = [0, 1, 2, 3, DISTANT].map(i => new Copies(this.driverGeometry(i), cloth, 40))
    this.beamMat = this.beamMaterial()
    this.beam = new Copies(this.cone(), this.beamMat, 40, 3)
    this.root.add(this.shadow.mesh, this.pool.mesh, this.plate.mesh, ...this.drivers.map(d => d.mesh), this.beam.mesh, this.flares.points, this.smoke.points, this.debris.root)
  }

  private plateMaterial() {
    const mat = new THREE.MeshStandardMaterial({ map: plateSheet(), roughness: 0.45 })
    mat.onBeforeCompile = (sh) => {
      shareUniforms(sh)
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aCell;')
        .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = (uv + aCell) / vec2(${PLATES.cols}.0, ${PLATES.rows}.0);`)
    }
    mat.customProgramCacheKey = () => 'patente'
    return mat
  }
  private driverGeometry(i: number) {
    const g = (i === DISTANT ? bust('#ffffff', 0, 0, 1) : driverBust(i)).build()
    const zeros = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(40 * n), n)
    return g.setAttribute('aTint', zeros(3)).setAttribute('aLamp', zeros(4)).setAttribute('aMisc', zeros(4))
  }
  private cone() {
    const g = new THREE.CylinderGeometry(0.06, 1, 1, 20, 6, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2)
    return g.scale(1, 0.62, 1)
  }
  private beamMaterial() {
    return new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uHaz: { value: 0 } },
      vertexShader: `varying float vAlong; varying float vHigh; varying vec3 vN; varying vec3 vV;
void main() { vAlong = position.z; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vHigh = w.y; vec4 mv = viewMatrix * w;
vN = normalMatrix * mat3(instanceMatrix) * normalize(vec3(position.x, position.y * 2.6, 0.0001)); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uHaz; varying float vAlong; varying float vHigh; varying vec3 vN; varying vec3 vV;
void main() { float f = abs(dot(normalize(vN), normalize(vV))); float near = smoothstep(0.5, 4.0, length(vV));
float a = pow(f, 2.6) * pow(max(0.0, 1.0 - vAlong), 2.6) * smoothstep(0.02, 0.5, vHigh) * smoothstep(0.0, 0.03, vAlong) * near;
gl_FragColor = vec4(vec3(1.0, 0.86, 0.62) * a * uHaz, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
    })
  }

  begin() {
    for (const c of [this.shadow, this.plate, ...this.drivers, this.beam, this.pool]) c.mesh.count = 0
    this.flares.begin()
  }

  add(a: Auto, near: boolean, dist: number, camera: THREE.Vector3, night: number, t: number) {
    const v = this.catalog.get(a.key)!
    const [fx, fz] = [Math.sin(a.heading), Math.cos(a.heading)]
    e.set(0, a.heading, 0)
    q.setFromEuler(e)
    const ufo = a.key === 'ufo'
    if (dist < 150) this.shadow.push(m.compose(p.set(a.x, 0.018, a.z), q, s.set(v.dims.width * (ufo ? 1.3 : 1.62), 1, v.dims.len * 1.24)))
    e.set(a.pitch, a.heading, a.roll)
    m.compose(p.set(a.x, a.y, a.z), q.setFromEuler(e), s.set(1, 1, 1))
    if (near && dist < 32) this.close(a, v, dist)
    if (dist < 160) this.lights(a, v, dist, camera, night, t, fx, fz)
    if (night > 0.15 && a.moving && dist < 70) this.beams(a, v, night, fx, fz)
  }

  private close(a: Auto, v: { seat: [number, number, number] | null; plates: [number, number, number][]; key: string }, dist: number) {
    if (v.key !== 'bici' && v.key !== 'ufo') for (const [i, at] of v.plates.entries()) {
      if (v.key === 'moto' && !i) continue
      const k = this.plate.push(local.makeRotationY(i ? Math.PI : 0).setPosition(...at).premultiply(m))
      if (k < 0) break
      const n = (a.id * 5) % (PLATES.cols * PLATES.rows)
      this.cell.setXY(k, n % PLATES.cols, PLATES.rows - 1 - Math.floor(n / PLATES.cols))
    }
    if (!v.seat || !a.moving || v.key === 'ufo' || dist > 28) return
    const driver = this.drivers[dist > 14 ? DISTANT : faces[a.plan.driver.name] ?? 0]
    const k = driver.push(local.makeTranslation(...v.seat).premultiply(m))
    if (k < 0) return
    const c = shirts[(a.plan.color.charCodeAt(2) || 0) % shirts.length]
    driver.mesh.geometry.attributes.aTint.setXYZ(k, c.r, c.g, c.b)
  }

  private lights(a: Auto, v: { heads: [number, number, number][]; tails: [number, number, number][]; key: string; height: number }, dist: number, cam: THREE.Vector3, night: number, t: number, fx: number, fz: number) {
    const face = ((cam.x - a.x) * fx + (cam.z - a.z) * fz) / Math.max(1, dist)
    const [on, dim] = [a.moving ? 1 : 0, 0.25 + night * 0.75]
    const tick = (t * 1.5 + a.id * 0.37) % 1 < 0.52 ? 1 : 0
    const alarm = a.alarm > 0 && (t * 2.4) % 1 < 0.5 ? 1 : 0
    const wink = a.flash > 0 && (a.flash * 4) % 1 < 0.6 ? 1 : 0
    const list = face > 0 ? v.heads : v.tails
    const k = Math.min(1, Math.abs(face) * 1.4)
    for (const [i, at] of list.entries()) {
      p.set(...at).applyMatrix4(m)
      const y = p.y
      if (face > 0) {
        const w = k * k * Math.max(on * night, wink * 1.3)
        if (w > 0.03) this.flares.add(p.x, y, p.z, 0.34 + 0.75 * w, 1.5 * w, 1.25 * w, 0.85 * w)
      } else {
        const w = k * on * (night * 0.22 + a.brake * dim * 0.8)
        if (w > 0.03) this.flares.add(p.x, y, p.z, 0.26 + w * 0.5, 1.5 * w, 0.05 * w, 0.02 * w)
        if (on && (a.speed < -0.05 || a.parking)) this.flares.add(p.x, y - 0.06, p.z, 0.3, 0.6 * dim, 0.58 * dim, 0.5 * dim)
      }
      const side = i === 0 ? 1 : -1
      if (Math.max(a.blinker === side || a.blinker > 1 ? tick : 0, alarm)) this.flares.add(p.x + fz * side * 0.12, y, p.z - fx * side * 0.12, 0.42, 1.3 * dim + 0.2, 0.42 * dim + 0.06, 0.02)
    }
    if (!a.hail || (a.key !== 'patrulla' && a.key !== 'tow')) return
    const red = (t * 2.3) % 1 < 0.5
    p.set(red ? 0.33 : -0.33, v.height + (a.key === 'tow' ? 0.02 : 0.1), a.key === 'tow' ? 1.6 : 0.05).applyMatrix4(m)
    this.flares.add(p.x, p.y, p.z, 0.8 + night * 0.8, red ? 2 * dim : 0.05, 0.06 * dim, red ? 0.05 : 2.6 * dim)
  }

  private beams(a: Auto, v: { heads: [number, number, number][]; key: string; dims: { len: number } }, night: number, fx: number, fz: number) {
    const one = v.heads[0][0] < 0.3 || a.key === 'moto' || a.key === 'bici'
    e.set(0.01 + a.pitch, a.heading, 0)
    q.setFromEuler(e)
    for (const at of one ? [[0, v.heads[0][1], v.heads[0][2]] as const] : v.heads) {
      p.set(at[0], at[1], at[2]).applyMatrix4(m)
      this.beam.push(local.compose(p, q, s.set(1.15, 1.15, 8)))
    }
    const reach = v.dims.len / 2 + 6.4
    e.set(0, a.heading, 0)
    const k = this.pool.push(local.compose(p.set(a.x + fx * reach, 0.022, a.z + fz * reach), q.setFromEuler(e), s.set(6.5, 1, 14)))
    if (k >= 0) this.pool.mesh.setColorAt(k, poolTone.setScalar(night * 0.3))
  }

  paneOf(a: Auto): number { return this.catalog.get(a.key)!.height * 0.77 }

  puff(a: Auto) {
    if (this.puffs.length > 80) return
    const back = a.dims.len / 2 + 0.05
    const [fx, fz] = [Math.sin(a.heading), Math.cos(a.heading)]
    const side = -a.dims.width * 0.28
    this.puffs.push({ x: a.x - fx * back + fz * side, y: 0.32, z: a.z - fz * back - fx * side, vx: -fx * 0.7, vz: -fz * 0.7, age: 0, dark: a.key === 'colectivo' || a.key === 'truck' ? 1 : 0.35 })
  }

  end(dt: number, night: number) {
    this.debris.update(dt)
    this.smoke.begin()
    this.puffs = this.puffs.filter((o) => o.age < 1.5)
    const lit = 0.34 * (1 - night * 0.85)
    for (const o of this.puffs) {
      o.age += dt
      o.x += (o.vx * (1 - o.age * 0.5) + U.uWind.value.x * 0.5 * o.age) * dt
      o.z += (o.vz * (1 - o.age * 0.5) + U.uWind.value.y * 0.5 * o.age) * dt
      o.y += 0.32 * dt
      const k = o.age / 1.5
      this.smoke.add(o.x, o.y, o.z, 0.13 + k * 0.6, lit, lit, lit, (1 - k) * (0.08 + 0.22 * o.dark) * Math.min(1, o.age * 8))
    }
    this.smoke.end()
    this.flares.end()
    this.beamMat.uniforms.uHaz.value = night * 0.1
    for (const c of [this.shadow, this.plate, ...this.drivers, this.beam, this.pool]) c.end()
    for (const d of this.drivers) if (d.mesh.count) d.mesh.geometry.attributes.aTint.needsUpdate = true
    for (const x of [this.cell, this.pool.mesh.instanceColor!]) x.needsUpdate = true
  }
}
const poolTone = new THREE.Color()
