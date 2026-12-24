import * as THREE from 'three'
import type { Frame } from '../core/types'
import { shareUniforms, U } from '../core/uniforms'
import { Batch, NO_DYE, type Dress } from '../people/batch'
import { outfit } from '../people/wardrobe'
import { seeded } from '../rules'
import type { World } from '../play/world'
import type { Buildings } from './buildings'
import { hours } from './buildings/material'
import { ROLL_HOURS } from './buildings/styles'
import type { Streets } from './streets'
import { footstep, walkerStep } from './streets/groundShader'
import { hash, sampleNoise } from './streets/noise'
import { barrioAt, nights } from './streets/zone'
import { mainAxis, outlineOf, type Side } from './streets/outline'

const { cos, sin, PI, hypot, atan2, abs } = Math
const work: Dress = { shirt: [1, .21, .02, 1], pants: [.03, .06, .1, 1], hair: NO_DYE }
const trash: Dress = { ...work, shirt: [.57, .92, .03, 1] }
const home: Dress = { shirt: NO_DYE, pants: NO_DYE, hair: NO_DYE }

interface Spot { x: number; z: number; turn: number; seed: number; width: number; built: boolean; flight: number; side: Side; u: number; offset: number; heading: number }

export function createStreetLife({ city, crowd, player, look, traffic }: World, buildings: Buildings, streets: Streets) {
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
  const balls = batch(new THREE.IcosahedronGeometry(.5), 320)
  const vapor = batch(new THREE.PlaneGeometry(), 24, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: .13 }))
  vapor.material.onBeforeCompile = (shader) => {
    shareUniforms(shader)
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a*=1.-smoothstep(.04,.5,length(vUv-.5));')
  }
  vapor.material.defines = { USE_UV: '' }
  const meshes = [boxes, balls, vapor]
  const anchor = new THREE.Matrix4(), piece = new THREE.Object3D(), color = new THREE.Color()
  const place = (x: number, y: number, z: number, turn: number) => anchor.makeRotationY(turn).setPosition(x - root.position.x, y, z - root.position.z)
  function part(mesh: THREE.InstancedMesh, tint: number, x: number, y: number, z: number, w: number, h: number, d: number, pitch = 0, roll = 0) {
    const i = mesh.count
    if (i >= mesh.instanceMatrix.count) return
    piece.position.set(x, y, z)
    piece.scale.set(w, h, d)
    piece.rotation.set(pitch, 0, roll)
    piece.updateMatrix()
    mesh.setMatrixAt(i, piece.matrix.premultiply(anchor))
    mesh.setColorAt(i, color.setHex(tint))
    mesh.count++
  }

  let people: Batch | undefined
  function person(clip: 'trabaja' | 'habla' | 'escucha', dress: Dress, t: number, fade = 1) {
    if (!people) {
      const model = crowd.baked('m01')
      if (!model) return
      people = new Batch(model, 16)
      root.add(people.far.mesh)
    }
    const track = people.baked.tracks.get(clip)!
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
  function pet(p: Spot, f: Frame) {
    const t = f.t, cat = !dog(p)
    const k = p.seed % 1, scale = cat ? .64 : .76 + k * .56
    const long = !cat && k < .34, pointed = cat || k > .65
    const coat = [0x443932, 0xb06d3d, 0xdac6a2, 0x302e31][Math.floor(k * 4)]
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
    const delta = THREE.MathUtils.clamp(target, 1 - p.u, len - 1 - p.u) - p.offset
    const step = THREE.MathUtils.clamp(delta, -speed * f.dt, speed * f.dt)
    p.offset += step
    if (abs(delta) > .02) {
      const turn = atan2(dx * delta, dz * delta) - p.heading
      p.heading += atan2(sin(turn), cos(turn)) * Math.min(1, f.dt * 10)
    }
    const stride = sin(10 * p.offset / scale) * Math.min(1, abs(step) / Math.max(.001, f.dt))
    place(p.x + dx * p.offset, .15, p.z + dz * p.offset, p.heading)
    anchor.scale(piece.scale.set(scale, scale * (long ? .71 : 1), scale * (long ? 1.3 : 1)))
    part(balls, coat, 0, .37, 0, .28, .31, .7)
    part(balls, coat, 0, .51, .31, .26, .27, .25)
    part(balls, cat ? 0xe6ceb6 : 0xb49e81, 0, .48, .44, .16, .13, cat ? .08 : .19)
    part(balls, 0x221f22, 0, .51, cat ? .48 : .52, .065, .055, .055)
    for (const side of [-1, 1]) {
      part(balls, coat, side * .1, pointed ? .64 : .53, .29, .094, pointed ? .16 : .25, .12, 0, side * -.22)
      part(balls, 0x181a14, side * .065, .555, .407, .035, .037, .028)
      for (const end of [-1, 1]) part(balls, coat, side * .085, .18, end * (.2 + stride * side * .065), .095, .39, .11, -stride * side * end * .48)
    }
    const wag = sin((alert ? 14 : 5) * t)
    part(balls, coat, .05 * wag, .51, -.39, .072, .43, .076, cat ? -.42 : -.92, (alert ? .72 : .36) * wag)
    if (k > .65) part(balls, 0x312b28, 0, .438, -.06, .27, .205, .44)
    if (!cat) part(balls, 0xa42821, 0, .42, .27, .29, .074, .26)
  }

  function flock(p: Spot, t: number) {
    if (t - p.flight > 9 && (hypot(player.pos.x - p.x, player.pos.z - p.z) < 3.6 ||
      pets.some((q) => dog(q) && q.side === p.side && abs(q.u + q.offset - p.u) < 2.5))) p.flight = t
    for (let i = 0; i < 4; i++) {
      const age = Math.max(0, t - p.flight - i * .046)
      if (age > 2 && age < 8) continue
      const flight = Math.max(0, Math.min(age, 9 - age))
      const angle = p.turn + (i - 1.5) * .58
      place(p.x + (i - 1.5) * .47 * cos(p.turn) + sin(angle) * flight * 4, .15 + flight * (2.4 + i * .3), p.z - (i - 1.5) * .47 * sin(p.turn) + cos(angle) * flight * 4, angle + (age > 8 && age < 9 ? PI : 0))
      const flap = flight ? sin(age * 32) * 1.05 : 1.32
      part(balls, 0x767881, 0, .105, 0, .145, .17, .26)
      part(balls, 0x395654, 0, .18 + .03 * sin(t * 6 + i), .105, .095, .105, .10)
      part(balls, 0xd09569, 0, .17 + .03 * sin(t * 6 + i), .17, .04, .035, .08)
      for (const side of [-1, 1]) part(balls, 0x444955, side * (.05 + .115 * cos(flap)), .13 + (flight ? .115 * sin(flap) : 0), -.038, flight ? .28 : .115, .035, .205, 0, side * flap)
    }
  }

  function scaffold(p: Spot, t: number) {
    const offset = .68 - p.width / 2
    const x = p.x + sin(p.turn) * offset, z = p.z + cos(p.turn) * offset
    place(x, .15, z, p.turn)
    for (const side of [-1, 1]) {
      for (const front of [-1, 1]) part(boxes, 0xbb8737, side * 2, 3.4, front * .51, .065, 6.8, .065)
      for (const y of [2.8, 5.55]) {
        part(boxes, 0x907257, 0, y, side * .26, 4.22, .105, .505)
        part(boxes, 0xb4afa6, 0, y + 1, side * .51, 4, .055, .055)
        part(boxes, 0x9b9991, 0, y - 1.4, .51, 4.85, .045, .045, 0, side * .6)
      }
    }
    if (hours.value < 7 || hours.value >= 19) return
    for (const side of [-1, 1]) {
      place(x + side * cos(p.turn), 3.005, z - side * sin(p.turn), p.turn + PI)
      person(side > 0 ? 'trabaja' : 'habla', work, t + side + 1)
      if (people) part(balls, 0xfabd23, 0, 1.76, 0, .346, .18, .36)
    }
  }

  function litter(p: Spot, t: number) {
    const wind = U.uWind.value
    const drift = wind.x * cos(p.turn) - wind.y * sin(p.turn)
    const phase = t * .86 + p.seed
    place(p.x, .163, p.z, p.turn)
    for (let i = 0; i < 6; i++) {
      const a = phase + i * 7.14
      const gust = Math.max(0, sin(a))
      part(balls, i % 2 ? 0x9f672d : 0xc29a54, i - 2.5 + drift * gust, gust * gust * .13, cos(a) * .39, .15, .016, .065, a, gust * .6)
    }
    if (p.seed % 4 < 1) {
      const lift = Math.max(0, sin(phase)) ** 3, slide = drift * sin(phase * .5)
      place(p.x + cos(p.turn) * slide, .156 + lift * .24, p.z - sin(p.turn) * slide, p.turn + p.seed + lift)
      anchor.multiply(piece.matrix.makeRotationX(lift))
      part(boxes, 0xddd8bf, 0, 0, 0, .48, .007, .35)
      part(boxes, 0xaf3428, 0, .006, -.12, .42, .003, .055)
      part(boxes, 0x57585a, -.12, .006, .035, .18, .003, .19)
      for (let i = 0; i < 5; i++) part(boxes, 0x81796b, .1, .006, -.052 + i * .042, .2, .003, .016)
    } else if (p.seed % 4 < 2) {
      const lift = Math.max(0, sin(phase)) ** 2
      place(p.x + cos(p.turn) * drift * 2 * sin(phase * .5), .255 + lift * .64, p.z - sin(p.turn) * drift * 2 * sin(phase * .5), phase)
      part(balls, 0xe0e7db, 0, 0, 0, .35, .23, .25, phase, lift)
      for (const side of [-1, 1]) part(balls, 0xe9e9d7, side * .1, .105, 0, .065, .154, .056, .65 * cos(phase * 5))
    }
  }

  function steam(p: Spot, f: Frame) {
    const x = p.x + p.width * .31 * sin(p.turn), z = p.z + p.width * .31 * cos(p.turn)
    place(x, .16, z, p.turn)
    for (let i = -3; i <= 3; i++) part(boxes, 0x393b38, i * .082, 0, 0, .06, .018, .37)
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
    shutter = THREE.MathUtils.clamp(shutter + f.dt * (police || hours.value < 6 || hours.value >= 22 ? 1.9 : -1), 0, 1)
    let keepers = 0, chatting = false
    for (const shop of buildings.shops) {
      const { nx, nz, open, close } = shop
      const px = shop.x - nx * .95, pz = shop.z - nz * .95
      if (hypot(px - x, pz - z) > 26 || (x - px) * nx + (z - pz) * nz < -.65) continue
      const margin = Math.min(hours.value - open, close - hours.value)
      const turn = atan2(nx, nz)
      if (margin > -.06 && margin < ROLL_HOURS + .06 && keepers < 3) {
        place(px, .15, pz, turn + PI)
        person('trabaja', home, f.t + open, THREE.MathUtils.smoothstep(Math.min(margin, ROLL_HOURS - margin), -.06, 0))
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
          person(side > 0 ? 'habla' : 'escucha', pair[side > 0 ? 0 : 1], f.t + side)
        }
        chatting = true
      }
    }
    let vendors = 0
    for (const k of streets.kiosks) {
      if (k.level !== 0 || hypot(k.x - x, k.z - z) > 32) continue
      if (shutter < 1 && vendors++ < 2) {
        place(k.x - sin(k.turn) * .29, k.y, k.z - cos(k.turn) * .29, k.turn + PI)
        person('trabaja', home, f.t + k.id, 1 - shutter)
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
          person(shown % 2 ? 'habla' : 'escucha', home, f.t + y, watch)
        } else {
          const age = (f.t + hash(px + pz) * 3) % 1.9
          const h = y - 4.9 * age * age
          if (h < .16) continue
          place(px, h, pz, atan2(nx, nz))
          part(balls, 0xb6e0f6, .33, 0, .34, .03, .06 + age * .083, .03)
        }
        shown++
      }
    }
    if (hours.value >= 20 || hours.value < 5) {
      let n = 0
      for (const b of streets.bins) {
        if (b.level !== 0 || hypot(b.x - x, b.z - z) > 32) continue
        const side = b.id % 2 ? 1 : -1
        place(b.x + side * 1.38 * cos(b.turn), b.y, b.z - side * 1.38 * sin(b.turn), b.turn - side * PI / 2)
        person('trabaja', trash, f.t + n)
        part(balls, 0x232630, .24, .34 + .2 * sin(2.42 * (f.t + n)), .35, .44, .56, .48)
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
        part(balls, i % 2 ? 0xaf7332 : 0x90732f, sin(a) * .84, .006 * i, -car.plan.spec.len / 2 + cos(a) * .26, .15, .017, .069, .28 * sin(a + f.t))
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
        part(balls, 0xaad4e0, r * sin(i * 2.4), h, r * cos(i * 2.4), .027, .045, .027)
      }
    }
  }

  function update(f: Frame, fighting: boolean, police: boolean) {
    hours.value = look.env.hours
    root.visible = f.altitude < 55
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
      if (kind >= 5 && kind <= 8 && pets.length < (low ? 2 : 4)) pets.push(p)
    }
    for (const p of pets) pet(p, f)
    for (const p of flocks) flock(p, f.t)
    people?.flush()
    for (const mesh of meshes) {
      mesh.visible = mesh.count > 0
      for (const attr of [mesh.instanceMatrix, mesh.instanceColor!]) {
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, mesh.count * attr.itemSize)
        attr.needsUpdate = mesh.visible
      }
    }
  }
  return { root, update }
}
