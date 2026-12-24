import * as THREE from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { model } from '../assets'
import { Auto } from '../cars/auto'
import { EN } from '../hud/en'
import { attachment } from '../people/cartera'
import { Person } from '../people/person'
import { makeGoods } from '../people/props'
import type { Npc } from '../people/types'
import { dye } from '../people/wardrobe'
import { planCar, seeded, type BarrioId } from '../rules'
import { doorstep } from './cuadra'
import { bag, cream, gold, hat, ink, prop, red, sky, stall, trophy } from './streetProps'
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

export function vignette(w: World, home: Cuadra, kind: BarrioId | Rare) {
  const { city, crowd, traffic, player } = w
  const { edge } = home
  const collectorCar = kind === 'coleccionista' ? traffic.cars
    .filter(c => c.state === 'estacionado' && c.slot?.edge === edge.id && near(c, player.pos) < 28)
    .sort((a, b) => near(a, player.pos) - near(b, player.pos))[0] : null
  const door = doorstep(city, home)
  const at = city.onEdge(edge, player.pos.x, player.pos.z)
  const side = collectorCar?.slot?.side ?? Math.sign(Math.abs(at.side) > 1 ? at.side : city.onEdge(edge, door.x, door.z).side)
  const ahead = w.camera.getWorldDirection(new THREE.Vector3())
  const center = collectorCar?.slot?.t ?? Math.max(14, Math.min(edge.length - 14, at.t + Math.sign(ahead.x * edge.dx + ahead.z * edge.dz) * 8))
  const walk = Math.min(1.65, (edge.width - edge.road) / 4)
  const origin = city.pointOn(edge, center, side * (edge.road / 2 + walk))
  const heading = Math.atan2(side * edge.dz, -side * edge.dx)
  const stage = new THREE.Group()
  stage.rotation.y = heading
  stage.position.set(origin.x, city.groundAt(origin.x, origin.z), origin.z)
  crowd.root.add(stage)
  const actors: Npc[] = []
  const animate: ((t: number) => void)[] = []
  const cleanup: (() => void)[] = []
  const small = w.look.quality === 'minima' || w.look.quality === 'baja'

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
      a.tall = 1
    }
    actors.push(a)
    return a
  }
  function held(a: Npc, item: THREE.Object3D) {
    a.root.add(item)
    item.visible = false
    animate.push(() => {
      if (!(a instanceof Person) || !a.playing.track?.hands.length) { item.visible = false; return }
      item.visible = true
      item.position.setFromMatrixPosition(attachment(a.playing, 'hands'))
    })
  }
  function wearHat(a: Npc, color: string) {
    if (a instanceof Person) a.model = 'm01'
    hat(a.root, color)
  }
  function flag(x: number, color: string, stripe = cream) {
    const a = person(x, 'festeja', color)
    const pole = prop(a.root, 0, 0, 0, ({ rod, box }) => {
      rod(cream, 0, 0.44, 0, 0.021, 1.72)
      for (const i of [-1, 0, 1]) box(i ? color : stripe, 0.48, 0.98 + i * 0.2, 0, 0.96, 0.2, 0.022)
    })
    held(a, pole)
    animate.push(t => { pole.rotation.z = 0.33 * sin(3 * t + x); pole.rotation.y = 0.43 * sin(5 * t) })
  }
  function camera(x: number, yaw: number, tv = false) {
    const a = person(x, 'filma', tv ? ink : '#dc8339', yaw)
    const lens = prop(a.root, 0, 0, 0, ({ box, ball }) => {
      box(ink, 0, 0, 0, 0.25, 0.16, tv ? 0.43 : 0.1)
      ball('#426381', 0, 0, tv ? 0.21 : 0.055, 0.078)
      box(tv ? red : cream, 0.07, 0.1, 0, 0.08, 0.045, 0.05)
    })
    held(a, lens)
    if (!tv) {
      const flash = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 5), new THREE.MeshBasicMaterial({ color: 'white' }))
      flash.position.set(0.07, 0.1, 0.08)
      lens.add(flash)
      animate.push(t => { flash.visible = (t + Math.abs(x)) % 4 < 0.1 })
    }
  }
  function interview(tv: boolean) {
    const a = person(-0.82, 'habla', tv ? '#38629c' : '#ec5993', half, 0, true)
    const mic = prop(a.root, 0, 0, 0, ({ rod, ball, box }) => {
      rod(ink, 0, 0.08, 0, 0.026, 0.25)
      box(cream, 0, 0.17, 0, 0.11, 0.1, 0.11)
      ball(red, 0, 0.26, 0, 0.082)
    })
    held(a, mic)
    const guest = person(0.65, 'habla', gold, -half)
    animate.push(t => {
      mic.rotation.x = 0.3 + 0.86 * sin(1.7 * t)
      guest.mood = sin(1.7 * t) > 0 ? 'habla' : 'quieto'
    })
    camera(2.45, -half, tv)
  }
  function couple() {
    const lead = person(-0.38, 'habla', ink)
    const partner = person(0.38, 'habla', red, 0, 0, true)
    wearHat(lead, ink)
    animate.push(t => {
      const turn = t * 1.25 + 0.3 * sin(t * 2.5), step = 0.66 * sin(t * 1.6)
      for (const s of [-1, 1]) place(s < 0 ? lead : partner, step + s * 0.36 * cos(turn), -s * 0.36 * sin(turn), turn - s * half)
    })
  }
  function guests() {
    held(person(-1.3, 'habla', cream, half, 0, true), makeGoods('flores'))
    person(0, 'aplaude', ink, -half)
    const lady = person(2, 'quieto', '#ae769d', -0.56, 0, true)
    if (lady instanceof Person) lady.dress.hair = dye('#dbd9ce')
    held(lady, bag(lady.root, '#56223c'))
    animate.push(t => { lady.heading = heading - 0.56 + 0.42 * sin(t) })
  }
  function confetti() {
    const bits = new THREE.InstancedMesh(new THREE.BoxGeometry(0.075, 0.13, 0.012), new THREE.MeshBasicMaterial(), small ? 24 : 64)
    const o = new THREE.Object3D()
    for (let i = 0; i < bits.count; i++) bits.setColorAt(i, new THREE.Color([sky, cream, gold][i % 3]))
    stage.add(bits)
    animate.push(t => {
      for (let i = 0; i < bits.count; i++) {
        o.position.set(4 * sin(i * 13) + sin(t + i), 4.6 - (t * 1.55 + i * 2.31) % 4.6, cos(i * 7))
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
      couple()
      flag(-4.7, '#143f93', gold)
      camera(-2.4, half)
      if (!small) camera(2.1, -half)
      const painter = person(3.8, 'habla', cream)
      wearHat(painter, red)
      prop(painter.root, 0, 0, 0.62, ({ box }) => {
        for (const s of [-1, 1]) box('#70341d', 0.24 * s, 0.81, 0, 0.045, 1.7, 0.06, s * 0.21)
        box(cream, 0, 1.24, 0, 0.92, 0.74, 0.05)
        box(sky, 0, 1.33, 0, 0.85, 0.48, 0.06)
        for (let i = -1; i <= 1; i++) {
          box([gold, red, '#188678'][i + 1], i * 0.25, 1.18, 0, 0.25, 0.37 + 0.1 * i, 0.07)
          box(ink, i * 0.25, 1.21, 0, 0.09, 0.1, 0.08)
        }
      })
      held(painter, prop(painter.root, 0, 0, 0, ({ rod }) => rod(red, 0, 0.08, 0, 0.016, 0.28)))
      break
    }
    case 'mataderos': {
      const gaucho = person(-3.5, 'toma', '#904327', 0.46)
      wearHat(gaucho, '#4b301e')
      const packer = person(-1.8, 'trabaja', cream)
      const parcel = prop(packer.root, 0, 0.5, 0.6, ({ box }) => {
        box('#c69355', 0, 0, 0, 0.62, 0.35, 0.43)
        box(cream, 0, 0, 0, 0.092, 0.36, 0.44)
      })
      animate.push(t => { parcel.position.y = 0.39 + 0.14 * sin(t * 2.42) })
      stall(stage, 0, 'food')
      person(0, 'habla', red)
      for (let i = 0; i < (small ? 2 : 3); i++) {
        const a = person(1.55 + i, 'quieto', i ? sky : gold, -half)
        if (!i) wearHat(a, '#643c27')
        animate.push(t => place(a, 1.55 + i + 0.32 * sin(t * 1.4 - i * 0.4), 0.3, -half))
      }
      break
    }
    case 'santelmo': {
      couple()
      const band = person(-2.2, 'habla', '#6b192a')
      const bellows = prop(band.root, 0, 1.18, 0.35, ({ box }) => {
        box(red, 0, 0, 0, 0.63, 0.29, 0.25)
        for (let i = -5; i <= 5; i++) box(ink, i * 0.06, 0, 0, 0.029, 0.32, 0.28)
        for (const s of [-1, 1]) box(cream, s * 0.36, 0, 0, 0.1, 0.34, 0.3)
      })
      animate.push(t => { bellows.scale.x = 0.84 + 0.24 * sin(t * 3) })
      const bass = person(-3.8, 'habla', ink)
      prop(bass.root, 0.25, 0, 0.38, ({ rod, ball, box }) => {
        ball('#974320', 0, 0.46, 0, 0.34)
        ball('#974320', 0, 0.93, 0, 0.24)
        rod(ink, 0, 1.33, 0, 0.055, 1.39)
        box(cream, 0, 0.71, 0.26, 0.05, 0.68, 0.025)
        rod(ink, 0, 0.09, 0, 0.017, 0.18)
      })
      stall(stage, 2.9, 'antiques')
      person(2.9, 'habla', '#816146')
      break
    }
    case 'palermo': {
      stall(stage, 3.9, 'cafe')
      person(3.9, 'habla', cream)
      person(2.3, 'filma', '#d4558a', 0.85, 0, true)
      for (let i = 0; i < (small ? 1 : 2); i++) {
        const runner = person(-4, 'camina', i ? gold : '#23bfa4')
        animate.push(t => {
          const phase = t * 0.69 - i * 0.24
          place(runner, 7.2 * sin(phase), 1 - i * 0.45, half * Math.sign(cos(phase)))
        })
      }
      const walker = person(-3, 'camina', '#ba8347')
      const dog = clone(model('perro'))
      walker.root.add(dog)
      dog.position.set(-0.34, 0, 1.18)
      const leash = prop(walker.root, -0.32, 0.62, 0.56, ({ rod }) => rod(red, 0, 0, 0, 0.012, 1.24))
      leash.rotation.x = -1.13
      const legs = ['L_Thigh', 'R_Thigh', 'L_UpperArm', 'R_UpperArm'].map(n => dog.getObjectByName('beagle_' + n)!)
      const swing = new THREE.Quaternion(), axis = new THREE.Vector3(0, 0, 1)
      const rest = legs.map(o => o.quaternion.clone())
      animate.push(t => {
        place(walker, -2.9 + 2.5 * sin(t * 0.58), -0.46, half * Math.tanh(8 * cos(t * 0.58)))
        legs.forEach((o, i) => o.quaternion.copy(rest[i]).multiply(swing.setFromAxisAngle(axis, sin(13 * t + i * Math.PI) * 0.4)))
      })
      cleanup.push(() => { dog.removeFromParent(); dog.traverse(o => { if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose() }) })
      break
    }
    case 'nunez': {
      flag(-3.6, cream, red)
      flag(3.2, red)
      stall(stage, 0, 'fans')
      person(0, 'habla', red)
      for (const s of [-1, 1]) {
        const fan = person(s * 1.55, 'aplaude', cream, -s * 0.4, 0, true)
        const paint = prop(fan.root, 0, 0, 0, ({ box }) => {
          for (const cheek of [-1, 1]) box(red, cheek * 0.063, 0.042, 0.086, 0.05, 0.022, 0.027, -0.42)
        })
        animate.push(() => {
          if (!(fan instanceof Person) || !fan.playing.track?.head) { paint.visible = false; return }
          paint.visible = true
          const head = attachment(fan.playing, 'head')
          paint.position.setFromMatrixPosition(head)
          paint.quaternion.setFromRotationMatrix(head)
        })
      }
      break
    }
    case 'recoleta': guests(); camera(-3.4, half); break
    case 'madero': {
      for (const s of [-1, 1]) {
        const exec = person(s * 0.77, 'habla', ink, -s * half)
        prop(exec.root, 0, 1.28, 0.16, ({ box }) => {
          box(sky, 0, 0.025, 0, 0.025, 0.29, 0.02)
          box(cream, 0, -0.12, 0, 0.15, 0.12, 0.03)
        })
        const guest = person(3 * s, 'quieto', '#526382', -s * 0.8)
        held(guest, bag(guest.root, ink))
      }
      const waiter = person(-3, 'camina', cream)
      prop(waiter.root, 0, 1.02, 0.41, ({ rod }) => {
        rod(ink, 0, 0, 0, 0.31, 0.03)
        for (const x of [-0.13, 0, 0.13]) rod(gold, x, 0.11, 0, 0.038, 0.2, 0.05)
      })
      animate.push(t => place(waiter, 4.5 * sin(0.42 * t), 0.84, half * Math.tanh(8 * cos(t * 0.42))))
      break
    }
    case 'obelisco': interview(true); flag(-3.3, sky); flag(4, sky); confetti(); break
    case 'inspector': {
      const inspector = person(-5, 'habla', '#b8ce24', half, 0.7)
      held(inspector, prop(inspector.root, 0, 0, 0, ({ box }) => {
        box(ink, 0, 0, 0, 0.26, 0.36, 0.03)
        box(cream, 0, 0, 0, 0.22, 0.32, 0.04)
      }))
      animate.push(t => place(inspector, 5 * sin(0.42 * t - half), 0.76, half * Math.sin(0.42 * t)))
      for (const s of [-1, 1]) {
        const vendor = person(s, 'habla', s > 0 ? red : sky)
        prop(stage, 3.5 * s, 0.56, 0.26, ({ box }) => {
          box('#326b56', 0, 0, 0, 1.55, 1.12, 0.67)
          box(ink, 0, 0.56, 0, 1.64, 0.09, 0.75)
        })
        animate.push(t => {
          const hide = Math.max(0, Math.min(1, 3 * sin(t * 0.42) + 0.5))
          place(vendor, s * (1 + hide * 2.5), -0.52, s * half * (hide < 1 ? 1 : -1))
          vendor.mood = hide === 1 ? 'trabaja' : 'habla'
        })
      }
      break
    }
    case 'cortejo': {
      guests()
      for (let i = 0; i < 2; i++) {
        const car = pass('sedan', i + 17)
        const bow = prop(stage, 0, 0, 0, ({ box, ball }) => {
          for (const s of [-1, 1]) box(red, s * 0.26, 0, 0, 0.58, 0.19, 0.22, s * 0.35)
          ball(cream, 0, 0, 0, 0.15)
        })
        let next = i
        animate.push(t => {
          bow.visible = traffic.cars.includes(car) && near(car, origin) < 55
          if (!bow.visible) return
          bow.position.set(car.x - origin.x, 1.42, car.z - origin.z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -heading)
          bow.rotation.y = car.heading - heading
          if (t > next) { traffic.honk(car); next = t + 6 }
        })
      }
      break
    }
    case 'marcha': {
      for (const s of [-1, 1]) {
        const protester = person(s * 1.2, 'festeja', s > 0 ? red : ink)
        const sign = prop(protester.root, 0, 0, 0, ({ box }) => {
          box('#875522', 0, 0.4, 0, 0.036, 1.35, 0.04)
          box(gold, 0, 0.94, 0, 1.13, 0.56, 0.05)
          box(ink, 0, 0.94, 0, 0.74, 0.08, 0.065)
          for (const i of [-1, 1]) box(ink, 0.29, 0.94 + i * 0.085, 0, 0.28, 0.08, 0.066, -i * 0.76)
        })
        held(protester, sign)
      }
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
      pass('flete', 23)
      const a = person(-1.2, 'camina', '#da7722'), b = person(1.2, 'camina', '#da7722')
      const sofa = prop(stage, 0, 0.76, 0, ({ box }) => {
        box('#297575', 0, 0, 0, 2, 0.32, 0.77)
        box('#235f63', 0, 0.33, -0.34, 2, 0.59, 0.18)
        for (const s of [-1, 1]) {
          box('#48928a', s * 0.43, 0.2, 0.08, 0.84, 0.16, 0.58)
          box('#235f63', s * 0.94, 0.21, 0, 0.18, 0.46, 0.76)
        }
      })
      animate.push(t => {
        sofa.position.x = 2.75 * sin(t * 0.56)
        sofa.rotation.z = 0.06 * sin(t * 4)
        place(a, sofa.position.x - 1.22, 0, half)
        place(b, sofa.position.x + 1.22, 0, -half)
      })
      break
    }
    case 'bondi': {
      const bus = traffic.hail('bondi', origin)
      cleanup.push(() => traffic.dismiss(bus))
      for (let i = 0; i < 3; i++) {
        const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(1), new THREE.MeshBasicMaterial({ color: '#9b9a94', transparent: true, depthWrite: false }))
        stage.add(puff)
        animate.push(t => {
          puff.visible = bus.state === 'listo'
          const rise = (t * 0.54 + i / 3) % 1
          puff.position.set(bus.x - origin.x - 4.6 * sin(bus.heading), 1.6 + 3 * rise, bus.z - origin.z - 4.6 * cos(bus.heading)).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -heading)
          puff.scale.setScalar(0.18 + 0.52 * rise)
          puff.material.opacity = 0.72 * (1 - rise)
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
    case 'entrevista': interview(false); break
    case 'garage': {
      const owner = person(0, 'habla', '#b43e21')
      prop(stage, 0, 1.1, -0.81, ({ box }) => {
        for (let i = -5; i <= 5; i++) box('#655f58', 0, i * 0.2, 0, 2.75, 0.19, 0.1)
        box(cream, 0, 0.22, 0.07, 0.7, 0.7, 0.04)
        for (let i = -1; i <= 1; i++) box(ink, 0, 0.22 + i * 0.17, 0.1, 0.28, 0.045, 0.04)
        box(ink, -0.14, 0.22, 0.1, 0.045, 0.38, 0.04)
        box(red, 0, 0.22, 0.13, 0.8, 0.08, 0.04, 0.78)
      })
      animate.push(t => {
        owner.heading = Math.atan2(player.pos.x - owner.x, player.pos.z - owner.z)
        owner.mood = sin(2 * t) > 0 ? 'guardia' : 'habla'
      })
      break
    }
    case 'despedida': {
      const groom = person(0, 'aplaude', '#fa5386')
      wearHat(groom, gold)
      for (const s of [-1, 1]) person(s * 1.45, 'aplaude', ink, -s * half)
      camera(-3, half)
      confetti()
      break
    }
    case 'coleccionista': {
      const a = person(0, 'trabaja', '#754634')
      const glass = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.023, 6, 18), new THREE.MeshStandardMaterial({ color: gold }))
      a.root.add(glass)
      prop(glass, 0, -0.22, 0, ({ rod }) => rod(ink, 0, 0, 0, 0.026, 0.22))
      animate.push(t => {
        place(a, 1.24 * sin(t * 0.65), walk - 0.46)
        glass.position.set(-0.23, 0.92 + 0.1 * sin(3 * t), 0.67)
      })
      break
    }
    case 'copa': {
      const captain = person(0, 'festeja', sky)
      held(captain, trophy(captain.root))
      flag(-2.2, sky)
      person(2, 'aplaude', cream, -half)
      confetti()
      break
    }
  }

  let time = 0
  function dispose(root: THREE.Object3D) {
    root.traverse(o => {
      if (o instanceof THREE.Mesh) { o.geometry.dispose(); o.material.dispose() }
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
      for (const a of actors) { dispose(a.root); crowd.remove(a) }
      dispose(stage)
      stage.removeFromParent()
    },
  }
}
