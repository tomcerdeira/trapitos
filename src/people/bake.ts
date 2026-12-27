import * as THREE from 'three'
import { FOLK_POSES, GESTURES, RECLAMO, TRAPAZO } from './gestures'
import type { FolkName } from './clips'
import { SOCIAL_POSES, STREET_POSES } from './streetPoses'
import { NOVIA, SUITED } from './wardrobe'
import { fitClip, measureGait } from './motion'
import { CH, PoseRig, writePose } from './pose'
import { Rig, detach } from './rig'
import { hairMask } from './tinte'

// The crowd does not animate skeletons: each character bakes its cycles into a texture (3 texels per bone, one frame per row)
// and the GPU blends. 45 people cost the same as one.

export type SocialClip = keyof typeof SOCIAL_POSES
export type FolkClip = 'camina' | 'canchero' | 'corre' | 'quieto' | 'celular' | 'celularCamina' | TalkClip | 'escucha' | 'perro' | 'trabaja' | 'golpe' | 'festeja' | 'guardia' | 'cubre' | 'trapazo' | 'cae' | 'dobla' | NoviaClip | keyof typeof STREET_POSES
export type TalkClip = 'habla' | 'explica' | 'discute' | 'duda' | 'firme'
export type NoviaClip = 'jarra' | 'reclama' | 'senala' | 'brazos' | 'dolida' | 'pide' | 'cielo' | 'huele' | 'abraza'
const TALKS = ['habla', 'explica', 'discute', 'duda', 'firme']
const HATTED = ['quieto', ...TALKS, 'escucha', 'aplaude']
const EXPRESSION: Partial<Record<FolkClip, number>> = {
  saludoMano: 1, apreton: 0.7, chocaCinco: 1, festeja: 1, aplaude: 0.85, burla: 1, hincha: 1, tango: 0.6, zamba: 0.7, guitarra: 0.4, bombo: 0.6,
  habla: 0.35, explica: 0.25, discute: -0.9, duda: -0.3, firme: -0.35, escucha: 0.2, canchero: 0.4, huele: 1, abraza: 1, foto: 1,
  jarra: -0.8, reclama: -1, senala: -1, brazos: -0.8, dolida: -1, pide: -0.65, cielo: -0.8,
  golpe: -1, cae: -1, guardia: -0.75, cubre: -0.75, trapazo: -1, apurado: -0.35,
}
export interface Track { expression?: number; speaking?: boolean; row: number; frames: number; seconds: number; stride: number; once: boolean; hands: THREE.Matrix4[]; chest?: THREE.Matrix4[]; head?: THREE.Matrix4[] }
export interface Baked { texture: THREE.DataTexture; tracks: Map<string, Track>; near: THREE.BufferGeometry; far: THREE.BufferGeometry; source: THREE.MeshStandardMaterial; hair?: THREE.DataTexture }

const POSES = { ...FOLK_POSES, ...STREET_POSES }
type PoseName = keyof typeof POSES
interface Recipe { clip: string; frames: number; seconds?: number; pose?: PoseName; still?: boolean; gait?: boolean; once?: boolean; hand?: 'L' | 'R' }
const social = Object.keys(SOCIAL_POSES) as SocialClip[]
const talk = (pose: TalkClip, frames: number, seconds: number): Recipe => ({ clip: 'idle', frames, seconds, pose, still: true, hand: 'R' })
const RECIPES: Record<Exclude<FolkClip, NoviaClip>, Recipe> = {
  ...Object.fromEntries(social.map(pose => {
    const gait = pose === 'correa' || pose === 'bandeja'
    const greeting = pose === 'apreton' ? GESTURES.saludoMano : pose === 'chocaCinco' ? GESTURES.chocaCinco : null
    const frames = greeting || gait || pose === 'tango' || pose === 'fuelle' || pose === 'fuelleSentado' || pose === 'contrabajo' ? 16 : 12
    return [pose, { clip: gait ? 'walk' : 'idle', pose, seconds: greeting?.dur ?? (pose === 'naipes' ? 5 : 2), once: !!greeting, frames, still: !gait, gait, hand: 'R' }]
  })) as Record<SocialClip, Recipe>,
  mayor: { clip: 'walk', frames: 20, pose: 'mayor', gait: true },
  apurado: { clip: 'walk', frames: 20, pose: 'apurado', gait: true },
  camina: { clip: 'walk', frames: 24, gait: true, hand: 'R' }, canchero: { clip: 'canchero', frames: 24, gait: true }, corre: { clip: 'run', frames: 20, gait: true, hand: 'R' },
  quieto: { clip: 'idle', frames: 56, hand: 'R' }, celular: { clip: 'idle', frames: 44, seconds: 5.5, pose: 'celular', still: true, hand: 'R' },
  celularCamina: { clip: 'walk', frames: 24, pose: 'celular', gait: true, hand: 'R' }, habla: talk('habla', 32, 4.2), explica: talk('explica', 20, 3.8), discute: talk('discute', 20, 1.7), duda: talk('duda', 20, 3.4), firme: talk('firme', 20, 3), escucha: { clip: 'idle', frames: 28, seconds: 5, pose: 'escucha', still: true },
  perro: { clip: 'walk', frames: 24, pose: 'perro', gait: true, hand: 'L' }, trabaja: { clip: 'idle', frames: 32, seconds: 2.6, pose: 'trabaja', still: true }, golpe: { clip: 'idle', frames: 36, seconds: 1.7, pose: 'golpe', still: true, once: true, hand: 'R' },
  festeja: { clip: 'festejo', frames: 72, hand: 'R' },
  guardia: { clip: 'idle', frames: 24, seconds: 1.1, pose: 'guardia', still: true, hand: 'R' }, trapazo: { clip: 'idle', frames: 48, seconds: TRAPAZO, pose: 'trapazo', still: true, once: true, hand: 'R' },
  cubre: { clip: 'idle', frames: 12, seconds: 0.9, pose: 'cubre', still: true, hand: 'R' },
  dobla: { clip: 'idle', frames: 32, seconds: 1.2, pose: 'dobla', still: true, once: true, hand: 'R' },
  aplaude: { clip: 'idle', frames: 16, seconds: 0.73, pose: 'aplaude', still: true, hand: 'R' },
  filma: { clip: 'idle', frames: 12, seconds: 2, pose: 'filma', still: true, hand: 'R' },
  carga: { clip: 'walk', frames: 20, pose: 'carga', gait: true, hand: 'R' },
  empuja: { clip: 'walk', frames: 20, pose: 'empuja', gait: true, hand: 'R' },
  toma: { clip: 'idle', frames: 24, seconds: 4.5, pose: 'toma', still: true, hand: 'R' },
  fuma: { clip: 'idle', frames: 24, seconds: 5, pose: 'fuma', still: true, hand: 'R' },
  burla: { clip: 'idle', frames: 20, seconds: 1.8, pose: 'burla', still: true, hand: 'R' },
  cae: { clip: 'idle', frames: 28, seconds: 0.9, pose: 'cae', still: true, once: true, hand: 'R' },
}

const her = (pose: NoviaClip, frames: number, seconds: number): Recipe => ({ clip: 'idle', frames, seconds, pose, still: true, hand: 'R' })
const HERS: Record<NoviaClip, Recipe> = {
  jarra: her('jarra', 40, 2.6), reclama: her('reclama', 40, RECLAMO), senala: her('senala', 40, 2.2), brazos: her('brazos', 48, 4.6), dolida: her('dolida', 40, 3), pide: her('pide', 40, 2.4), cielo: her('cielo', 40, 2.4), huele: her('huele', 40, 3.6), abraza: her('abraza', 30, 3),
}

/** Moves the geometry into the space of the first: each level of detail comes quantized with its own scale. */
function aligned(m: THREE.SkinnedMesh, ref: THREE.SkinnedMesh): THREE.BufferGeometry {
  if (m === ref) return m.geometry
  const d = ref.skeleton.boneInverses[0].clone().invert().multiply(m.skeleton.boneInverses[0])
  const g = m.geometry
  const p = g.attributes.position
  const out = new Float32Array(p.count * 3)
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(d).toArray(out, i * 3)
  g.setAttribute('position', new THREE.BufferAttribute(out, 3))
  return g
}

const ARM = /UpperArm|Forearm|Hand|Finger|Thumb/
const HAND = /Hand|Finger|Thumb/
function* heights(g: THREE.BufferGeometry, names: readonly string[], sheet: Sheet, row: number) {
  const { position: p, skinIndex: si, skinWeight: sw } = g.attributes
  const out = new Float32Array(p.count * 4)
  for (let i = 0; i < p.count; i++) {
    if (i && i % 2048 === 0) yield
    let [side, y, top, arm, hand] = [0, 0, 0, false, false]
    for (let k = 0; k < 4; k++) {
      const w = sw.getComponent(i, k)
      const b = si.getComponent(i, k)
      side += w * sheet.place(0, row, b, p.getX(i), p.getY(i), p.getZ(i))
      y += w * sheet.place(1, row, b, p.getX(i), p.getY(i), p.getZ(i))
      if (w > top) { top = w; arm = ARM.test(names[b]); hand = HAND.test(names[b]) }
    }
    if (!arm) out.set([y, side], i * 4)
    else if (hand) out[i * 4] = -1
    if (y < 1.4) continue
    const u = Math.abs(g.attributes.uv.getX(i) * 512 - 384), v = g.attributes.uv.getY(i) * 512
    const lid = Math.hypot((u - 18) / 10, (v - 71) / 5)
    const lip = Math.hypot(u / 15, (v - 106) / 7)
    out[i * 4 + 2] = Math.max(0, 1 - lid) * -0.01
    out[i * 4 + 3] = Math.max(0, 1 - lip) * -0.006
  }
  g.setAttribute('aHigh', new THREE.BufferAttribute(out, 4))
}

class Sheet {
  readonly texture: THREE.DataTexture
  private data: Float32Array
  private width: number
  private m = new THREE.Matrix4()
  constructor(private skeleton: THREE.Skeleton, rows: number) {
    this.width = skeleton.bones.length * 3
    this.data = new Float32Array(this.width * rows * 4)
    this.texture = new THREE.DataTexture(this.data, this.width, rows, THREE.RGBAFormat, THREE.FloatType)
  }
  place(axis: 0 | 1, row: number, bone: number, x: number, y: number, z: number) {
    const o = (row * this.width + bone * 3 + axis) * 4
    return this.data[o] * x + this.data[o + 1] * y + this.data[o + 2] * z + this.data[o + 3]
  }
  write(row: number) {
    this.skeleton.bones.forEach((b, i) => {
      const e = this.m.multiplyMatrices(b.matrixWorld, this.skeleton.boneInverses[i]).elements
      const o = (row * this.width + i * 3) * 4
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) this.data[o + r * 4 + c] = e[c * 4 + r]
    })
  }
}

const WINDUP: Partial<Record<FolkName, number>> = { m01: 1, m08: 0.7, m14: 1.25, m16: 0.5, m18: 0.85 }

export function* bakePerson(scene: THREE.Group, clips: ReadonlyMap<string, THREE.AnimationClip>, model: FolkName): Generator<void, Baked> {
  const novia = model === NOVIA
  const windup = WINDUP[model]
  const { meshes, bones } = detach(scene)
  const near = meshes.find((m) => m.name.startsWith('cerca') || m.parent?.name === 'cerca') ?? meshes[0]
  const far = meshes.find((m) => m !== near) ?? near
  const rig = new Rig(bones)
  const poses = new PoseRig(rig)
  const recipes: Record<string, Recipe> = novia ? { ...RECIPES, ...HERS } : RECIPES
  const names = Object.keys(recipes)
  const chest = rig.id('Spine1')
  const head = rig.id('Head')
  const straight = rig.rot[head].clone().invert()
  const upright = rig.rot[chest].clone().invert()
  const sheet = new Sheet(near.skeleton, names.reduce((a, n) => a + recipes[n].frames, 0))
  const tracks = new Map<string, Track>()
  const strides = new Map<string, number>()
  const flat = Math.min(rig.pos[rig.id('L_Foot')].y, rig.pos[rig.id('R_Foot')].y)
  const mixer = new THREE.AnimationMixer(bones)
  const p = new Float32Array(CH.size)
  let row = 0
  for (const name of names) {
    const r = recipes[name]
    const clip = fitClip(rig, clips.get(r.clip)!)
    const warp = name === 'mayor' ? 0.76 : 1
    if (r.gait && !strides.has(r.clip)) strides.set(r.clip, measureGait(rig, clip).stride)
    const stride = r.gait ? strides.get(r.clip)! * warp : 0
    yield
    rig.reset()
    const action = mixer.clipAction(clip).reset().play()
    const track: Track = {
      expression: EXPRESSION[name as FolkClip], speaking: TALKS.includes(name) || name === 'reclama' || name === 'microfono',
      row, frames: r.frames, seconds: r.seconds ?? clip.duration, stride, once: !!r.once, hands: [],
      chest: novia || model === 'policia' || model === 'f01' || SUITED.includes(model) ? [] : undefined,
      head: novia || model === 'rival' || name in SOCIAL_POSES || HATTED.includes(name) ? [] : undefined,
    }
    let sink: number | null = null
    rig.save()
    for (let i = 0; i < r.frames; i++, row++) {
      const k = i / (r.once ? r.frames - 1 : r.frames)
      rig.restore()
      action.time = r.still ? 0 : k * clip.duration
      mixer.update(0)
      rig.save()
      rig.fk()
      sink ??= r.gait || r.clip === 'festejo' ? lowestFoot(rig, mixer, action, clip, flat) : flat - Math.min(rig.pos[rig.id('L_Foot')].y, rig.pos[rig.id('R_Foot')].y)
      writePose(r.pose ? POSES[r.pose](k, windup) : {}, p)
      if (r.gait) p.fill(0, CH.hip, CH.L)
      p[CH.hip + 1] += sink
      poses.captureFeet()
      poses.body(p)
      poses.legs(p, { L: sink, R: sink }, warp)
      poses.arms(p)
      bones.updateMatrixWorld(true)
      sheet.write(row)
      if (r.hand) track.hands.push(handMatrix(rig, r.hand))
      track.head?.push(new THREE.Matrix4().compose(rig.pos[head], rig.rot[head].clone().multiply(straight), ONE))
      track.chest?.push(new THREE.Matrix4().compose(rig.pos[chest], rig.rot[chest].clone().multiply(upright), ONE))
      if (i % 3 === 2) yield
    }
    action.stop()
    tracks.set(name, track)
  }
  sheet.texture.needsUpdate = true
  const low = aligned(far, near)
  const bonesOf = near.skeleton.bones.map((b) => b.name)
  for (const g of new Set([near.geometry, low])) { yield* heights(g, bonesOf, sheet, tracks.get('quieto')!.row); yield }
  const source = near.material as THREE.MeshStandardMaterial
  const hair = yield* dyeMask(source, model)
  return { texture: sheet.texture, tracks, near: near.geometry, far: low, source, hair }
}

const MASK = 512
function* dyeMask({ map, emissiveMap }: THREE.MeshStandardMaterial, model: FolkName): Generator<void, THREE.DataTexture | undefined> {
  if (!map || !emissiveMap) return undefined
  const size = Math.min(MASK, (map.image as ImageBitmap).width)
  const read = (t: THREE.Texture) => {
    const c = document.createElement('canvas')
    c.width = c.height = size
    const g = c.getContext('2d', { willReadFrequently: true })!
    g.drawImage(t.image as CanvasImageSource, 0, 0, size, size)
    return g.getImageData(0, 0, size, size).data
  }
  const color = read(map)
  yield
  const clothes = read(emissiveMap)
  yield
  const out = new THREE.DataTexture(yield* hairMask(model, color, clothes, size), size, size)
  out.magFilter = THREE.LinearFilter
  out.minFilter = THREE.LinearMipmapLinearFilter
  out.generateMipmaps = out.needsUpdate = true
  return out
}

function lowestFoot(rig: Rig, mixer: THREE.AnimationMixer, action: THREE.AnimationAction, clip: THREE.AnimationClip, flat: number): number {
  let low = Infinity
  for (let i = 0; i < 16; i++) {
    action.time = (i / 16) * clip.duration
    mixer.update(0)
    rig.fk()
    low = Math.min(low, rig.pos[rig.id('L_Foot')].y, rig.pos[rig.id('R_Foot')].y)
  }
  action.time = 0
  mixer.update(0)
  rig.save()
  rig.fk()
  return flat - low
}

const ONE = new THREE.Vector3(1, 1, 1)
function handMatrix(rig: Rig, s: 'L' | 'R') {
  const at = new THREE.Vector3()
  const down = new THREE.Vector3()
  rig.gripPoint(s, at, down)
  const palm = rig.palmOf(s)
  const across = new THREE.Vector3().crossVectors(palm, down).normalize()
  return new THREE.Matrix4().makeBasis(down, across, palm).setPosition(at)
}

const LEGS = [['L_Thigh', 0], ['R_Thigh', 0.5], ['L_UpperArm', 0.25], ['R_UpperArm', 0.75]] as const
const Z = new THREE.Vector3(0, 0, 1)
const Y = new THREE.Vector3(0, 1, 0)
const DOG = { trota: { frames: 20, seconds: 0.62, stride: 0.62 }, quieto: { frames: 16, seconds: 1.1, stride: 0 } }

export function bakeDog(scene: THREE.Group): Baked {
  const { meshes, bones } = detach(scene)
  const mesh = meshes[0]
  const get = (n: string) => bones.getObjectByName(`beagle_${n}`)!
  const joints = [...LEGS.map(([n, at]) => ({ o: get(n), at, k: 0.42, lag: 0 })), ...([['L_Calf', 0], ['R_Calf', 0.5], ['L_Forearm', 0.25], ['R_Forearm', 0.75]] as const).map(([n, at]) => ({ o: get(n), at, k: 0.3, lag: 0.22 }))].map((j) => ({ ...j, rest: j.o.quaternion.clone() }))
  const tail = get('Tail')
  const tailRest = tail.quaternion.clone()
  const head = get('Neck')
  const headRest = head.quaternion.clone()
  const q = new THREE.Quaternion()
  const sheet = new Sheet(mesh.skeleton, DOG.trota.frames + DOG.quieto.frames)
  const tracks = new Map<string, Track>()
  let row = 0
  for (const [name, d] of Object.entries(DOG)) {
    tracks.set(name, { row, frames: d.frames, seconds: d.seconds, stride: d.stride, once: false, hands: [] })
    for (let i = 0; i < d.frames; i++, row++) {
      const w = (i / d.frames) * Math.PI * 2
      const go = d.stride ? 1 : 0
      for (const j of joints) j.o.quaternion.copy(j.rest).multiply(q.setFromAxisAngle(Z, Math.sin(w + (j.at + j.lag) * Math.PI * 2) * j.k * go))
      tail.quaternion.copy(tailRest).multiply(q.setFromAxisAngle(Y, Math.sin(w * 2) * 0.5))
      head.quaternion.copy(headRest).multiply(q.setFromAxisAngle(Z, Math.sin(w * (go ? 2 : 1)) * 0.06))
      bones.position.y = go * Math.abs(Math.sin(w)) * 0.012
      bones.updateMatrixWorld(true)
      sheet.write(row)
    }
  }
  sheet.texture.needsUpdate = true
  return { texture: sheet.texture, tracks, near: mesh.geometry, far: mesh.geometry, source: mesh.material as THREE.MeshStandardMaterial }
}
