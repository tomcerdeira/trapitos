import * as THREE from 'three'
import type { Agarre, Mano } from '../../people/mano'
import { Model, ball, box, lathe, once } from '../../people/shapes'
import type { View } from '../../people/view'
import { choripan, pinza } from '../../puesto/parrilla'
import { type Rng, pick, seeded } from '../../rules'
import type { World } from '../world'
import type { Juego, Punta } from './faena'
import { aim, follow, onPlane } from './lado'

const CHORIS = 4
const COOK_SECONDS = 3.6
const READY = 0.75
const BURNT = 1.75
const APART = 0.125
const NEAR = 0.075
const MOVE_SECONDS = 0.38
const TOP = [0, 0.892, 1.085, 1.164]
const ASIDE = [0, 0, 0, -0.175]
const BOARD = 0.27
const FOV = 42
const [RAW, DONE, COAL] = ['#d98a78', '#7a3316', '#120d0b'].map((c) => new THREE.Color(c))
const GRIP: Agarre = { at: new THREE.Vector3(0, -0.27, 0.012), up: new THREE.Vector3(0, 1, 0.25), fingers: new THREE.Vector3(-0.8, 0.1, -0.7), curl: [0.75, 0.9, 0.95, 1, 1] }
const SALSAS = [{ name: 'chimichurri', tint: '#4f7a26' }, { name: 'criolla', tint: '#c8402a' }, { name: 'mayonesa', tint: '#f2e6b8' }] as const

const sausage = once(() => {
  const g = new THREE.CapsuleGeometry(0.0195, 0.112, 4, 14, 6).rotateX(Math.PI / 2)
  const at = g.attributes.position
  for (let i = 0; i < at.count; i++) at.setX(i, at.getX(i) + 1.6 * at.getZ(i) ** 2)
  g.computeVertexNormals()
  return g
})
const boardModel = once(() => new Model().add({ color: '#8a5b34', rough: 0.85 }, box(0.8, 0.022, 0.2, 0.005)))
const bowlModels = SALSAS.map(({ tint }) => once(() => new Model()
  .add({ color: '#ece7da', rough: 0.35 }, lathe([[0, 0], [0.026, 0], [0.043, 0.03], [0.04, 0.03], [0.024, 0.006], [0, 0.005]], 22))
  .add({ color: tint, rough: 0.5 }, ball(0.036, 16), [0, 0.018, 0], [0, 0, 0], [1, 0.25, 1])))

interface Chorizo { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>; cooked: [number, number]; under: 0 | 1; heat: number; seat: number; from: THREE.Vector3; t: number; dish: number; state: 'fuego' | 'vuelta' | 'sale' | 'listo' }

export class Asar implements Juego {
  readonly seconds = 40
  private root = new THREE.Group()
  private tongs: THREE.Group
  private mano: Mano
  private choris: Chorizo[]
  private bowls: THREE.Group[]
  private wanted: (typeof SALSAS)[number]
  private sauced = false
  private good = 0
  private out = 0
  private happy = false
  private tip = ''
  private at: THREE.Vector3 | null = null

  constructor(private w: World, rng: Rng, level: number) {
    const { puesto, player } = w
    const { x, z } = puesto.fire!
    this.wanted = pick(rng, SALSAS)
    this.root.position.set(x + ASIDE[level], TOP[level], z)
    this.choris = Array.from({ length: CHORIS }, (_, i) => {
      const mesh = new THREE.Mesh(sausage().clone(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 }))
      mesh.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(mesh.geometry.attributes.position.count * 3), 3))
      mesh.position.copy(this.place(i))
      mesh.castShadow = true
      return { mesh, cooked: [0, 0], under: 0, heat: 0.8 + rng() * 0.45, seat: i, from: this.place(i), t: 0, dish: 0, state: 'fuego' }
    })
    const board = boardModel().group(new THREE.Group())
    board.position.set(0.03, 0.012, BOARD)
    this.bowls = bowlModels.map((m, i) => { const g = m().group(new THREE.Group()); g.position.set(-0.29 + i * 0.105, 0.023, BOARD); return g })
    this.root.add(board, ...this.bowls, ...this.choris.map((c) => c.mesh))
    this.tongs = puesto.make((o) => { o.en(0, -0.34, 0, 0, () => pinza(o, 0, 0, 0, 0), 0, Math.PI / 2) })
    this.mano = player.arm()
    puesto.cook(true)
    puesto.group('chori')!.add(this.root)
    w.crowd.root.add(this.tongs, this.mano.root)
  }

  private place(i: number) { return new THREE.Vector3((i - (CHORIS - 1) / 2) * APART, 0, -0.03) }
  private plate(i: number) { return new THREE.Vector3(0.1 + i * 0.085, 0.05, BOARD) }
  private get cooking() { return this.out < CHORIS }
  get part() { return (this.out + (this.sauced ? 1 : 0)) / (CHORIS + 1) }
  get worth() { return (this.good / CHORIS) * (this.happy ? 1 : 0.7) }
  get text() {
    if (this.part >= 1) return this.happy ? '¡Marche un chori!' : 'Yo no pedí esa salsa, maestro.'
    if (!this.cooking) return this.good ? `Ponele ${this.wanted.name}, maestro.` : 'Se quemó todo'
    return this.tip || 'Cuando salte, dalo vuelta. Cuando salte otra vez, sacalo'
  }

  shot(out: View) {
    this.root.updateWorldMatrix(true, false)
    out.pos.copy(this.root.localToWorld(new THREE.Vector3(0, 0.66, 0.6)))
    out.look.copy(this.root.localToWorld(new THREE.Vector3(0, 0, 0.09)))
    out.fov = FOV
  }

  update(dt: number, p: Punta, rise: number) {
    const { root, w, tongs } = this
    root.updateWorldMatrix(true, false)
    const floor = root.localToWorld(new THREE.Vector3(0, 0.02, 0))
    const aimed = onPlane(p.ray, new THREE.Vector3(0, 1, 0), floor)
    const local = root.worldToLocal(aimed.clone())
    for (const c of this.choris) this.cook(c, rise >= 1 ? dt : 0)
    if (p.hit) this.click(local)
    if (!this.cooking && !this.good) this.sauced = true
    this.at = follow(this.at, aimed.addScaledVector(new THREE.Vector3(0, 1, 0), p.down ? 0.005 : 0.05), dt * 22)
    tongs.position.copy(this.at)
    tongs.position.y += (rise - 1) * -0.4
    aim(tongs, new THREE.Vector3(-0.3, -0.5, -0.85).transformDirection(root.matrixWorld), new THREE.Vector3(0, 0.85, -0.5).transformDirection(root.matrixWorld))
    this.mano.hold(tongs, GRIP, w.camera)
  }

  private cook(c: Chorizo, dt: number) {
    const { mesh } = c
    c.t += dt
    if (c.state === 'fuego') {
      const before = c.cooked[c.under]
      const now = c.cooked[c.under] = before + (dt * c.heat) / COOK_SECONDS
      if (before < READY && now >= READY) this.w.sound.play('vueltaChori', this.w.player.pos)
      const hop = now < READY ? 0 : Math.min(1, (now - READY) * 3 + 0.35)
      mesh.position.copy(this.place(c.seat))
      mesh.position.y += Math.abs(Math.sin(c.t * 15)) * 0.011 * hop
      mesh.rotation.y = Math.sin(c.t * 31) * 0.07 * hop
    } else if (c.state !== 'listo') this.move(c)
    this.paint(c)
  }
  private move(c: Chorizo) {
    const { mesh } = c
    const k = Math.min(1, c.t / MOVE_SECONDS)
    const burnt = Math.max(...c.cooked) > BURNT
    const to = c.state === 'vuelta' ? this.place(c.seat) : burnt ? new THREE.Vector3(c.from.x * 2, -0.5, 1.2) : this.plate(c.dish)
    mesh.position.lerpVectors(c.from, to, k)
    mesh.position.y += Math.sin(k * Math.PI) * 0.13
    mesh.rotation.z = Math.PI * (c.under - (c.state === 'vuelta' ? 1 - k : 0))
    if (k < 1) return
    if (c.state === 'vuelta') { c.state = 'fuego'; c.t = 0; return }
    c.state = 'listo'
    mesh.visible = false
    this.out++
    if (!burnt) this.serve(c.dish)
  }
  private serve(dish: number) {
    const bread = this.w.puesto.make((o) => choripan(o, 0, 0, 0, Math.PI / 2, seeded(dish)))
    bread.position.copy(this.plate(dish)).setY(0.023)
    bread.scale.setScalar(0.85)
    this.root.add(bread)
    this.w.sound.play('moneda', this.w.player.pos)
  }
  private paint({ mesh: { geometry: { attributes: { position, color } } }, cooked }: Chorizo) {
    const tone = (v: number) => v < 1 ? RAW.clone().lerp(DONE, v) : DONE.clone().lerp(COAL, Math.min(1, (v - 1) / (BURNT - 1)))
    const [down, up] = cooked.map(tone)
    const c = new THREE.Color()
    for (let i = 0; i < position.count; i++) {
      const stripe = Math.abs(Math.sin(position.getZ(i) * 150)) > 0.9 ? 0.6 : 1
      c.copy(down).lerp(up, THREE.MathUtils.smoothstep(position.getY(i), -0.012, 0.012)).multiplyScalar(stripe)
      color.setXYZ(i, c.r, c.g, c.b)
    }
    color.needsUpdate = true
  }

  private click(at: THREE.Vector3) {
    if (!this.cooking) return this.season(at)
    const c = this.choris.filter((x) => x.state === 'fuego').sort((a, b) => Math.abs(a.mesh.position.x - at.x) - Math.abs(b.mesh.position.x - at.x))[0]
    if (!c || Math.abs(c.mesh.position.x - at.x) > NEAR || Math.abs(at.z) > 0.17) return
    const { sound, player } = this.w
    const done = c.cooked[c.under]
    if (done < READY) { this.tip = 'Todavía está crudo'; sound.play('mal', player.pos, 0.4); return }
    c.from = c.mesh.position.clone()
    c.t = 0
    const burnt = done > BURNT
    this.tip = burnt ? 'Ese se quemó' : ''
    if (burnt || c.under) { c.state = 'sale'; if (!burnt) c.dish = this.good++ }
    else { c.state = 'vuelta'; c.under = 1 }
    sound.play(burnt ? 'mal' : 'vueltaChori', player.pos)
  }
  private season(at: THREE.Vector3) {
    const i = this.bowls.findIndex((b) => Math.hypot(b.position.x - at.x, b.position.z - at.z) < 0.06)
    if (this.sauced || i < 0) return
    this.sauced = true
    this.happy = SALSAS[i] === this.wanted
    const { sound, player } = this.w
    sound.play(this.happy ? 'bien' : 'mal', player.pos)
    const drop = new Model().add({ color: SALSAS[i].tint, rough: 0.45 }, ball(0.012, 10))
    for (let n = 0; n < this.good; n++) for (const z of [-0.045, -0.015, 0.015, 0.045]) {
      const g = drop.group(new THREE.Group())
      g.position.copy(this.plate(n)).add(new THREE.Vector3(0, 0.028, z))
      this.root.add(g)
    }
  }

  close() {
    for (const o of [this.root, this.tongs, this.mano.root]) o.removeFromParent()
    for (const { mesh } of this.choris) { mesh.geometry.dispose(); mesh.material.dispose() }
    this.w.puesto.cook(false)
  }
}
