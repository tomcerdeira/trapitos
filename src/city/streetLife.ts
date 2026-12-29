import * as THREE from 'three'
import type { Frame } from '../core/types'
import { shareUniforms, U } from '../core/uniforms'
import type { Box } from '../cars/types'
import { temporary } from '../people/solid'
import { Batch, NO_DYE, type Dress } from '../people/batch'
import { outfit } from '../people/wardrobe'
import { seeded } from '../rules'
import type { Baked, Track } from '../people/bake'
import type { World } from '../play/world'
import type { Buildings } from './buildings'
import { hours } from './buildings/material'
import { ROLL_HOURS } from './buildings/styles'
import type { Streets } from './streets'
import { catShape, dogShape, EAR, leafShape, MARKING, pigeonShape, PROP, propShape, scaffoldShape, SOLE, streetMaterial, WING } from './streetShapes'
import { footstep, walkerStep } from './streets/groundShader'
import { hash, sampleNoise } from './streets/noise'
import { barrioAt, nights } from './streets/zone'
import { mainAxis, outlineOf, type Side } from './streets/outline'

const { cos, sin, PI, hypot, atan2, abs } = Math
const work: Dress = { shirt: [1, .21, .02, 1], pants: [.03, .06, .1, 1], hair: NO_DYE }
const trash: Dress = { ...work, shirt: [.57, .92, .03, 1] }

type Quad = readonly [number, number, number, number]
interface Coat { tint: number; mark: Quad }
const coat = (tint: number, other: number, style: number): Coat => {
  const { r, g, b } = new THREE.Color(other)
  return { tint, mark: [r, g, b, style] }
}
const DOGS = [
  coat(0x322b27, 0x8f6540, MARKING.under), coat(0x855a39, 0xcfc0a4, MARKING.under),
  coat(0x966a45, 0xd6cab2, MARKING.under), coat(0xc9b99c, 0x5b4231, MARKING.patches),
  coat(0xa08059, 0x2b2623, MARKING.saddle), coat(0x292725, 0x8c6844, MARKING.under),
]
const CATS = [coat(0x7f7466, 0x2f2a25, MARKING.tabby), coat(0xb07a45, 0x7d4620, MARKING.tabby), coat(0xd3cbbd, 0x2b2828, MARKING.patches), coat(0x242223, 0xd9d4ca, MARKING.under)]
const STRAY = 0.1
const LEAVES = [0x8d6130, 0xa88a4c, 0x74502d, 0x9a7437]
const HAT_FIT = new THREE.Matrix4().makeRotationX(-.06).setPosition(0, -.085, .012)
const PLUMAGE = [0xffffff, 0xd2d6dc, 0xb9b4b4, 0xe9e6e2]
const HATS = [0xd9a520, 0xd8d6cc]
const PLAIN: Quad = [1, 1, 1, 0]
const STILL: Quad = [0, 0, 0, 0]
const WHOLE: Quad = [1, 0, 0, 0]
const FIELDS = ['iPose', 'iShape', 'iMark'] as const
const tumble = (a: number) => (Math.floor(a / PI / 2) + Math.min(1, (a / PI / 2 - Math.floor(a / PI / 2)) * 2)) * PI

/** Follows the head and the fists of a baked person: `trabaja` crouches and its track keeps neither. */
function limbs({ texture, tracks, far }: Baked) {
  const data = texture.image.data as Float32Array, width = texture.image.width
  const { position: p, skinIndex: bones, skinWeight: weights } = far.attributes
  const bone = (row: number, b: number, out: THREE.Matrix4) => {
    const o = (row * width + b * 3) * 4
    return out.set(data[o], data[o + 1], data[o + 2], data[o + 3], data[o + 4], data[o + 5], data[o + 6], data[o + 7], data[o + 8], data[o + 9], data[o + 10], data[o + 11], 0, 0, 0, 1)
  }
  const m = new THREE.Matrix4(), v = new THREE.Vector3()
  const vertex = (row: number, i: number, out: THREE.Vector3) => {
    out.set(0, 0, 0)
    for (let k = 0; k < 4; k++) if (weights.getComponent(i, k)) out.addScaledVector(v.fromBufferAttribute(p, i).applyMatrix4(bone(row, bones.getComponent(i, k), m)), weights.getComponent(i, k))
    return out
  }
  const standing = tracks.get('quieto')!.row, reaching = tracks.get('trabaja')!.row
  const q = new THREE.Vector3(), top = new THREE.Vector3(), fist = new THREE.Vector3()
  let skull = 0, finger = 0
  for (let i = 0; i < p.count; i++) {
    if (vertex(standing, i, q).y > top.y) { top.copy(q); skull = i }
    if (vertex(reaching, i, q).z > fist.z) { fist.copy(q); finger = i }
  }
  const head = bones.getComponent(skull, [0, 1, 2, 3].reduce((a, b) => weights.getComponent(skull, b) > weights.getComponent(skull, a) ? b : a))
  const crown = new THREE.Box3()
  for (let i = 0; i < p.count; i++) if (vertex(standing, i, q).y > top.y - .09) crown.expandByPoint(q)
  const rest = bone(standing, head, new THREE.Matrix4()).invert().multiply(new THREE.Matrix4().makeTranslation((crown.min.x + crown.max.x) / 2, top.y, (crown.min.z + crown.max.z) / 2))
  const next = new THREE.Matrix4(), ahead = new THREE.Vector3()
  const frame = (track: Track, t: number) => {
    const at = ((t / track.seconds) % 1 + 1) % 1 * track.frames, i = Math.floor(at)
    return { row: track.row + i, after: track.row + (i + 1) % track.frames, k: at - i }
  }
  return {
    head(track: Track, t: number, out: THREE.Matrix4) {
      const { row, after, k } = frame(track, t), b = bone(after, head, next).elements
      bone(row, head, out).elements.forEach((e, i, a) => { a[i] = e + (b[i] - e) * k })
      return out.multiply(rest)
    },
    fist(track: Track, t: number, out: THREE.Vector3) {
      const { row, after, k } = frame(track, t)
      return vertex(row, finger, out).lerp(vertex(after, finger, ahead), k)
    },
  }
}

interface Spot { x: number; z: number; turn: number; seed: number; width: number; built: boolean; flight: number; side: Side; u: number; offset: number; heading: number; speaks?: number }

export function createStreetLife(world: World, buildings: Buildings, streets: Streets) {
  const { city, crowd, player, look, traffic, sound } = world
  const root = new THREE.Group()
  const matte = new THREE.MeshStandardMaterial({ roughness: .83 })
  const batch = (geometry: THREE.BufferGeometry, max: number, material: THREE.Material = matte) => {
    const mesh = new THREE.InstancedMesh(geometry, material, max)
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.receiveShadow = true
    mesh.count = 0
    root.add(mesh)
    return mesh
  }
  const boxes = batch(new THREE.BoxGeometry(), 256)
  const drops = batch(new THREE.SphereGeometry(.5, 10, 8), 28)
  const skin = streetMaterial()
  const shaped = (geometry: THREE.BufferGeometry, max: number) => {
    for (const name of FIELDS) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage))
    return batch(geometry, max, skin)
  }
  const dogs = shaped(dogShape(), 1), cats = shaped(catShape(), 5), pigeons = shaped(pigeonShape(), 12)
  const frames = shaped(scaffoldShape(), 1), leaves = shaped(leafShape(), 176), props = shaped(propShape(), 32)
  const vapor = batch(new THREE.PlaneGeometry(), 24, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: .13 }))
  vapor.material.onBeforeCompile = (shader) => {
    shareUniforms(shader)
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a*=1.-smoothstep(.04,.5,length(vUv-.5));')
  }
  vapor.material.defines = { USE_UV: '' }
  const meshes = [boxes, drops, vapor, dogs, cats, pigeons, frames, leaves, props]
  const anchor = new THREE.Matrix4(), piece = new THREE.Object3D(), color = new THREE.Color()
  const place = (x: number, y: number, z: number, turn: number) => anchor.makeRotationY(turn).setPosition(x - root.position.x, y, z - root.position.z)
  function add(mesh: THREE.InstancedMesh, tint: number, m: THREE.Matrix4) {
    const i = mesh.count
    if (i >= mesh.instanceMatrix.count) return -1
    mesh.setMatrixAt(i, m)
    mesh.setColorAt(i, color.setHex(tint))
    return mesh.count++
  }
  function part(mesh: THREE.InstancedMesh, tint: number, x: number, y: number, z: number, w: number, h: number, d: number, pitch = 0, yaw = 0) {
    piece.position.set(x, y, z)
    piece.scale.set(w, h, d)
    piece.rotation.set(pitch, yaw, 0, 'YXZ')
    piece.updateMatrix()
    return add(mesh, tint, piece.matrix.premultiply(anchor))
  }
  function dress(mesh: THREE.InstancedMesh, i: number, pose: Quad = STILL, shape: Quad = WHOLE, mark: Quad = PLAIN) {
    if (i < 0) return
    for (const [name, value] of [['iPose', pose], ['iShape', shape], ['iMark', mark]] as const) (mesh.geometry.attributes[name] as THREE.InstancedBufferAttribute).setXYZW(i, ...value)
  }
  const prop = (kind: number, tint: number, pose = STILL) => dress(props, add(props, tint, anchor), pose, [1, 0, kind, 0], [1, 1, 1, kind])

  let people: Batch | undefined, body: ReturnType<typeof limbs> | undefined
  const held = new THREE.Matrix4(), grip = new THREE.Vector3()
  const known = new Map<number, Dress>()
  function neighbour(x: number, z: number): Dress {
    const key = Math.floor(x * 31 + z * 57)
    let dress = known.get(key)
    if (!dress) known.set(key, dress = outfit('m01', seeded(key), barrioAt(x, z)))
    return dress
  }
  function person(clip: 'trabaja' | 'habla' | 'explica' | 'escucha', dress: Dress, t: number, fade = 1) {
    if (!people) {
      const model = crowd.baked('m01')
      if (!model) return
      people = new Batch(model, 16)
      root.add(people.far.mesh)
    }
    const track = people.baked.tracks.get(clip)!
    body ??= limbs(people.baked)
    people.far.add(anchor, { track, at: t / track.seconds, prev: null, prevAt: 0, mix: 0 }, dress, fade)
  }

  let spots: Spot[] = [], lastX = Infinity, lastZ = Infinity
  function scan(x: number, z: number) {
    const next: Spot[] = []
    for (const b of city.blocksNear(x, z, 48)) for (const s of outlineOf(city, b).sides) {
      if (!s.edge || s.walk < 1.55 || s.len < 15) continue
      const ax = b.cx + s.ax, az = b.cz + s.az
      const along = (x - ax) * s.dx + (z - az) * s.dz
      for (let u = Math.max(0, Math.ceil((along - 56) / 14)) * 14 + 7; u < Math.min(s.len - 6, along + 49); u += 14) {
        const px = ax + s.dx * u + s.nx * s.walk * .5, pz = az + s.dz * u + s.nz * s.walk * .5
        if (hypot(px - x, pz - z) > 47) continue
        const seed = hash(px * 3 + pz) * 1000
        next.push(spots.find((p) => p.side === s && p.u === u) ?? { side: s, u, offset: 0, heading: atan2(s.dx, s.dz), x: px, z: pz, turn: atan2(s.nx, s.nz), seed, width: s.walk, built: b.kind === 0, flight: -100 })
      }
    }
    spots = next.sort((a, b) => hypot(a.x - x, a.z - z) - hypot(b.x - x, b.z - z)).slice(0, 24)
    lastX = x
    lastZ = z
  }

  const pets: Spot[] = [], flocks: Spot[] = []
  const dog = (p: Spot) => Math.floor(p.seed) % 12 >= 7
  /** One stray at most, and not on all days. */
  const comes = (p: Spot) => !dog(p) || (!pets.some(dog) && hash(p.seed + world.save.day * 7.3) < STRAY)
  function pet(p: Spot, f: Frame) {
    const t = f.t, cat = !dog(p)
    const k = p.seed % 1, scale = cat ? .64 : .76 + k * .56
    const kind = Math.floor(k * 3), { tint, mark } = cat ? CATS[Math.floor(k * 4)] : DOGS[Math.floor(k * 6)]
    const { dx, dz, nx, nz, len } = p.side
    let target = 2.3 * sin(t * (cat ? .44 : .62) + p.seed), speed = cat ? 1 : 1.5
    let alert = false
    if (!cat) {
      const x = player.pos.x - p.x, z = player.pos.z - p.z
      const along = x * dx + z * dz
      if (player.mode !== 'manejar' && abs(x * nx + z * nz) < p.width / 2 + 1 && abs(along - p.offset) < 9) {
        target = along - Math.sign(along - p.offset) * Math.min(1.6, abs(along - p.offset))
        speed = 3.3
        alert = true
      }
      let nearest = 17
      for (const q of flocks) {
        const distance = abs(q.u - p.u - p.offset)
        if (q.side !== p.side || t - q.flight < 9.2 || distance >= nearest) continue
        nearest = distance
        target = q.u - p.u
        speed = 4.8
        alert = true
      }
      for (const q of pets) {
        if (q === p || !dog(q) || q.side !== p.side) continue
        const gap = q.u + q.offset - p.u - p.offset
        if (abs(gap) > 15 || (alert && abs(gap) > 2)) continue
        if (abs(gap) < 1.4 || sin(t * .45 + p.seed + q.seed) > 0) {
          target = p.offset + gap - Math.sign(gap) * 1.45
          speed = 2.4
          alert = true
        }
      }
    }
    voice(p, t, cat ? 'maullido' : 'ladrido', cat || alert, cat ? 16 : 11)
    const delta = THREE.MathUtils.clamp(target, 1 - p.u, len - 1 - p.u) - p.offset
    const step = THREE.MathUtils.clamp(delta, -speed * f.dt, speed * f.dt)
    p.offset += step
    if (abs(delta) > .02) {
      const turn = atan2(dx * delta, dz * delta) - p.heading
      p.heading += atan2(sin(turn), cos(turn)) * Math.min(1, f.dt * 10)
    }
    const gait = Math.min(1, abs(step) / Math.max(.001, f.dt)), size = cat ? .94 + k * .16 : scale
    const wag = sin((alert ? 14 : 5) * t), look = alert ? -.1 : .12 + .14 * sin(t * .53 + p.seed)
    place(p.x + dx * p.offset, .15, p.z + dz * p.offset, p.heading)
    anchor.scale(piece.scale.setScalar(size))
    const pose: Quad = [10 * p.offset / scale, gait * .32, look, (alert ? .6 : .3) * wag]
    const pattern: Quad = [mark[0], mark[1], mark[2], mark[3] + k * .98]
    if (cat) return dress(cats, add(cats, tint, anchor), pose, [1, 0, 0, .75 + .2 * sin(t * .31 + p.seed)], pattern)
    dress(dogs, add(dogs, tint, anchor), pose, [kind ? 1 : .62, kind ? 0 : .35, kind === 2 ? EAR.pointed : EAR.floppy, (kind === 2 ? .8 : .35) + (alert ? .25 : 0)], pattern)
  }

  function voice(p: Spot, t: number, name: 'maullido' | 'ladrido' | 'martillo', wants: boolean, every: number) {
    if (!wants || t < (p.speaks ??= t + every * (p.seed % 1)) || hypot(player.pos.x - p.x, player.pos.z - p.z) > 22) return
    p.speaks = t + every * (.7 + .6 * Math.random())
    sound.play(name, { x: p.x + p.side.dx * p.offset, z: p.z + p.side.dz * p.offset })
  }
  function flock(p: Spot, t: number) {
    if (t - p.flight > 9 && (hypot(player.pos.x - p.x, player.pos.z - p.z) < 3.6 ||
      pets.some((q) => dog(q) && q.side === p.side && abs(q.u + q.offset - p.u) < 2.5))) { p.flight = t; sound.play('paloma', p) }
    for (let i = 0; i < 4; i++) {
      const age = Math.max(0, t - p.flight - i * .046)
      if (age > 2 && age < 8) continue
      const flight = Math.max(0, Math.min(age, 9 - age))
      const angle = p.turn + (i - 1.5) * .58
      const whim = hash(p.seed + i * 7.3), size = 1.04 + whim * .16
      place(p.x + (i - 1.5) * .47 * cos(p.turn) + sin(angle) * flight * 4, .15 - SOLE * size + flight * (2.4 + i * .3), p.z - (i - 1.5) * .47 * sin(p.turn) + cos(angle) * flight * 4, angle + (age > 8 && age < 9 ? PI : 0))
      const beat = age * 32
      const peck = flight ? 0 : THREE.MathUtils.smoothstep(sin(t * .9 + i * 2.3 + p.seed), .5, .8) * (.95 + .25 * sin(t * 13))
      anchor.multiply(piece.matrix.makeRotationX(flight ? -.3 : peck * .2)).scale(piece.scale.setScalar(size))
      dress(pigeons, add(pigeons, PLUMAGE[Math.floor(whim * PLUMAGE.length)], anchor),
        flight ? [0, -.55 * cos(beat), 0, sin(beat) * 1.05] : [.01 * sin(t * 6 + i) * (1 - peck), 0, peck, 0],
        [1, 0, flight ? WING.open : WING.folded, 0], [1, 1, 1, flight ? WING.open : WING.folded])
    }
  }

  const standing: Box[] = []
  /** Something on the ground that stops a walker. */
  const stop = (x: number, z: number, half: number) => { const b: Box = { x, z, heading: 0, halfLen: half, halfWidth: half }; standing.push(b); temporary.add(b) }
  function scaffold(p: Spot, t: number) {
    const offset = .68 - p.width / 2
    const x = p.x + sin(p.turn) * offset, z = p.z + cos(p.turn) * offset
    place(x, .15, z, p.turn)
    dress(frames, add(frames, 0xffffff, anchor))
    for (const u of [-2, 2]) for (const v of [-.51, .51]) stop(x + u * cos(p.turn) + v * sin(p.turn), z - u * sin(p.turn) + v * cos(p.turn), .05)
    if (hours.value < 7 || hours.value >= 19) return
    voice(p, t, 'martillo', true, 6)
    for (const side of [-1, 1]) {
      place(x + side * cos(p.turn), 3.005, z - side * sin(p.turn), p.turn + PI)
      const clip = side > 0 ? 'trabaja' : 'habla'
      person(clip, work, t + side + 1)
      if (!people || !body) continue
      anchor.multiply(body.head(people.baked.tracks.get(clip)!, t + side + 1, held)).multiply(HAT_FIT)
      prop(PROP.hat, HATS[side > 0 ? 0 : 1])
    }
  }

  function litter(p: Spot, t: number) {
    const wind = U.uWind.value
    const drift = wind.x * cos(p.turn) - wind.y * sin(p.turn)
    const phase = t * .86 + p.seed
    place(p.x, .153, p.z, p.turn)
    for (let i = 0; i < 6; i++) {
      const a = phase + i * 7.14, whim = hash(p.seed + i * 3.7), size = .75 + whim * .45
      const gust = Math.max(0, sin(a))
      const leaf = part(leaves, LEAVES[Math.floor(whim * LEAVES.length)], i - 2.5 + drift * gust, .004 + gust * gust * .13, cos(a) * .39, size, size, size, tumble(a), whim * 40)
      dress(leaves, leaf, STILL, WHOLE, [1, 1, 1, whim])
    }
    if (p.seed % 4 < 1) {
      const lift = Math.max(0, sin(phase)) ** 3, slide = drift * sin(phase * .5)
      place(p.x + cos(p.turn) * slide, .156 + lift * .24, p.z - sin(p.turn) * slide, p.turn + p.seed + lift)
      anchor.multiply(piece.matrix.makeRotationX(lift))
      prop(PROP.paper, 0xffffff, [t * 4, .003 + lift * .02, 0, 0])
    } else if (p.seed % 4 < 2) {
      const lift = Math.max(0, sin(phase)) ** 2, roll = tumble(phase)
      place(p.x + cos(p.turn) * drift * 2 * sin(phase * .5), .19 + lift * .64, p.z - sin(p.turn) * drift * 2 * sin(phase * .5), p.seed + roll * .7)
      anchor.multiply(piece.matrix.makeRotationX(roll))
      prop(PROP.bag, 0xffffff, [t * 9, .002 + lift * .01, 0, 0])
    }
  }

  function steam(p: Spot, f: Frame) {
    const x = p.x + p.width * .31 * sin(p.turn), z = p.z + p.width * .31 * cos(p.turn)
    place(x, .16, z, p.turn)
    for (let i = -3; i <= 3; i++) part(boxes, 0x393b38, i * .082, 0, 0, .026, .018, .37)
    for (const side of [-1, 1]) {
      part(boxes, 0x4a4c49, side * .305, 0, 0, .036, .022, .43)
      part(boxes, 0x4a4c49, 0, 0, side * .2, .61, .022, .032)
    }
    part(boxes, 0x0c0d0d, 0, -.005, 0, .6, .01, .4)
    if (hypot(player.pos.x - x, player.pos.z - z) < 1.8) return
    for (let i = 0; i < 10; i++) {
      const age = (f.t * .56 + i / 10) % 1, size = .3 + age * .72
      place(x + U.uWind.value.x * age * age * .5 + sin(i + f.t) * .06, .24 + age * 1.4, z + U.uWind.value.y * age * age * .5, atan2(f.camera.position.x - x, f.camera.position.z - z))
      part(vapor, 0xe7e5df, 0, 0, 0, size * (1 - age ** 5), size, 1)
    }
  }

  const locals = new WeakMap<object, Dress[]>()
  let watch = 0, shutter = 0
  function fronts(f: Frame, fighting: boolean, police: boolean) {
    const { x, z } = player.pos
    watch = THREE.MathUtils.clamp(watch + f.dt * (fighting ? 1.7 : -.48), 0, 1)
    shutter = THREE.MathUtils.clamp(shutter + f.dt * (police ? 1.9 : -1), 0, 1)
    let keepers = 0, chatting = false
    for (const shop of buildings.shops) {
      const { nx, nz, open, close } = shop
      const px = shop.x - nx * .95, pz = shop.z - nz * .95
      if (hypot(px - x, pz - z) > 26 || (x - px) * nx + (z - pz) * nz < -.65) continue
      const margin = Math.min(hours.value - open, close - hours.value)
      const turn = atan2(nx, nz)
      if (margin > -.06 && margin < ROLL_HOURS + .06 && keepers < 3) {
        place(px, .15, pz, turn + PI)
        person('trabaja', neighbour(px, pz), f.t + open, THREE.MathUtils.smoothstep(Math.min(margin, ROLL_HOURS - margin), -.06, 0))
        keepers++
      } else if (!chatting && hours.value >= 19 && margin > .25 && look.env.weather !== 'lluvia') {
        const zone = barrioAt(px, pz)
        if (!zone || hours.value >= nights[zone].until) continue
        let pair = locals.get(shop)
        if (!pair) {
          const rng = seeded(Math.floor(px * 31 + pz))
          pair = [outfit('m01', rng, zone), outfit('m01', rng, zone)]
          locals.set(shop, pair)
        }
        for (const side of [-1, 1]) {
          place(px + side * nz * .65, .15, pz - side * nx * .65, turn - side * PI / 2)
          person(side > 0 ? 'explica' : 'escucha', pair[side > 0 ? 0 : 1], f.t + side)
          stop(px + side * nz * .65, pz - side * nx * .65, .16)
        }
        chatting = true
      }
    }
    let vendors = 0
    for (const k of streets.kiosks) {
      if (k.level !== 0 || hypot(k.x - x, k.z - z) > 32) continue
      if (shutter < 1 && vendors++ < 2) {
        place(k.x - sin(k.turn) * .06, k.y, k.z - cos(k.turn) * .06, k.turn + PI)
        person('escucha', neighbour(k.x, k.z), f.t + k.id, 1 - shutter)
      }
      if (!shutter) continue
      place(k.x, k.y, k.z, k.turn)
      anchor.scale(piece.scale.set(k.sx, k.sy, k.sx))
      part(boxes, 0x537469, 0, 2.28 - .665 * shutter, -.706, 2.56, 1.33 * shutter, .045)
      for (let i = 0; i < shutter * 11; i++) part(boxes, 0x293a34, 0, 2.28 - i * .12, -.735, 2.56, .02, .024)
    }
    for (const type of ['ac', 'card'] as const) {
      if (type === 'card' ? !watch : !U.uPower.value) continue
      const mesh = buildings.detail(type), a = mesh.instanceMatrix.array
      if (!mesh.visible) continue
      let shown = 0
      for (let i = 0; i < Math.min(mesh.count, 160) * 16 && shown < (type === 'ac' ? 12 : 4); i += 16) {
        const px = mesh.position.x + a[i + 12], y = a[i + 13], pz = mesh.position.z + a[i + 14]
        const nx = a[i + 8], nz = a[i + 10]
        if (y > 13 || hypot(px - x, pz - z) > 26) continue
        if (type === 'card') {
          if ((x - px) * nx + (z - pz) * nz <= 0) continue
          place(px + nx * .55, y, pz + nz * .55, atan2(x - px, z - pz))
          person(shown % 2 ? 'habla' : 'escucha', neighbour(px + y, pz), f.t + y, watch)
        } else {
          const age = (f.t + hash(px + pz) * 3) % 1.9
          const h = y - 4.9 * age * age
          if (h < .16) continue
          place(px, h, pz, atan2(nx, nz))
          part(drops, 0xb6e0f6, .33, 0, .34, .03, .06 + age * .083, .03)
        }
        shown++
      }
    }
    if (hours.value >= 20 || hours.value < 5) {
      let n = 0
      for (const b of streets.bins) {
        if (b.level !== 0 || hypot(b.x - x, b.z - z) > 32) continue
        const side = b.id % 2 ? 1 : -1
        place(b.x + side * 1.62 * cos(b.turn), b.y, b.z - side * 1.62 * sin(b.turn), b.turn - side * PI / 2)
        person('trabaja', trash, f.t + n)
        stop(b.x + side * 1.62 * cos(b.turn), b.z - side * 1.62 * sin(b.turn), .16)
        if (people && body) {
          body.fist(people.baked.tracks.get('trabaja')!, f.t + n, grip)
          anchor.multiply(piece.matrix.makeRotationZ(.07 * sin(2.42 * (f.t + n))).setPosition(grip.x, grip.y - .02, grip.z - .02))
          prop(PROP.trash, 0xffffff)
        }
        if (++n === 3) break
      }
    }
  }

  function parkedLeaves(f: Frame) {
    let cars = 0
    for (const car of traffic.cars) {
      if (car.state !== 'estacionado' || hypot(car.x - f.focus.x, car.z - f.focus.z) > 18) continue
      place(car.x, .012, car.z, car.heading)
      for (let i = 0; i < 7; i++) {
        const a = car.id + i * 2.4
        const leaf = part(leaves, LEAVES[i % LEAVES.length], sin(a) * .84, .006 * i, -car.plan.spec.len / 2 + cos(a) * .26, .9, .9, .9, .28 * sin(a + f.t), a)
        dress(leaves, leaf, STILL, WHOLE, [1, 1, 1, i / 7])
      }
      if (++cars === 4) break
    }
  }

  function looseTile(x: number, z: number) {
    if (sampleNoise(x / 8, z / 8, 0) < .52) return false
    const b = city.blocksNear(x, z, 7).find((block) => {
      const d = city.toBlock(block, x, z).dist
      return d >= 0 && d < 6
    })
    if (!b) return false
    const outline = outlineOf(city, b), axis = mainAxis(outline)
    const px = x - b.cx, pz = z - b.cz
    // Match vereda's tile grid, including lots laid across the street axis.
    const random = (i: number, j: number) => sampleNoise((i + .5) / 256, (j + .5) / 256, 3)
    for (const [i, s] of outline.sides.entries()) {
      const along = (px - s.ax) * s.dx + (pz - s.az) * s.dz
      const out = (px - s.ax) * s.nx + (pz - s.az) * s.nz
      if (along < 0 || along > s.len || out < 0 || out > s.walk - .17) continue
      const lot = Math.floor(along / 8.66), seed = Math.floor(hash(b.id * 13 + i) * 64)
      const a = random(lot, seed), type = Math.floor(a * 5)
      if (type === 3) return false
      const size = type === 2 ? .4 : .2
      const u = Math.floor((px * axis.x + pz * axis.z) / size), v = Math.floor((pz * axis.x - px * axis.z) / size)
      const swap = (a * 7.3 + random(seed + 91, lot + 37) * 3.1) % 1 > .5
      return random((swap ? u : v) + 91, (swap ? v : u) + 37) <= .016
    }
    return false
  }

  const previous = new WeakMap<object, number>()
  let stride = 0, splash = -1, ground = 0, sampleAt = 0
  function steps(f: Frame) {
    const { x, z } = player.pos
    if (look.env.wet > .4 && f.t >= sampleAt) {
      sampleAt = f.t + .42
      let nearest = 15
      for (const p of crowd.positions()) {
        const d = hypot(p.x - x, p.z - z)
        if (d > nearest) continue
        const at = p.x + p.z * .71
        if (abs(at - (previous.get(p) ?? at)) > .09) {
          nearest = d
          walkerStep.value.set(p.x, p.z, f.t)
        }
        previous.set(p, at)
      }
    }
    if (player.mode !== 'manejar') stride += player.speed * f.dt
    if (stride >= .78) {
      stride %= .78
      splash = -1
      footstep.value.set(x, z, f.t)
      if (look.env.wet > .4) {
        const noise = sampleNoise(x / 32, z / 32, 1) * .62 + sampleNoise(x / 8, z / 8, 1) * .2
        ground = city.groundAt(x, z)
        const edge = city.edgesNear(x, z, 12).find((e) => abs(city.onEdge(e, x, z).dist - e.road / 2) < .65)
        if (noise + (edge ? .15 : 0) > 1.15 - .68 * look.env.wet || (ground && looseTile(x, z))) splash = f.t
      }
    }
    const age = f.t - splash
    if (age >= 0 && age < .31) {
      place(footstep.value.x, ground, footstep.value.y, player.heading)
      for (let i = 0; i < 9; i++) {
        const r = age * (.76 + i * .1)
        const h = age * (1.52 - 4.9 * age)
        part(drops, 0xaad4e0, r * sin(i * 2.4), h, r * cos(i * 2.4), .027, .045, .027)
      }
    }
  }

  function update(f: Frame, fighting: boolean, police: boolean) {
    hours.value = look.env.hours
    root.visible = f.altitude < 55
    for (const b of standing.splice(0)) temporary.delete(b)
    if (!root.visible) return
    const { x, z } = f.focus
    root.position.set(x, 0, z)
    for (const mesh of meshes) mesh.count = 0
    if (hypot(x - lastX, z - lastZ) > 7) scan(x, z)
    fronts(f, fighting, police)
    steps(f)
    parkedLeaves(f)
    let site = false, vents = 0
    pets.length = flocks.length = 0
    const low = f.quality === 'minima' || f.quality === 'baja'
    for (const p of spots) {
      const d = hypot(x - p.x, z - p.z)
      if (d > (low ? 22 : 37)) continue
      if (d < (low ? 14 : 24)) litter(p, f.t)
      const kind = Math.floor(p.seed) % 12
      if (kind === 0 && !site && p.built && p.width >= 2.4) { scaffold(p, f.t); site = true }
      if (kind === 1 && vents++ < (low ? 1 : 2)) steam(p, f)
      if (kind >= 2 && kind <= 4 && flocks.length < (low ? 1 : 3)) flocks.push(p)
      if (kind >= 5 && kind <= 8 && pets.length < (low ? 2 : 4) && comes(p)) pets.push(p)
    }
    for (const p of pets) pet(p, f)
    for (const p of flocks) flock(p, f.t)
    people?.flush()
    for (const mesh of meshes) {
      mesh.visible = mesh.count > 0
      for (const attr of [mesh.instanceMatrix, mesh.instanceColor!, ...FIELDS.flatMap((name) => (mesh.geometry.attributes[name] as THREE.InstancedBufferAttribute | undefined) ?? [])]) {
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, mesh.count * attr.itemSize)
        attr.needsUpdate = mesh.visible
      }
    }
  }
  return { root, update }
}
