import * as THREE from 'three'
import type { City } from '../city/city'
import type { Frame, Vec2 } from '../core/types'
import { attachment } from '../people/cartera'
import { Person } from '../people/person'
import type { Crowd, Gesture, Npc, Player } from '../people/types'
import { doorstep } from '../play/cuadra'
import type { Cuadra } from '../play/world'
import { type BarrioId, type Save, seeded } from '../rules'
import { Obra } from './obra'
import { CELESTE } from './paleta'
import { choripan } from './parrilla'
import { alMundo, type Sitio } from './sitio'

export interface Progreso { save: Save; here: BarrioId; cuadras: ReadonlyMap<BarrioId, Cuadra> }
type Frente = { origen: Vec2; giro: number }

const COPIA: Partial<Record<Gesture, Npc['mood']>> = {
  dale: 'hincha', adelante: 'pinta', izquierda: 'pinta', derecha: 'pinta', ahi: 'pinta', agacha: 'trabaja',
  festejo: 'festeja', baile: 'festeja', racha: 'festeja', latigazo: 'trapazo', reves: 'trapazo',
  mate: 'toma', celular: 'revisaCelu', bronca: 'guardia', charla: 'habla',
}

function enMano(npc: Npc, objeto: THREE.Mesh) {
  objeto.visible = false
  if (!(npc instanceof Person) || !npc.playing.track?.hands.length || npc.fade < 0.5) return
  objeto.visible = true
  const mano = attachment(npc.playing, 'hands')
  objeto.position.setFromMatrixPosition(mano).multiplyScalar(npc.tall)
  objeto.position.x *= npc.wide
  objeto.position.z *= npc.wide
}

export class Gente {
  private puestos: Frente[] = []
  private ayudante: Npc | null = null
  private calle = 0
  private gesto: Gesture | null = null
  private inicio = 0
  private intentos = 0
  private saludo = false
  private cinco = false
  private parrilla = 0
  private fila: Npc[] = []
  private pedido: THREE.Mesh
  private trapo: THREE.Mesh

  constructor(private city: City, private crowd: Crowd, private player: Player, material: THREE.Material) {
    const o = new Obra()
    choripan(o, 0, 0, 0, 0, seeded(17))
    this.pedido = new THREE.Mesh(o.solido.geometria('liso'), material)
    const tela = new Obra().caja(0.18, 0.36, 0.014, 'tela', CELESTE, [0, -0.16, 0, 0, -0.15])
    this.trapo = new THREE.Mesh(tela.solido.geometria('liso'), material)
  }

  contratar({ save, here, cuadras }: Progreso, sitio: Sitio) {
    this.puestos = []
    for (const id of save.ayudantes) {
      const c = cuadras.get(id)
      if (!c || !save.owned.includes(id)) continue
      if (id === here) {
        this.puestos.push({ origen: alMundo(sitio, sitio.centro.silla ?? 0, 1.55), giro: sitio.giro + Math.PI })
        continue
      }
      const p = doorstep(this.city, c)
      const { t, side } = this.city.onEdge(c.edge, p.x, p.z)
      const origen = this.city.pointOn(c.edge, t, Math.sign(side) * (c.edge.road / 2 + 0.52))
      this.puestos.push({ origen, giro: Math.atan2(c.edge.dz * side, -c.edge.dx * side) })
    }
    if (this.ayudante) this.crowd.remove(this.ayudante)
    this.ayudante = null
  }

  atender(frente: Frente | null) {
    this.pedido.removeFromParent()
    for (const npc of this.fila) this.crowd.remove(npc)
    this.fila = []
    if (!frente) return
    this.parrilla = frente.giro + Math.PI
    for (const x of [-0.45, 0.45, 1.25]) {
      const p = alMundo(frente, x, 1.13)
      const npc = this.crowd.spawn('peaton', p.x, p.z)
      if (Math.hypot(npc.x - p.x, npc.z - p.z) > 0.55 || this.fila.some((a) => Math.hypot(a.x - npc.x, a.z - npc.z) < 0.63)) {
        this.crowd.remove(npc)
        break
      }
      npc.heading = frente.giro + (x < 0 ? Math.PI : -Math.PI / 2)
      this.fila.push(npc)
    }
    this.pedido.visible = false
    this.fila[0]?.root.add(this.pedido)
  }

  private imitar(a: Npc, f: Frame) {
    const p = this.player
    const dx = p.pos.x - a.x, dz = p.pos.z - a.z
    const d = Math.hypot(dx, dz)
    if (d > 4) this.saludo = false
    const cerca = d < 9 && !p.sitting && p.mode !== 'manejar'
    const giro = cerca ? Math.atan2(dx, dz) : this.calle + 0.65 * Math.sin(f.t * 1.4)
    if (a instanceof Person) a.turnTo(giro, 12, f.dt)
    if (cerca && !this.saludo && Math.abs(d - (this.cinco ? 1 : 0.93)) < 0.09 && p.mode === 'libre' && p.speed < 0.2 && !p.currentGesture &&
        Math.cos(p.heading - giro) < -0.85 && Math.cos(a.heading - giro) > 0.95) {
      p.heading = giro + Math.PI
      p.gesture(this.cinco ? 'chocaCinco' : 'saludoMano')
      this.cinco = !this.cinco
      this.saludo = true
    }
    const g = cerca ? p.currentGesture : null
    if (g !== this.gesto) {
      this.gesto = g
      this.inicio = f.t
      if (g && COPIA[g]) this.intentos++
    }
    const saludo = d < 1.5 && (g === 'saludoMano' || g === 'chocaCinco')
    const copia = g && COPIA[g]
    let humor: Npc['mood'] = 'habla'
    const tiempo = f.t - this.inicio
    if (saludo) {
      humor = g === 'saludoMano' ? 'apreton' : g
    } else if (copia && tiempo >= 0.24) {
      humor = this.intentos % 5 === 0 && tiempo < 0.89
        ? copia === 'festeja' ? 'guardia' : 'festeja'
        : copia
    }
    if (a.mood !== humor) a.mood = humor
    if (saludo || humor === 'toma' || humor === 'revisaCelu') this.trapo.visible = false
    else enMano(a, this.trapo)
  }

  update(f: Frame) {
    const cerca = (p: Vec2) => f.altitude < 85 && Math.hypot(p.x - f.focus.x, p.z - f.focus.z) < 65
    if (this.ayudante && !cerca(this.ayudante)) {
      this.crowd.remove(this.ayudante)
      this.ayudante = null
    }
    if (!this.ayudante) {
      const sitio = this.puestos.find((s) => cerca(s.origen))
      if (sitio) {
        const a = this.ayudante = this.crowd.spawn('peaton', sitio.origen.x, sitio.origen.z)
        this.saludo = false
        this.gesto = null
        this.calle = a.heading = sitio.giro
        a.mood = 'habla'
        a.root.add(this.trapo)
      }
    }
    if (this.ayudante) this.imitar(this.ayudante, f)
    const [cocinero, cliente] = this.fila
    if (!cocinero || !cerca(cocinero)) { this.pedido.visible = false; return }
    const t = f.t % 8
    const servir = cliente && t > 3 && t < 6
    cocinero.mood = servir ? 'habla' : 'trabaja'
    const giro = servir ? Math.atan2(cliente.x - cocinero.x, cliente.z - cocinero.z) : this.parrilla
    if (cocinero instanceof Person) cocinero.turnTo(giro, 9, f.dt)
    if (cliente) cliente.mood = t > 4 ? 'habla' : 'quieto'
    const mano = t < 5 ? cocinero : cliente
    if (mano && t > 3.4 && t < 7.5) {
      if (this.pedido.parent !== mano.root) mano.root.add(this.pedido)
      enMano(mano, this.pedido)
    } else this.pedido.visible = false
  }
}
