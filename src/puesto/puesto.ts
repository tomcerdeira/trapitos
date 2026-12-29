import * as THREE from 'three'
import type { Box } from '../cars/types'
import type { City, Edge } from '../city/city'
import type { Slot } from '../city/slots'
import type { Frame, Glow, System, Vec2 } from '../core/types'
import { U } from '../core/uniforms'
import { type P3, pintura } from '../city/hitos/kit'
import type { Crowd, Player } from '../people/types'
import { rankOf, seeded } from '../rules'
import { hacerChori } from './chori'
import { CONOS, hacerConos } from './conos'
import { Gente, type Progreso } from './gente'
import { cartel, refugio, rincon } from './rincon'
import { Humo } from './humo'
import { crearLamina } from './lamina'
import { Obra, lamina } from './obra'
import { ACERO, CRUDO, GOMA } from './paleta'
import { hacerParlante } from './parlante'
import type { Fogon } from './parrilla'
import { Perro } from './perro/perro'
import { Pista } from './pista'
import { ARRIMO, type Sitio, alMundo, resolver } from './sitio'

export interface Niveles { conos: 0 | 1 | 2 | 3; parlante: 0 | 1 | 2 | 3; chori: 0 | 1 | 2 | 3; perro: 0 | 1 }
export interface Puesto extends System {
  set(edge: Edge, at: Vec2, levels: Niveles, slots: readonly Slot[], progreso: Progreso): void
  chairAt(): (Vec2 & { heading: number; y: number }) | null
  boxes(x: number, z: number, r: number): Box[]
  glows(): Glow[]
  readonly grill: Vec2 | null
  readonly speaker: Vec2 | null
  readonly levels: Readonly<Niveles>
  bark(): void
  dogAt(): Vec2 | null
  readonly dog: Perro
  readonly fire: Fogon | null
  readonly cones: Vec2[]
  readonly quiet: boolean
  group(what: 'chori' | 'parlante'): THREE.Group | null
  make(what: string, build: (o: Obra) => void): THREE.Group
  cook(on: boolean): void
  tune(on: boolean): void
}
type Armado = 'conos' | 'parlante' | 'chori'
const ARMADOS: readonly Armado[] = ['conos', 'parlante', 'chori']
const VEREDA = 0.15
const CENTRO = 0.42 - ARRIMO
const SALTO = 0.85
const ARDOR = 5.5
const AGUA = pintura('#2c4a55', 0.04)
const LANAS = ['#6d3f3a', '#3f4d57', '#b6a88c'].map((c) => pintura(c, 1))
const BALANCEADO = ['#7a5230', '#8f6338', '#6a4326'].map((c) => pintura(c, 0.9))

function frazada(o: Obra) {
  const [N, M] = [10, 22]
  const punto = (i: number, j: number): P3 => {
    const [u, v] = [(j / M) * 2 - 1, 1 - (i / N) * 2]
    const orilla = Math.max(Math.abs(u), Math.abs(v)) ** 6
    const caida = Math.max(Math.abs(u), Math.abs(v)) > 0.99 ? 0 : 1
    return [u * 0.43 + 0.02 * Math.sin(v * 5) * orilla, 0.0155 + caida * orilla * (0.02 + 0.018 * Math.sin(u * 9 + v * 4) + 0.012 * Math.sin(v * 13)), 0.42 + v * 0.245 + 0.018 * Math.sin(u * 6 + 1) * orilla]
  }
  const franja = (a: number, b: number) => lamina(Array.from({ length: N + 1 }, (_, i) => Array.from({ length: b - a + 1 }, (__, j) => punto(i, a + j))))
  for (const [a, b, p] of [[0, 2, 1], [2, 3, 2], [3, 5, 1], [5, 17, 0], [17, 19, 1], [19, 20, 2], [20, 22, 1]] as const) o.pieza(franja(a, b), 'tela', LANAS[p])
}
function plato(o: Obra, x: number, z: number) {
  o.torno([[0.07, 0.001], [0.098, 0], [0.099, 0.008], [0.093, 0.011]], 16, 'liso', GOMA, [x, 0, z])
  o.torno([[0.094, 0.009], [0.084, 0.046], [0.086, 0.053], [0.081, 0.055], [0.076, 0.05], [0.066, 0.018], [0, 0.015]], 16, 'liso', ACERO, [x, 0, z])
}

const BULTOS: Record<Armado, readonly (readonly (readonly [number, number])[])[]> = {
  chori: [[], [[-0.22, 0.28], [0.3, 0.28], [0.85, 0.24]], [[-0.75, 0.4], [0, 0.4], [0.65, 0.4], [1.12, 0.28]], [[-0.85, 0.45], [0, 0.45], [0.85, 0.45], [1.6, 0.25]]],
  parlante: [[], [[0, 0.24]], [[-0.32, 0.27], [0.38, 0.36]], [[-0.63, 0.32], [0, 0.32], [0.63, 0.32]]],
  conos: [[], [], [[0.6, 0.24]], [[-1.28, 0.2], [-0.6, 0.28], [-0.02, 0.28], [0.6, 0.24], [1.25, 0.29]]],
}

interface Pieza { grupo: THREE.Group; pista: Pista | null; fogon: Fogon | null; salto: number }

class PuestoImpl implements Puesto {
  readonly root = new THREE.Group()
  private lamina = crearLamina()
  private luz = new THREE.MeshBasicMaterial({ vertexColors: true })
  private brasa = new THREE.MeshBasicMaterial({ vertexColors: true })
  private haz = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
  private humo = new Humo(this.luz)
  private perro = new Perro(this.lamina)
  private entera: THREE.BufferGeometry | null = null
  private hechos = new Map<string, THREE.Group>()
  quiet = false
  private cucha = this.armarCucha()
  private piezas = new Map<Armado, Pieza>()
  private pendientes = new Map<Armado, boolean>()
  private sitio: Sitio | null = null
  private clave = ''
  private niveles: Niveles = { conos: 0, parlante: 0, chori: 0, perro: 0 }
  private cajas: Box[] = []
  private t = 0

  private gente: Gente
  private asiento: THREE.Mesh | null = null
  private sombra = false
  private techo = this.mallas(refugio())
  private cartel: ReturnType<typeof cartel> | null = null
  private decoracion = ''

  constructor(private city: City, crowd: Crowd, player: Player) {
    this.gente = new Gente(crowd, player, this.lamina)
    this.luz.color.setScalar(ARDOR)
    this.perro.malla.visible = false
    this.root.add(this.humo.humo, this.humo.chispas, this.muestra(), this.cucha, this.perro.malla)
  }
  /** One hidden part per material and mesh type: the setup compiles everything before playing. */
  private muestra(): THREE.Group {
    const o = new Obra()
    o.caja(0.1, 0.1, 0.1, 'liso', { c: new THREE.Color(1, 1, 1), r: 1, m: 0, g: null }, [0, 0, 0]).arde(new THREE.PlaneGeometry(0.1, 0.1), { c: new THREE.Color(1, 1, 1), r: 1, m: 0, g: null })
    const g = this.mallas(o)
    g.add(new THREE.Mesh(o.fuego.geometria('liso'), this.luz), new THREE.Mesh(o.fuego.geometria('liso'), this.haz))
    g.visible = false
    return g
  }
  private mallas(o: Obra): THREE.Group {
    const g = new THREE.Group()
    const solido = new THREE.Mesh(o.solido.geometria('liso'), this.lamina)
    solido.castShadow = solido.receiveShadow = true
    g.add(solido)
    if (o.fuego.vertices) g.add(new THREE.Mesh(o.fuego.geometria('liso'), this.brasa))
    return g
  }

  private armarCucha(): THREE.Group {
    const o = new Obra()
    o.caja(1.02, 0.008, 0.6, 'carton', CRUDO, [0, 0.004, 0.42, 0.04]).caja(0.5, 0.006, 0.5, 'carton', CRUDO, [-0.2, 0.011, 0.42, -0.2])
    frazada(o)
    plato(o, 0.6, 0.6); plato(o, 0.62, 0.36)
    o.torno([[0.074, 0.04], [0, 0.0401]], 16, 'liso', AGUA, [0.6, 0, 0.6])
    const r = seeded(21)
    for (let i = 0; i < 34; i++) { const [a, q] = [r() * 6.28, Math.sqrt(r()) * 0.056]; o.bola(0.0085, 'liso', BALANCEADO[i % 3], [0.62 + Math.cos(a) * q, 0.024 + r() * 0.012, 0.36 + Math.sin(a) * q], 0.7, 4) }
    const g = this.mallas(o)
    g.visible = false
    return g
  }

  bark() { if (this.dogAt()) this.perro.ladrar() }
  dogAt(): Vec2 | null {
    const x = this.sitio?.centro.perro
    return this.niveles.perro && this.sitio && typeof x === 'number' ? alMundo(this.sitio, x, CENTRO) : null
  }
  private acomodarPerro(salta: boolean) {
    const p = this.dogAt()
    this.cucha.visible = this.perro.malla.visible = p !== null
    if (!p) return
    const s = this.sitio!
    const haciaMas = s.centro.perro! < 0
    this.perro.malla.position.set(p.x, VEREDA + 0.012, p.z)
    this.perro.malla.rotation.y = s.giro + (haciaMas ? 1 : -1) * Math.PI / 2
    this.cucha.position.set(p.x, VEREDA, p.z).sub(new THREE.Vector3(Math.sin(s.giro), 0, Math.cos(s.giro)).multiplyScalar(0.42))
    this.cucha.rotation.y = s.giro
    if (salta) { this.humo.golpe(p.x, VEREDA, p.z, 0.5); this.perro.ladrar() }
  }

  get grill(): Vec2 | null {
    const c = this.sitio?.centro.chori
    return this.niveles.chori && this.sitio && typeof c === 'number' ? alMundo(this.sitio, c, CENTRO) : null
  }

  get speaker(): Vec2 | null {
    const x = this.sitio?.centro.parlante
    return this.niveles.parlante && this.sitio && typeof x === 'number' ? alMundo(this.sitio, x, CENTRO) : null
  }
  get levels(): Readonly<Niveles> { return this.niveles }
  get dog(): Perro { return this.perro }
  get fire(): Fogon | null { return this.piezas.get('chori')?.fogon ?? null }
  get cones(): Vec2[] { const s = this.sitio; return s ? s.conos.slice(0, CONOS[this.niveles.conos]).map((x) => alMundo(s, x, 0.24)) : [] }
  group(what: 'chori' | 'parlante'): THREE.Group | null { return this.piezas.get(what)?.grupo ?? null }
  make(what: string, build: (o: Obra) => void): THREE.Group {
    const o = new Obra()
    const made = this.hechos.get(what) ?? (build(o), this.mallas(o))
    this.hechos.set(what, made)
    return made.clone()
  }
  tune(on: boolean) { this.quiet = on }
  cook(on: boolean) {
    const solido = this.piezas.get('chori')?.grupo.children[0] as THREE.Mesh | undefined
    if (solido && on !== !!this.entera) {
      const antes = solido.geometry
      if (this.entera) { solido.geometry = this.entera; this.entera = null; antes.dispose() }
      else { const o = new Obra('chorizo'); hacerChori(o, this.niveles.chori); solido.geometry = o.solido.geometria('liso'); this.entera = antes }
    }
    this.servir(!on)
  }
  private servir(on: boolean) {
    const s = this.sitio
    this.gente.atender(on && s && this.niveles.chori && s.centro.chori !== null ? { origen: alMundo(s, s.centro.chori, 0), giro: s.giro } : null)
  }

  chairAt() {
    const s = this.sitio
    if (!s || !this.asiento || s.centro.silla === null) return null
    return { ...alMundo(s, s.centro.silla, CENTRO), heading: s.giro + Math.PI, y: VEREDA + 0.44 }
  }

  private decorar(progreso: Progreso, mudanza: boolean) {
    const { save, here } = progreso
    const clave = [here, rankOf(save.total), ...save.owned].join()
    if (!mudanza && this.decoracion === clave) return
    this.sombra = save.total >= 900_000
    this.decoracion = clave
    this.cartel?.dispose()
    this.cartel = null
    if (this.asiento) {
      this.asiento.removeFromParent()
      this.asiento.geometry.dispose()
      this.asiento = null
    }
    const s = this.sitio!
    if (s.centro.silla === null || !save.owned.includes(here)) return
    const p = alMundo(s, s.centro.silla, CENTRO)
    const grupo = this.asiento = new THREE.Mesh(rincon(save).solido.geometria('liso'), this.lamina)
    grupo.castShadow = grupo.receiveShadow = true
    this.cartel = cartel(save.total, here)
    grupo.add(this.cartel.cara, this.cartel.dorso, this.techo)
    grupo.rotation.y = s.giro
    grupo.position.set(p.x, VEREDA, p.z)
    this.root.add(grupo)
  }

  set(edge: Edge, at: Vec2, levels: Niveles, slots: readonly Slot[], progreso: Progreso) {
    const clave = `${edge.id}:${at.x.toFixed(1)}:${at.z.toFixed(1)}`
    const mudanza = clave !== this.clave
    if (mudanza) { this.sitio = resolver(this.city, edge, at, slots); this.clave = clave }
    this.decorar(progreso, mudanza)
    const antes = this.niveles
    this.niveles = { ...levels }
    for (const c of ARMADOS) {
      if (mudanza) this.quitar(c)
      if (mudanza || antes[c] !== levels[c]) this.pendientes.set(c, !mudanza && levels[c] > antes[c])
    }
    if (mudanza || antes.perro !== levels.perro) this.acomodarPerro(!mudanza && levels.perro > antes.perro)
    this.cajas = this.medir()
    if (mudanza || antes.chori !== levels.chori) this.servir(true)
  }
  private quitar(c: Armado) {
    const p = this.piezas.get(c)
    if (!p) return
    if (c === 'chori') { this.entera?.dispose(); this.entera = null }
    p.grupo.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose() })
    this.root.remove(p.grupo)
    this.piezas.delete(c)
  }
  private armarPendiente() {
    for (const [c, salta] of this.pendientes) {
      this.pendientes.delete(c)
      this.poner(c, this.niveles[c], salta)
      return
    }
  }
  private poner(c: Armado, nivel: number, salta: boolean) {
    this.quitar(c)
    const s = this.sitio!
    const x = c === 'conos' ? 0 : s.centro[c]
    if (!nivel || x === null) return
    const o = new Obra()
    const fogon = c === 'chori' ? hacerChori(o, nivel) : null
    const sonido = c === 'parlante' ? hacerParlante(o, nivel) : null
    if (c === 'conos') hacerConos(o, nivel, s)
    const grupo = this.mallas(o)
    const pista = sonido && new Pista(sonido, this.lamina, this.luz, this.haz)
    if (pista) grupo.add(pista.grupo)
    const p = alMundo(s, x, c === 'conos' ? 0 : -ARRIMO)
    grupo.position.set(p.x, VEREDA, p.z)
    grupo.rotation.y = s.giro
    this.root.add(grupo)
    this.piezas.set(c, { grupo, pista, fogon, salto: salta ? 0 : SALTO })
    if (salta) for (const cx of c === 'conos' ? s.conos.slice(0, 4) : [-0.6, 0.6]) { const q = alMundo(s, x + cx, 0.4); this.humo.golpe(q.x, VEREDA, q.z, 0.5) }
  }

  private medir(): Box[] {
    const s = this.sitio!
    const caja = (x: number, z: number, medio: number, fondo: number): Box => ({ ...alMundo(s, x, z), heading: s.giro, halfWidth: medio, halfLen: fondo })
    const bultos = ARMADOS.flatMap((c) => { const x = s.centro[c]; return x === null ? [] : BULTOS[c][this.niveles[c]].map(([dx, m]) => caja(x + dx, CENTRO, m, 0.3)) })
    if (this.asiento && s.centro.silla !== null) bultos.push(caja(s.centro.silla, CENTRO, 0.82, 0.3))
    return [...bultos, ...s.conos.slice(0, CONOS[this.niveles.conos]).map((x) => caja(x, 0.24, 0.13, 0.13))]
  }
  boxes(x: number, z: number, r: number): Box[] { return this.cajas.filter((b) => Math.hypot(b.x - x, b.z - z) < r + Math.max(b.halfLen, b.halfWidth)) }

  glows(): Glow[] {
    const s = this.sitio
    const chori = this.piezas.get('chori')
    const out: Glow[] = []
    if (s && chori?.fogon) {
      const { fogon } = chori
      const x = s.centro.chori!
      const tiembla = 0.85 + 0.1 * Math.sin(this.t * 9.1) + 0.05 * Math.sin(this.t * 23.7)
      out.push({ ...alMundo(s, x + fogon.x, 0.75), radius: 4.2, color: '#ff7a2e', power: 0.8 * tiembla })
      if (U.uPower.value > 0.5) for (const [dx, r, p] of [[], [], [[0, 5.5, 0.7]], [[-0.8, 7, 0.75], [0.8, 7, 0.75]]][this.niveles.chori]) out.push({ ...alMundo(s, x + dx, 0.9), radius: r, color: '#ffc37a', power: p })
    }
    const parlante = this.piezas.get('parlante')
    if (s && parlante?.pista) out.push(...parlante.pista.glows(this.t, (x, z) => alMundo(s, s.centro.parlante! + x, z)))
    return out
  }

  update(f: Frame) {
    this.t = f.t
    this.gente.update(f)
    this.techo.visible = this.sombra || U.uWet.value > 0.12
    this.armarPendiente()
    this.brasa.color.setScalar(ARDOR * (0.86 + 0.09 * Math.sin(f.t * 7.3) + 0.05 * Math.sin(f.t * 19.1)))
    const lejos = !this.sitio || Math.hypot(f.focus.x - this.sitio.origen.x, f.focus.z - this.sitio.origen.z) > 160 || f.altitude > 160
    this.root.visible = !lejos
    if (lejos) return
    for (const p of this.piezas.values()) { this.saltar(p, f.dt); p.pista?.update(f.t) }
    if (this.niveles.perro) this.perro.update(f, f.focus)
    const chori = this.piezas.get('chori')
    const s = this.sitio!
    this.humo.update(f, chori?.fogon ? { ...chori.fogon, ...alMundo(s, s.centro.chori! + chori.fogon.x, chori.fogon.z - ARRIMO), y: VEREDA + chori.fogon.y, u: s.giro } : null)
  }
  private saltar(p: Pieza, dt: number) {
    if (p.salto >= SALTO) return
    p.salto = Math.min(SALTO, p.salto + dt)
    const t = p.salto
    const k = t >= SALTO ? 1 : Math.max(0.02, 1 - Math.exp(-7.5 * t) * Math.cos(13 * t))
    p.grupo.scale.set(1 + (1 - k) * 0.35 * Math.sign(k - 0.5), k, 1 + (1 - k) * 0.35 * Math.sign(k - 0.5))
  }
}

export const createPuesto = (city: City, crowd: Crowd, player: Player): Puesto => new PuestoImpl(city, crowd, player)
