import type * as THREE from 'three'
import type { Npc } from '../people/types'
import type { FocoName } from '../sound/focos'
import type { SfxName } from '../sound/sound'
import type { Escena } from '../sabor'
import { apron, brush, choripan, coffeeCup, drinkingGlass, type flag, type HatKind, magnifier, palette, tongs, tray } from './handProps'
import { cream, gold, ink, red, sky } from './propTools'
import { easel, stall, terrace } from './streetProps'

const half = Math.PI / 2
const { sin, cos } = Math

export interface Tools {
  stage: THREE.Object3D
  animate: ((t: number) => void)[]
  person(x: number, mood: Npc['mood'], shirt: string, yaw?: number, z?: number, woman?: boolean): Npc
  place(a: Npc, x: number, z: number, yaw?: number): void
  sync(a: Npc, seconds?: number, offset?: number): void
  held(a: Npc, item: THREE.Object3D, straight?: boolean): void
  carrying(a: Npc, clip: string): void
  wearHat(a: Npc, kind: HatKind): void
  block(x: number, z: number, halfWidth: number, halfLen: number, top: number): void
  flagBearer(x: number, shirt: string, kind: Parameters<typeof flag>[1]): void
  camera(x: number, yaw: number, tv?: boolean, z?: number): void
  loop(name: FocoName): void
  every(seconds: number, name: SfxName, first?: number): void
  confetti(): void
}

const table = ({ stage, block, person, sync, held }: Tools, x: number, kind: 'cafe' | 'vino', shirts: readonly string[]) => {
  terrace(stage, [x, 0, 0], kind)
  block(x, 0, 1.08, 0.4, 0.8)
  for (const [i, shirt] of shirts.entries()) {
    const s = i ? -1 : 1
    const guest = person(x + 0.86 * s, 'mesa', shirt, -s * half, 0, i > 0)
    sync(guest, 6, i * 0.4)
    held(guest, kind === 'cafe' ? coffeeCup(guest.root) : drinkingGlass(guest.root), true)
  }
}
const waiter = ({ person, held, animate, place }: Tools, z: number, reach: number) => {
  const a = person(0, 'bandeja', cream)
  held(a, tray(a.root), true)
  apron(a.root)
  animate.push((t) => place(a, reach * sin(t * 0.6), z, half * Math.tanh(6 * cos(t * 0.6))))
}
const painter = ({ person, wearHat, held, block }: Tools, x: number, shirt: string) => {
  const a = person(x, 'pinta', shirt)
  wearHat(a, 'pintor')
  easel(a.root)
  block(x, 0.6, 0.4, 0.25, 1.7)
  palette(a.root).position.set(0.115, 1.115, 0.35)
  held(a, brush(a.root))
}
const crowdOf = ({ person, sync }: Tools, mood: Npc['mood'], xs: readonly number[], yaw = 0) => {
  for (const [i, x] of xs.entries()) sync(person(x, mood, [sky, red, cream, gold, ink][i % 5], yaw || (x < 0 ? 0.5 : -0.5), -0.3, i % 2 > 0), 2, i * 0.3)
}

export const SCENES: Record<Escena, (k: Tools) => void> = {
  pintores(k) {
    k.loop('murmullo')
    painter(k, -2.2, cream)
    painter(k, 1.6, sky)
    k.person(0, 'foto', gold, -half, 0, true)
    k.person(3.4, 'habla', '#816146', -half)
  },
  murga(k) {
    k.loop('murga')
    k.every(9, 'aplauso', 3)
    crowdOf(k, 'hincha', [-2.4, -0.8, 0.8, 2.4])
    k.person(4, 'filma', gold, -half)
    k.confetti()
  },
  empanadas(k) {
    k.loop('folclore')
    k.loop('murmullo')
    stall(k.stage, -1.6, 'food')
    k.block(-1.6, 0.46, 0.9, 0.35, 1.1)
    const cook = k.person(-1.7, 'cocina', '#8a3b36')
    k.wearHat(cook, 'cocina')
    k.held(cook, tongs(cook.root))
    for (const x of [0.6, 1.5, 2.4]) {
      const judge = k.person(x, 'come', x > 2 ? gold : x > 1 ? red : sky, 0, 0, x > 1 && x < 2)
      k.sync(judge, 3.8, x * 0.3)
      k.held(judge, choripan(judge.root))
    }
  },
  pena(k) {
    k.loop('folclore')
    k.every(8, 'aplauso', 2)
    for (const s of [-1, 1]) {
      const dancer = k.person(s * 0.7, 'zamba', s < 0 ? '#7d4a34' : red, 0, 0, s > 0)
      if (s < 0) k.wearHat(dancer, 'gaucho')
      k.sync(dancer, 2.4, s * 0.25)
      k.animate.push((t) => k.place(dancer, s * 0.75 * cos(t * 0.7), s * 0.6 * sin(t * 0.7), -s * half + t * 0.7))
    }
    for (const x of [-2.6, 2.6, 3.4]) k.person(x, 'aplaude', x < 0 ? gold : cream, x < 0 ? half : -half)
  },
  antiguedades(k) {
    k.loop('tango')
    k.loop('murmullo')
    for (const x of [-1.8, 1.8]) {
      stall(k.stage, x, 'antiques')
      k.block(x, 0.46, 0.8, 0.33, 1.1)
      k.person(x, 'habla', x < 0 ? '#816146' : ink)
    }
    const buyer = k.person(0, 'lupa', '#6d4a3c')
    k.held(buyer, magnifier(buyer.root))
    k.person(3.7, 'habla', sky, -half, 0, true)
  },
  recorrido(k) {
    k.loop('murmullo')
    k.every(13, 'risas', 5)
    k.person(-2.2, 'habla', ink, half)
    for (const [i, x] of [-0.4, 0.5, 1.4].entries()) k.person(x, 'foto', [sky, gold, red][i], -half, i % 2 ? 0.4 : -0.3, i === 1)
    k.camera(2.8, -half)
  },
  cafe(k) {
    k.loop('murmullo')
    k.every(6.3, 'copas')
    table(k, -2.4, 'cafe', [cream, '#d4558a'])
    table(k, 2.4, 'cafe', [ink, gold])
    waiter(k, 0.8, 2)
  },
  influencer(k) {
    k.every(7, 'risas', 2)
    k.sync(k.person(0, 'festejado', '#d4558a', 0, 0, true), 3)
    k.camera(0.9, Math.PI + 0.5, false, 1.4)
    k.person(-1.3, 'filma', cream, half * 0.9, 0.7)
    for (const x of [-2.8, 2.6]) k.person(x, 'foto', x < 0 ? sky : gold, x < 0 ? half : -half, 0, x > 0)
  },
  autografos(k) {
    k.loop('murmullo')
    k.every(9, 'cantito', 2)
    k.sync(k.person(-1.6, 'habla', red, half), 2)
    crowdOf(k, 'hincha', [-0.4, 0.5, 1.4, 2.3], -half)
    k.flagBearer(3.6, cream, 'club')
    k.camera(-3.2, half, true)
  },
  recital(k) {
    k.loop('fiesta')
    k.every(10, 'aplauso', 3)
    stall(k.stage, 0, 'fans')
    k.block(0, 0.46, 0.8, 0.33, 1.1)
    k.person(0, 'habla', ink)
    crowdOf(k, 'hincha', [-3, -2, 2, 3])
  },
  comitiva(k) {
    k.every(12, 'aplauso', 2)
    for (const s of [-1, 1]) {
      k.person(s * 1.2, 'quieto', '#12141a')
      k.flagBearer(s * 2.6, ink, 'argentina')
    }
    k.person(0, 'aplaude', cream)
    k.camera(4, -half, true)
  },
  regata(k) {
    k.every(11, 'corneta', 2)
    k.every(9, 'aplauso', 5)
    k.flagBearer(-3, sky, 'argentina')
    k.flagBearer(3, cream, 'argentina')
    crowdOf(k, 'aplaude', [-1.4, 0, 1.4])
  },
  brindis(k) {
    k.loop('vals')
    k.every(4.7, 'copas', 1)
    table(k, -2.4, 'vino', [ink, '#4a6078'])
    table(k, 2.4, 'vino', [ink, red])
    waiter(k, 0.8, 2)
  },
  estreno(k) {
    k.loop('murmullo')
    k.every(8, 'aplauso', 1)
    k.sync(k.person(0, 'festejado', '#501426', 0, 0, true), 3)
    k.person(0.9, 'habla', ink)
    k.camera(-1.8, half)
    k.camera(3, -half)
    k.person(-3.2, 'aplaude', gold, half)
  },
  maraton(k) {
    k.every(6, 'aplauso', 1)
    k.every(13, 'corneta', 4)
    for (const [i, shirt] of [red, sky, gold].entries()) {
      const runner = k.person(i, 'camina', shirt, 0, 0, i === 1)
      k.carrying(runner, 'corre')
      k.sync(runner, 0.7, i * 0.3)
      k.animate.push((t) => { const a = t * 0.62 - i * 0.5; k.place(runner, 4.4 * sin(a), 0.35 * cos(a), half * Math.tanh(8 * cos(a))) })
    }
    for (const x of [-2, 0.4, 2.4]) k.person(x, 'aplaude', cream, 0, -0.75, x > 0)
  },
}
