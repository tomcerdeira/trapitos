import * as THREE from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { model } from '../assets'
import { Auto, openings } from '../cars/auto'
import type { Slot } from '../city/slots'
import { diques } from '../city/terrain/lugares'
import { EN } from '../hud/en'
import { attachment } from '../people/cartera'
import { overlaps, solids } from '../people/solid'
import { Person } from '../people/person'
import { makeGoods, makeMate } from '../people/props'
import type { Npc } from '../people/types'
import { dye } from '../people/wardrobe'
import { planCar, seeded, type BarrioId } from '../rules'
import {
  apron, bandoneonEnd, bellows, BELLOWS, brush, choripan, clipboard, coffeeCup, doubleBass, drinkingGlass, faceCream, flag, handbag, type HatKind, hat, magnifier, microphone,
  newsCamera, palette, photoCamera, protestSign, tongs, tray, trophy, veil, weddingDress, weddingSuit,
} from './handProps'
import type { FocoName } from '../sound/focos'
import type { SfxName } from '../sound/sound'
import { cream, gold, ink, propMaterial, red, sky, smoke } from './propTools'
import { sceneSpot } from './sceneSpot'
import { carBow, collar, container, easel, garageDoor, leash, marchBanner, sofa, stall, terrace } from './streetProps'
import { near, type Cuadra, type World } from './world'

export const RARE = {
  inspector: ['¡La municipalidad!', '¡Agachate atrás del tacho!', 'City inspector!', 'Duck behind the bin!'],
  cortejo: ['¡Que vivan los novios!', 'Seguí las bocinas', 'Just married!', 'Follow the horns'],
  marcha: ['Corte de calle', 'Los autos doblan antes de la marcha', 'Street protest', 'Cars are taking a detour'],
  mudanza: ['Llegó el flete', '¡De costado entra el sillón!', 'Moving day', 'Turn the sofa sideways!'],
  bondi: ['Se quedó el bondi', 'Todos abajo, hasta el chofer', 'The bus broke down', 'Everybody off, even the driver'],
  entrevista: ['Estás en vivo', '¿Cuánto sacás por día?', "You're live", 'How much do you make a day?'],
  garage: ['¡Es mi garage!', '¡Dejame salir, maestro!', "That's my garage!", 'Let me out, pal!'],
  despedida: ['Despedida de soltero', 'Al del sombrero lo casan mañana', 'Bachelor party', 'The one in the hat gets married tomorrow'],
  coleccionista: ['Ni una huella', 'Revisa la pintura con lupa', 'No fingerprints', 'Checking the paint with a magnifying glass'],
  copa: ['¡Campeones del barrio!', '¡Levantá la copa, capitán!', 'Neighborhood champions!', 'Lift the trophy, captain!'],
} as const
export type Rare = keyof typeof RARE
for (const [title, sub, en, detail] of Object.values(RARE)) { EN[title] = en; EN[sub] = detail }

const half = Math.PI / 2
const { sin, cos } = Math
/** The hand looks down its own fist. This turns it so that y leaves on the thumb side and z ahead, as the props are modeled. */
const FIST = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, -1, 0)).multiply(new THREE.Matrix4().makeRotationX(-0.2))
const GOWN = '#efe9de'

const roomBeside = ({ city }: World, { edge }: Cuadra, { t, side }: Slot) => [-1.2, 0, 1.2].every(x => {
  const p = city.pointOn(edge, t + x, side * (edge.road / 2 + 0.46))
  return !solids.near(p.x, p.z, 1).some(b => !b.loose && overlaps(b, p.x, p.z, 0.3))
})

export function vignette(w: World, home: Cuadra, kind: BarrioId | Rare) {
  const { city, crowd, traffic, player } = w
  const { edge } = home
  const collectorCar = kind === 'coleccionista' ? traffic.cars
    .filter(c => c.state === 'estacionado' && c.slot?.edge === edge.id && near(c, player.pos) < 28 && roomBeside(w, home, c.slot))
    .sort((a, b) => near(a, player.pos) - near(b, player.pos))[0] : null
  const { center, side, walk } = collectorCar?.slot
    ? { center: collectorCar.slot.t, side: collectorCar.slot.side, walk: Math.min(1.65, (edge.width - edge.road) / 4) }
    : sceneSpot(w, home)
  const origin = city.pointOn(edge, center, side * (edge.road / 2 + walk))
  const heading = Math.atan2(side * edge.dz, -side * edge.dx)
  w.makeRoom({ ...origin, heading, halfWidth: 5, halfLen: 1.4 })
  const stage = new THREE.Group()
  stage.rotation.y = heading
  stage.position.set(origin.x, city.groundAt(origin.x, origin.z), origin.z)
  crowd.root.add(stage)
  const actors: Npc[] = []
  const animate: ((t: number) => void)[] = []
  const cleanup: (() => void)[] = []
  const small = w.look.quality === 'minima' || w.look.quality === 'baja'

  function loop(name: FocoName) { const foco = w.sound.loop(name, origin); cleanup.push(() => foco.stop()) }
  function every(seconds: number, name: SfxName, first = seconds / 2, at: () => { x: number; z: number } | null = () => origin, amount?: number) {
    let next = first
    animate.push(t => {
      if (t < next) return
      next += seconds
      const p = at()
      if (p) w.sound.play(name, p, amount)
    })
  }

  function place(a: Npc, x: number, z: number, yaw = 0) {
    a.x = origin.x + cos(heading) * x + sin(heading) * z
    a.z = origin.z - sin(heading) * x + cos(heading) * z
    a.heading = heading + yaw
  }
  function person(x: number, mood: Npc['mood'], shirt: string, yaw = 0, z = 0, woman = false) {
    const p = city.pointOn(edge, center - side * x, side * (edge.road / 2 + walk - z))
    const a = crowd.spawn('peaton', p.x, p.z)
    a.heading = heading + yaw
    a.mood = mood
    if (a instanceof Person) {
      if (woman) a.model = 'f08'
      a.dress.shirt = dye(shirt)
      a.tall = a.wide = 1
    }
    actors.push(a)
    return a
  }
  function sync(a: Npc, seconds = 2, offset = 0) {
    if (a instanceof Person) animate.push(t => { a.playing.at = (t / seconds + offset) % 1 })
  }
  function held(a: Npc, item: THREE.Object3D, straight = false) {
    a.root.add(item)
    item.visible = false
    const grip = new THREE.Matrix4()
    animate.push(() => {
      item.visible = a instanceof Person && !!a.playing.track?.hands.length
      if (!(a instanceof Person) || !item.visible) return
      grip.copy(attachment(a.playing, 'hands')).multiply(FIST)
      item.position.setFromMatrixPosition(grip)
      if (!straight) item.quaternion.setFromRotationMatrix(grip)
    })
  }
  function onHead(a: Npc, item: THREE.Object3D) {
    item.position.set(0, 1.58, 0.03)
    animate.push(() => {
      if (!(a instanceof Person) || !a.playing.track?.head) return
      const head = attachment(a.playing, 'head')
      item.position.setFromMatrixPosition(head)
      item.quaternion.setFromRotationMatrix(head)
    })
  }
  function carrying(a: Npc, clip: string) {
    const mood = a.mood
    animate.push(() => {
      const track = a instanceof Person && a.mood === mood && crowd.baked(a.model)?.tracks.get(clip)
      if (a instanceof Person && track && a.playing.track) a.playing.track = track
    })
  }
  function wearHat(a: Npc, kind: HatKind) {
    if (a instanceof Person) a.model = 'm01'
    onHead(a, hat(a.root, kind))
  }
  function flagBearer(x: number, shirt: string, kind: Parameters<typeof flag>[1]) {
    const a = person(x, 'asta', shirt)
    sync(a, 2.6, Math.abs(x) * 0.3)
    held(a, flag(a.root, kind))
  }
  function camera(x: number, yaw: number, tv = false, z = 0) {
    const a = person(x, tv ? 'camarografo' : 'retrata', tv ? ink : '#b0713c', yaw, z)
    sync(a, 3.6, Math.abs(x) * 0.2)
    const machine = tv ? newsCamera(a.root) : photoCamera(a.root)
    if (tv) held(a, machine, true)
    else onHead(a, machine)
    if (!tv) {
      const flash = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 8).scale(1, 0.7, 0.4), new THREE.MeshBasicMaterial({ color: 'white' }))
      flash.position.set(0, 0.146, 0.225)
      machine.add(flash)
      animate.push(t => { flash.visible = (t + Math.abs(x)) % 4 < 0.1 })
      every(4, 'obturador', 4 - Math.abs(x) % 4)
    }
  }
  function interview(tv: boolean) {
    const a = person(-0.54, 'microfono', tv ? '#3d5a80' : '#a85a74', half, 0, true)
    sync(a, 4)
    held(a, microphone(a.root, tv))
    const guest = person(0.53, 'habla', gold, -half)
    if (tv) {
      person(-2.1, 'filma', cream, 1.17, -0.36, true)
      person(1.83, 'filma', sky, -1.26, -0.32)
    }
    animate.push(t => {
      guest.mood = sin(half * t) > 0 ? 'habla' : 'quieto'
    })
    camera(2.55, -2, tv, 1.05)
  }
  function couple() {
    const lead = person(-0.38, 'tango', ink)
    const partner = person(0.38, 'tangoElla', red, 0, 0, true)
    carrying(partner, 'tangoElla')
    if (lead instanceof Person) { lead.model = 'm08'; lead.dress.pants = dye(ink) }
    if (partner instanceof Person) partner.dress.pants = dye('#501426')
    onHead(lead, hat(lead.root, 'tango'))
    sync(lead)
    sync(partner)
    animate.push(t => {
      const turn = t * half + 0.29 * sin(t * Math.PI), step = 0.56 * sin(t * half)
      for (const s of [-1, 1]) place(s < 0 ? lead : partner, step + s * 0.295 * cos(turn), -s * 0.295 * sin(turn), turn - s * half)
    })
  }
  function guests() {
    const bride = person(-0.4, 'ramo', GOWN, -0.55, 0, true)
    if (bride instanceof Person) bride.dress.pants = dye(GOWN)
    const flowers = makeGoods('flores')
    flowers.rotation.set(0.5, 0, -half)
    held(bride, new THREE.Group().add(flowers), true)
    weddingDress(bride.root)
    onHead(bride, veil(bride.root))
    const groom = person(0.38, 'novio', ink, -1.02)
    if (groom instanceof Person) { groom.model = 'm08'; groom.dress.shirt = groom.dress.pants = dye('#12141a') }
    weddingSuit(groom.root)
    animate.push(t => {
      const pose = Math.max(0, cos(half * (t - 1.6)))
      bride.heading = heading + 0.8 - pose * 1.93
      groom.heading = heading - 0.9 - pose * 0.37
    })
    person(-1.84, 'aplaude', sky, half, -0.43)
    person(2.96, 'aplaude', ink, -half)
    const lady = person(1.6, 'quieto', '#8d6f86', -0.56, 0, true)
    if (lady instanceof Person) lady.dress.hair = dye('#dbd9ce')
    held(lady, handbag(lady.root), true)
    animate.push(t => { lady.heading = heading - 0.56 + 0.42 * sin(t) })
  }
  function confetti() {
    const bits = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.018, 0.042), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), small ? 40 : 150)
    const o = new THREE.Object3D()
    for (let i = 0; i < bits.count; i++) bits.setColorAt(i, new THREE.Color([sky, cream, gold][i % 3]))
    stage.add(bits)
    animate.push(t => {
      for (let i = 0; i < bits.count; i++) {
        o.position.set(4 * sin(i * 13) + sin(t + i), 4.6 - (t * (0.75 + (i % 5) * 0.09) + i * 2.31) % 4.6, 1.3 * cos(i * 7) + 0.2 * sin(t * 1.3 + i))
        o.rotation.set(t * 4 + i, i, t * 3)
        o.updateMatrix()
        bits.setMatrixAt(i, o.matrix)
      }
      bits.instanceMatrix.needsUpdate = true
    })
    cleanup.push(() => bits.dispose())
  }
  function pass(kind: 'sedan' | 'flete', seed: number) {
    const slot = home.slots.reduce((a, b) => near(a, origin) < near(b, origin) ? a : b)
    const car = traffic.spawnSeeker({ ...planCar(seeded(seed), 0, kind), color: cream }, slot)
    car.state = 'transito'
    return car
  }

  switch (kind) {
    case 'boca': {
      loop('tango')
      couple()
      camera(-4.45, 2.04, false, 0.89)
      for (const x of [-2.68, -1.93]) {
        const tourist = person(x, 'foto', x < -2 ? sky : gold, -1.14, -0.28, x < -2)
        if (tourist instanceof Person && x > -2) tourist.model = 'm14'
        sync(tourist, 2, x < -2 ? 0 : 0.25)
        animate.push(t => { tourist.mood = cos(half * (t - 3.55)) > -0.35 ? 'foto' : 'habla' })
      }
      if (!small) camera(1.8, -1.85, false, 0.58)
      const painter = person(3.8, 'pinta', cream, -1.14)
      wearHat(painter, 'pintor')
      easel(painter.root)
      palette(painter.root).position.set(0.115, 1.115, 0.35)
      held(painter, brush(painter.root))
      break
    }
    case 'mataderos': {
      loop('folclore')
      loop('brasa')
      loop('murmullo')
      every(7, 'vueltaChori')
      const gaucho = person(-3.5, 'matea', '#7d4a34', 0.46)
      sync(gaucho, 4.5)
      wearHat(gaucho, 'gaucho')
      const mate = makeMate()
      mate.scale.setScalar(1)
      mate.rotation.y = Math.PI
      held(gaucho, new THREE.Group().add(mate), true)
      animate.push(() => { mate.visible = true })
      stall(stage, 0, 'food')
      const cook = person(-0.2, 'cocina', '#8a3b36')
      wearHat(cook, 'cocina')
      held(cook, tongs(cook.root))
      for (let i = 0; i < (small ? 4 : 8); i++) {
        const puff = smoke(stage, '#e9ded0')
        animate.push(t => {
          const rise = (t * 0.46 + i * 0.39) % 1
          puff.position.set(-0.3 + 0.07 * sin(4 * i) - rise * 0.75, 0.98 + 1.8 * rise, 0.5 + 0.14 * sin(t + i))
          puff.scale.setScalar(0.34 + rise * 0.95)
          puff.material.rotation = i + rise
          puff.material.opacity = 0.2 * Math.min(1, rise * 5) * (1 - rise)
        })
      }
      for (const x of [-1.65, 1.65, 2.7]) {
        const diner = person(x, 'come', x < 0 ? gold : x < 2 ? sky : cream, x < 0 ? 0.73 : -0.75, 0.2, x > 2)
        sync(diner, 3.8, Math.abs(x) * 0.35 + (x < 0 ? 0.4 : 0))
        held(diner, choripan(diner.root))
      }
      break
    }
    case 'santelmo': {
      loop('tango')
      loop('murmullo')
      couple()
      const band = person(-1.96, 'fuelle', '#6b192a')
      const folds = bellows(band.root)
      const ends = ([-1, 1] as const).map(s => bandoneonEnd(folds, s))
      animate.push(() => {
        if (!(band instanceof Person) || !band.playing.track?.hands.length) return
        const hand = attachment(band.playing, 'hands').elements
        folds.position.set(0, hand[13] - 0.01, hand[14] + 0.05)
        folds.scale.x = Math.max(0.3, (Math.abs(hand[12]) - 0.105) / BELLOWS)
        ends.forEach((end, i) => {
          end.scale.x = 1 / folds.scale.x
          end.position.x = (i ? 1 : -1) * (BELLOWS + 0.036 * end.scale.x)
        })
      })
      const bass = person(-3.72, 'contrabajo', ink, 0.36)
      if (bass instanceof Person) bass.model = 'm08'
      const instrument = doubleBass(bass.root)
      instrument.position.set(0.13, 0, 0.42)
      instrument.rotation.set(-0.12, 0.12, 0.03)
      stall(stage, 2.9, 'antiques')
      person(2.9, 'habla', '#816146')
      break
    }
    case 'palermo': {
      loop('jadeo')
      loop('murmullo')
      every(9, 'ladrido')
      every(6.3, 'copas')
      terrace(stage, [3.6, 0, 0], 'cafe')
      const client = person(4.46, 'mesa', cream, -half)
      sync(client, 6)
      held(client, coffeeCup(client.root), true)
      person(2.3, 'filma', '#d4558a', 0.85, 0, true)
      const walker = person(-2, 'correa', '#ba8347')
      const grip = new THREE.Vector3()
      animate.push(t => {
        const phase = t * 0.69
        const yaw = half * Math.tanh(7 * cos(phase))
        const x = -1.65 + 1.84 * sin(phase) + 0.07 * sin(7 * t)
        place(walker, x, 0, yaw)
        if (walker instanceof Person && walker.playing.track?.hands.length) {
          grip.setFromMatrixPosition(attachment(walker.playing, 'hands')).applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw)
          grip.x += x
        }
      })
      for (const i of [-1, 0, 1]) {
        const dog = clone(model('perro'))
        stage.add(dog)
        const scale = 0.91 + i * 0.13
        dog.scale.multiplyScalar(scale)
        const color = ['#7a2a2e', '#2e3b4a', '#6b4a2c'][i + 1], strap = leash(stage, color), band = collar(stage, color)
        band.scale.setScalar(scale)
        const legs = ['L_Thigh', 'R_Thigh', 'L_UpperArm', 'R_UpperArm', 'Tail'].map(n => dog.getObjectByName('beagle_' + n)!)
        const swing = new THREE.Quaternion(), axis = new THREE.Vector3(0, 0, 1), line = new THREE.Vector3()
        const rest = legs.map(o => o.quaternion.clone())
        animate.push(t => {
          const phase = t * 0.69 + 0.55 + i * 0.14
          const yaw = half * Math.tanh(8 * cos(phase))
          dog.position.set(-1.65 + 2.98 * sin(phase), 0, 0.67 * i + 0.12 * sin(t * 3 + i))
          dog.rotation.y = yaw
          line.set(0.17 * scale * sin(yaw), 0.4 * scale, 0.17 * scale * cos(yaw)).add(dog.position).sub(grip)
          band.position.copy(line).add(grip)
          band.rotation.set(0.75, yaw, 0, 'YXZ')
          strap.position.copy(grip)
          strap.scale.y = line.length()
          strap.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, line.normalize())
          legs.forEach((o, j) => {
            const angle = 0.4 * sin(13 * t + i + (j % 2) * Math.PI + (j >= 2 ? half : 0))
            o.quaternion.copy(rest[j]).multiply(swing.setFromAxisAngle(j === 4 ? THREE.Object3D.DEFAULT_UP : axis, angle))
          })
        })
        cleanup.push(() => { dog.removeFromParent(); dog.traverse(o => { if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose() }) })
      }
      break
    }
    case 'nunez': {
      loop('murga')
      every(9, 'cantito', 1.5)
      every(11, 'aplauso')
      flagBearer(-3.6, cream, 'club')
      flagBearer(3.2, red, 'clubBlanca')
      stall(stage, 0, 'fans')
      sync(person(0, 'hincha', red))
      for (const s of [-1, 1]) {
        const fan = person(s * 1.55, 'hincha', cream, -s * 0.4, 0, true)
        sync(fan)
        sync(person(s * 2.43, 'aplaude', red, -s * 0.37, -0.35), 1)
        onHead(fan, faceCream(fan.root))
      }
      break
    }
    case 'recoleta': loop('vals'); every(9, 'aplauso', 1); guests(); camera(-2.4, 2.01, false, 1.1); break
    case 'madero': {
      loop('murmullo')
      every(4.7, 'copas', 1)
      every(17, 'risas', 6)
      const docks = diques(city)
      const dock = docks.reduce((a, b) => city.toBlock(a, origin.x, origin.z).dist < city.toBlock(b, origin.x, origin.z).dist ? a : b)
      for (const s of [-1, 1]) {
        terrace(stage, [s * 2.8, 0, -0.42], 'vino')
        const guest = person(3.66 * s, 'mesa', s > 0 ? ink : '#4a6078', -s * half, -0.42)
        sync(guest, 6.4, s * 0.2)
        held(guest, drinkingGlass(guest.root), true)
        const waiter = person(s * 0.62, 'bandeja', cream)
        if (waiter instanceof Person) { waiter.model = 'm08'; waiter.dress.pants = dye(ink) }
        held(waiter, tray(waiter.root), true)
        apron(waiter.root)
        animate.push(t => {
          const phase = t * 0.83 + s
          place(waiter, s * (1.73 + 1.06 * sin(phase)), 0.76, s * half * Math.tanh(6 * cos(phase)))
        })
      }
      const visitor = person(0, 'filma', gold, 0, -0.44, true)
      const water = Math.atan2(dock.cx - visitor.x, dock.cz - visitor.z)
      animate.push(t => { visitor.heading = water + 0.36 * sin(t * 0.62) })
      break
    }
    case 'obelisco': loop('murmullo'); every(11, 'cantito', 2); every(14, 'corneta', 8); interview(true); flagBearer(-3.3, sky, 'argentina'); flagBearer(4, cream, 'argentina'); confetti(); break
    case 'inspector': {
      every(9, 'silba', 0.8, undefined, 2)
      const inspector = person(-5, 'habla', '#a9b04a', half, 0.7)
      held(inspector, clipboard(inspector.root))
      animate.push(t => place(inspector, 5 * sin(0.42 * t - half), 0.76, half * Math.sin(0.42 * t)))
      for (const s of [-1, 1]) {
        const vendor = person(s, 'habla', s > 0 ? red : sky)
        container(stage, [3.5 * s, 0, 0.26])
        animate.push(t => {
          const hide = Math.max(0, Math.min(1, 3 * sin(t * 0.42) + 0.5))
          place(vendor, s * (1 + hide * 2.5), -0.52, s * half * (hide < 1 ? 1 : -1))
          vendor.mood = hide === 1 ? 'trabaja' : 'habla'
        })
      }
      break
    }
    case 'cortejo': {
      loop('fiesta')
      every(8, 'aplauso', 1)
      guests()
      for (let i = 0; i < 2; i++) {
        const car = pass('sedan', i + 17)
        const bow = carBow(stage), roof = ((car instanceof Auto && openings[car.key]?.[3]) || 1.3) + 0.07 - stage.position.y
        let next = i
        animate.push(t => {
          bow.visible = traffic.cars.includes(car) && near(car, origin) < 55
          if (!bow.visible) return
          bow.position.set(car.x - origin.x, roof, car.z - origin.z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -heading)
          bow.rotation.y = car.heading - heading
          if (t > next) { traffic.honk(car); next = t + 6 }
        })
      }
      break
    }
    case 'marcha': {
      loop('comparsa')
      every(7.5, 'cantito', 1)
      for (const s of [-1, 1]) {
        const protester = person(s * 0.62, 'asta', s > 0 ? red : ink, 0, -0.42)
        sync(protester, 2.8, s * 0.2)
        held(protester, protestSign(protester.root, s > 0 ? 'cartelBache' : 'cartelCalle'))
        person(s * 1.44, 'ramo', s > 0 ? '#5c6b58' : '#8a7a64', 0, 0.3)
      }
      const banner = marchBanner(stage)
      banner.position.set(0, 0.02, 0.51)
      let scan = 0
      animate.push(t => {
        if (t < scan) return
        scan = t + 0.4
        for (const car of traffic.cars) {
          if (!(car instanceof Auto) || car.state !== 'transito' || car.next || car.goal || !car.lane || car.wish?.to.way.edge !== edge) continue
          const detour = traffic.roads.options(car.lane).find(l => l.way.edge !== edge)
          if (detour) { car.wish = traffic.roads.turn(car.lane, detour); car.route = [] }
        }
      })
      break
    }
    case 'mudanza': {
      every(5.6, 'mueble', 2)
      every(5.6, 'esfuerzo', 1.6)
      pass('flete', 23)
      const a = person(-1.36, 'camina', '#b56a34'), b = person(1.36, 'camina', '#b56a34')
      carrying(a, 'empuja')
      carrying(b, 'empuja')
      const couch = sofa(stage, [0, 0.5, 0])
      animate.push(t => {
        couch.position.x = 2.75 * sin(t * 0.56)
        couch.rotation.z = 0.025 * sin(t * 4)
        place(a, couch.position.x - 1.36, 0, half)
        place(b, couch.position.x + 1.36, 0, -half)
      })
      break
    }
    case 'bondi': {
      const bus = traffic.hail('bondi', origin)
      cleanup.push(() => traffic.dismiss(bus))
      const broken = () => bus.state === 'listo' ? bus : null
      loop('murmullo')
      every(8, 'noArranca', 2, broken)
      every(8, 'aire', 5.5, broken)
      for (let i = 0; i < 3; i++) {
        const puff = smoke(stage, '#9b9a94')
        animate.push(t => {
          puff.visible = bus.state === 'listo'
          const rise = (t * 0.54 + i / 3) % 1
          puff.position.set(bus.x - origin.x - 4.6 * sin(bus.heading), 1.6 + 3 * rise, bus.z - origin.z - 4.6 * cos(bus.heading)).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -heading)
          puff.scale.setScalar(0.6 + 1.7 * rise)
          puff.material.rotation = i * 2 + rise
          puff.material.opacity = 0.85 * (1 - rise)
        })
      }
      for (let i = 0; i < (small ? 3 : 5); i++) {
        const a = person(i - 2, 'habla', [red, cream, ink, gold, sky][i])
        animate.push(t => {
          a.heading = Math.atan2(bus.x - a.x, bus.z - a.z)
          a.mood = bus.state === 'listo' && i === 0 ? 'trabaja' : sin(t + i) > 0 ? 'habla' : 'quieto'
        })
      }
      break
    }
    case 'entrevista': loop('murmullo'); interview(false); break
    case 'garage': {
      every(12, 'persiana', 0.5)
      every(6, 'bocina', 4)
      const owner = person(0, 'habla', '#b43e21')
      garageDoor(stage)
      animate.push(t => {
        owner.heading = Math.atan2(player.pos.x - owner.x, player.pos.z - owner.z)
        owner.mood = sin(2 * t) > 0 ? 'guardia' : 'habla'
      })
      break
    }
    case 'despedida': {
      loop('fiesta')
      every(7, 'risas', 1)
      every(13, 'aplauso', 4)
      const groom = person(0, 'festejado', '#b5677c')
      wearHat(groom, 'novio')
      for (const s of [-1, 1]) person(s * 1.45, 'aplaude', ink, -s * half)
      camera(-3, half)
      confetti()
      break
    }
    case 'coleccionista': {
      every(4.8, 'limpiavidrios', 1)
      const a = person(0, 'lupa', '#6d4a3c')
      if (a instanceof Person) a.model = 'm14'
      held(a, magnifier(a.root))
      animate.push(t => {
        place(a, 1.24 * Math.max(-1, Math.min(1, 1.6 * sin(t * 0.65))), walk - 0.46)
      })
      break
    }
    case 'copa': {
      loop('fiesta')
      every(8, 'cantito', 1)
      every(11, 'corneta', 5)
      every(9, 'aplauso', 3)
      const captain = person(0, 'levanta', sky)
      sync(captain, 2.4)
      held(captain, trophy(captain.root), true)
      flagBearer(-2.2, sky, 'argentina')
      person(2, 'aplaude', cream, -half)
      confetti()
      break
    }
  }

  let time = 0
  function dispose(root: THREE.Object3D) {
    root.traverse(o => {
      if (o instanceof THREE.Mesh) { o.geometry.dispose(); if (o.material !== propMaterial()) o.material.dispose() }
      if (o instanceof THREE.Sprite) o.material.dispose()
    })
  }
  return {
    update(dt: number) {
      time += dt
      stage.visible = near(w.camera.position, origin) < 60
      for (const a of actors) a.root.visible = stage.visible && (!(a instanceof Person) || a.fade > 0.4)
      for (const move of animate) move(time)
    },
    close() {
      for (const release of cleanup) release()
      w.makeRoom(null)
      for (const a of actors) { dispose(a.root); crowd.remove(a) }
      dispose(stage)
      stage.removeFromParent()
    },
  }
}
