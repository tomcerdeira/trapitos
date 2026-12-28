import * as THREE from 'three'
import type { Frame, System } from '../../core/types'
import { attachment } from '../../people/cartera'
import type { FolkClip } from '../../people/bake'
import { Batch, type Dress, type Dye, type Playing } from '../../people/batch'
import type { FolkName } from '../../people/clips'
import { shade, twins } from '../../people/wardrobe'
import type { Crowd } from '../../people/types'
import { BELLOWS, bandoneonEnd, bellows, coffeeCup, hat } from '../../play/handProps'
import { MOVE, type P3, type Parts, printed, prop, propMaterial, stuff } from '../../play/propTools'
import type { Foco } from '../../sound/focos'
import type { Sound } from '../../sound/sound'
import { Kit, type Pintura } from './kit'
import { conBrillo } from './materiales'


export type Papel = 'vende' | 'compra' | 'mira' | 'mesa' | 'tango' | 'tangoElla' | 'zamba' | 'bombo' | 'guitarra' | 'bandoneon' | 'jinete' | 'peon'
export interface Vestuario {
  torso: Pintura; piernas: Pintura; pelo: Pintura; peinado?: 'corto' | 'rodete' | 'suelto'; mayor?: boolean
  pollera?: Pintura; sombrero?: Pintura; delantal?: Pintura; panuelo?: Pintura; chaleco?: Pintura; poncho?: Pintura; gorro?: Pintura
}
interface Puesta { lugar: THREE.Matrix4; papel: Papel; ropa: Vestuario; muda: THREE.BufferGeometry }

const GUION: Record<Papel, readonly FolkClip[]> = {
  vende: ['habla', 'explica', 'quieto', 'escucha'], compra: ['escucha', 'explica', 'duda', 'quieto'], mira: ['aplaude', 'quieto'], mesa: ['mesa'],
  tango: ['tango'], tangoElla: ['tangoElla'], zamba: ['zamba'], bombo: ['bombo'], guitarra: ['guitarra'], bandoneon: ['fuelleSentado'], jinete: ['monta'], peon: ['quieto', 'escucha'],
}
const RONDA: Partial<Record<Papel, readonly [radio: number, paso: number]>> = { tango: [0.295, Math.PI / 2], tangoElla: [0.295, Math.PI / 2], zamba: [0.75, 0.45] }

const CUPO = 24
const LEJOS: Record<Frame['quality'], number> = { alta: 45, media: 45, baja: 38, minima: 30 }
const NITIDO: Record<Frame['quality'], number> = { alta: 11, media: 7, baja: 4, minima: 3 }
const [SOBRA, CAMBIO, PASE] = [3, 0.35, 0.5]

const porKit = new WeakMap<Kit, Puesta[]>()
const porSitio = new Map<string, Puesta[]>()
const planteles = new Set<Plantel>()

export function convocar(k: Kit, sitio: string): void {
  const lista: Puesta[] = []
  porKit.set(k, lista)
  porSitio.set(sitio, lista)
}
export function citar(k: Kit, papel: Papel, ropa: Vestuario, dibujar: (k: Kit) => void): boolean {
  const lista = porKit.get(k)
  if (!lista) return false
  const [o, x, y, z] = [k.punto(0, 0, 0), k.punto(1, 0, 0), k.punto(0, 1, 0), k.punto(0, 0, 1)]
  const suyo = new Kit()
  dibujar(suyo)
  suyo.bano(new Map(), '#ffb878', () => 0.2)
  lista.push({ lugar: new THREE.Matrix4().makeBasis(x.sub(o), y.sub(o), z.sub(o)).setPosition(o), papel, ropa, muda: suyo.geometria('liso') })
  return true
}
export function presentar(grupo: THREE.Group): () => void {
  planteles.add(new Plantel(grupo, porSitio.get(grupo.name) ?? []))
  return () => {}
}

/** The same grain as the fade of the crowd, so that a figure and its person never share a pixel. */
const GRANO = 'fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))'
const recorte = (s: { fragmentShader: string }, sale: string) => {
  s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `if (vColor.a > 0.001 && vColor.a < 0.999 && ${GRANO} ${sale} vColor.a) discard;\n#include <color_fragment>`)
}
let telaMuda: THREE.Material | null = null
const materialMudo = () => telaMuda ??= conBrillo(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: 1.1 }), 'muda', (s) => recorte(s, '<='))
let telaPrenda: THREE.Material | null = null
function materialPrenda(): THREE.Material {
  if (telaPrenda) return telaPrenda
  const base = propMaterial()
  const m = base.clone()
  m.onBeforeCompile = (s, r) => { base.onBeforeCompile(s, r); recorte(s, '>') }
  m.customProgramCacheKey = () => 'elenco-prendas'
  return telaPrenda = m
}
const tinte = new THREE.Vector4()

class Persona {
  readonly x: number
  readonly z: number
  readonly modelo: FolkName
  readonly talle: number
  readonly ropa: Dress
  private readonly giro: number
  private playing: Playing | null = null
  private turno = 0
  private resta: number
  presencia = 0
  lejos = 0

  constructor(readonly puesta: Puesta, private lugar: THREE.Matrix4, private n: number) {
    const e = lugar.elements
    this.x = e[12]
    this.z = e[14]
    this.giro = Math.atan2(e[8], e[10])
    const { torso, piernas, pelo, peinado = 'corto', mayor, sombrero, gorro, delantal, panuelo, chaleco, poncho, pollera } = puesta.ropa
    // The hood of m18 leaves no room for a hat or a garment on top.
    const liso = !(sombrero || gorro || delantal || panuelo || chaleco || poncho || pollera) && ['compra', 'mira', 'mesa'].includes(puesta.papel)
    this.modelo = peinado !== 'corto' ? (liso ? ELLAS[Math.floor(n * 4 / 3) % 3] : 'f01') : mayor ? 'm14' : liso ? 'm18' : 'm08'
    this.talle = puesta.papel === 'jinete' ? 1 : 0.97 + ((n * 7) % 5) * 0.012
    const color = (p: Pintura, k: number): Dye => [p.c.r, p.c.g, p.c.b, k]
    this.ropa = { shirt: color(torso, 1), pants: color(piernas, 1), hair: color(pelo, 0.75), face: n % 4 }
    this.resta = 2 + ((n * 2.7) % 5)
  }

  acercar(quiere: boolean, dt: number): void {
    this.presencia = Math.min(1, Math.max(0, this.presencia + (quiere ? dt : -dt) / CAMBIO))
  }
  actuar(batch: Batch, dt: number): Playing {
    const guion = GUION[this.puesta.papel]
    const pista = (i: number) => batch.baked.tracks.get(guion[i % guion.length])!
    this.playing ??= { track: pista(this.turno = this.n % guion.length), at: guion.length > 1 ? (this.n * 0.37) % 1 : 0, prev: null, prevAt: 0, mix: 0 }
    const p = this.playing
    p.at += dt / p.track.seconds
    if (p.prev) {
      p.prevAt += dt / p.prev.seconds
      p.mix -= dt / PASE
      if (p.mix <= 0) p.prev = null
    }
    this.resta -= dt
    if (guion.length > 1 && this.resta < 0) {
      this.resta = 4 + ((this.n + this.turno * 3) % 5)
      Object.assign(p, { prev: p.track, prevAt: p.at, mix: 1, track: pista(++this.turno), at: 0 })
    }
    return p
  }
  matriz(out: THREE.Matrix4, origen: THREE.Vector3, t: number): THREE.Matrix4 {
    const ronda = RONDA[this.puesta.papel]
    const [radio, paso] = ronda ?? [0, 0]
    const giro = this.giro + (paso * t) % (Math.PI * 2)
    const [dx, dz] = [Math.sin(this.giro) - Math.sin(giro), Math.cos(this.giro) - Math.cos(giro)]
    return out.makeRotationY(giro).scale(escala.setScalar(this.talle)).setPosition(this.x + dx * radio - origen.x, this.lugar.elements[13], this.z + dz * radio - origen.z)
  }
  vestir(capa: Batch['near'], m: THREE.Matrix4, p: Playing): void { capa.add(m, p, this.ropa, this.presencia) }
}
const escala = new THREE.Vector3()
const ELLAS: readonly FolkName[] = ['f01', 'f08', 'f12']

class Plantel {
  readonly gente: Persona[]
  private readonly mudas: THREE.BatchedMesh
  private focos: readonly Foco[] | null = null
  constructor(readonly grupo: THREE.Group, lista: readonly Puesta[]) {
    grupo.updateMatrixWorld()
    this.gente = lista.map((p, i) => new Persona(p, new THREE.Matrix4().multiplyMatrices(grupo.matrixWorld, p.lugar), i))
    for (const [i, p] of this.gente.entries()) {
      const igual = () => this.gente.some((q, j) => j < i && Math.hypot(q.x - p.x, q.z - p.z) < 15 && twins({ model: p.modelo, dress: p.ropa }, { model: q.modelo, dress: q.ropa }))
      for (let k = 0; k < 3 && igual(); k++) p.ropa.shirt = shade(p.ropa.shirt)
    }
    const suma = (f: (g: THREE.BufferGeometry) => number) => lista.reduce((n, p) => n + f(p.muda), 0)
    this.mudas = new THREE.BatchedMesh(lista.length, suma((g) => g.getAttribute('position').count), suma((g) => g.index!.count), materialMudo())
    this.mudas.sortObjects = false
    this.mudas.castShadow = this.mudas.receiveShadow = true
    for (const [i, p] of lista.entries()) {
      this.mudas.setMatrixAt(this.mudas.addInstance(this.mudas.addGeometry(p.muda)), p.lugar)
      this.mudas.setColorAt(i, tinte.set(1, 1, 1, 0))
    }
    grupo.add(this.mudas)
  }
  mostrar(i: number, presencia: number): void {
    this.mudas.setVisibleAt(i, presencia < 1)
    this.mudas.setColorAt(i, tinte.set(1, 1, 1, presencia))
  }
  sonar(sound: Pick<Sound, 'loop'>): void {
    if (this.focos) return
    const quien = (...papeles: Papel[]) => this.gente.find((p) => papeles.includes(p.puesta.papel))
    const tango = quien('bandoneon'), folclore = quien('bombo', 'guitarra'), charla = quien('mesa', 'vende')
    this.focos = [...(tango ? [sound.loop('tango', tango)] : []), ...(folclore ? [sound.loop('folclore', folclore)] : []), ...(charla ? [sound.loop('murmullo', charla)] : [])]
  }
  cerrar(): void { this.focos?.forEach((f) => f.stop()); this.mudas.dispose() }
}

const { sin, cos, PI, abs, max, min } = Math
const TAU = PI * 2
const mixto = (a: number, b: number, k: number) => a + (b - a) * k
const suave = (x: number, a: number, b: number) => THREE.MathUtils.smoothstep(x, a, b)
/** Measured on the people of the crowd: height, then the radius of the shirt every 30 degrees from the front to the back. */
type Molde = readonly (readonly number[])[]
const EL: Molde = [
  [0.85, 0.131, 0.164, 0.176, 0.187, 0.165, 0.139, 0.131], [0.93, 0.142, 0.16, 0.177, 0.184, 0.168, 0.154, 0.132], [1, 0.16, 0.163, 0.174, 0.187, 0.17, 0.152, 0.129],
  [1.08, 0.15, 0.158, 0.18, 0.181, 0.16, 0.15, 0.13], [1.16, 0.146, 0.158, 0.176, 0.187, 0.168, 0.15, 0.13], [1.24, 0.142, 0.159, 0.177, 0.194, 0.182, 0.155, 0.133],
  [1.32, 0.139, 0.161, 0.185, 0.207, 0.189, 0.164, 0.136], [1.4, 0.125, 0.137, 0.168, 0.213, 0.212, 0.165, 0.135], [1.46, 0.106, 0.112, 0.15, 0.22, 0.21, 0.14, 0.111],
]
const ELLA: Molde = [
  [0.85, 0.1, 0.138, 0.177, 0.18, 0.172, 0.156, 0.122], [0.93, 0.111, 0.117, 0.152, 0.178, 0.183, 0.177, 0.16], [1, 0.105, 0.11, 0.142, 0.161, 0.159, 0.167, 0.146],
  [1.08, 0.104, 0.108, 0.132, 0.149, 0.153, 0.14, 0.125], [1.16, 0.096, 0.103, 0.119, 0.135, 0.142, 0.131, 0.115], [1.24, 0.1, 0.118, 0.151, 0.144, 0.171, 0.151, 0.132],
  [1.32, 0.095, 0.114, 0.152, 0.15, 0.19, 0.154, 0.13], [1.4, 0.07, 0.09, 0.114, 0.165, 0.2, 0.15, 0.12],
]
function contorno(a: number, y: number, sale: number, molde = EL): P3 {
  const i = min(molde.length - 1, max(1, molde.findIndex((q) => q[0] >= y) + (y > molde[molde.length - 1][0] ? molde.length : 0)))
  const [p, q] = [molde[i - 1], molde[i]], t = min(1, max(0, (y - p[0]) / (q[0] - p[0])))
  const giro = abs(Math.atan2(sin(a), cos(a))) / (PI / 6), j = min(5, Math.floor(giro)), k = suave(giro - j, 0, 1)
  const radio = mixto(mixto(p[j + 1], p[j + 2], k), mixto(q[j + 1], q[j + 2], k), t) + sale
  return [sin(a) * radio, y, cos(a) * radio]
}
const TELA = printed('tela', '#ffffff', 0.92)
function delantal(p: Parts, molde: Molde): void {
  const alto = molde === EL ? 1.37 : 1.33
  p.sheet(TELA, (u, v) => { const y = mixto(1.02, alto, v); return contorno(mixto(-1, 1, u) * mixto(1, 0.6, v), y, 0.014, molde) }, 16, 8)
  p.sheet(printed('tela', '#ffffff', 0.92, { move: MOVE.hem }), (u, v) => {
    const [a, cae] = [mixto(-1.6, 1.6, u), 1 - v], [x, , z] = contorno(a, 1.03, 0.017 + 0.045 * cae + 0.006 * sin(u * 26) * cae, molde)
    return [x, 0.52 + v * 0.51, z]
  }, 24, 6)
  p.sheet(TELA, (u, v) => contorno(u * TAU, 1.005 + v * 0.035, 0.019, molde), 28, 1)
  for (const s of [-1, 1]) p.tube(TELA, [contorno(s * 0.56, alto - 0.01, 0.016, molde), ...(molde === EL ? [[s * 0.09, 1.46, 0.1], [s * 0.085, 1.525, 0.005], [s * 0.04, 1.525, -0.08]] : [[s * 0.068, 1.43, 0.045], [s * 0.066, 1.49, -0.025], [s * 0.03, 1.5, -0.085]]) as P3[]], 0.007, undefined, 12, 5)
}
function pollera(p: Parts, ruedo: number, largo: number, caida: number): void {
  const falda = (u: number, v: number): P3 => {
    const a = u * TAU, k = v ** caida, r = 1 + 0.075 * k * sin(a * 11) + 0.02 * k * sin(a * 23 + 1), [x, , z] = contorno(a, 1.02, 0.014, ELLA)
    return [mixto(x, sin(a) * ruedo, k) * r, 1.05 - largo * v, mixto(z, cos(a) * ruedo + 0.03, k) * r]
  }
  p.sheet(printed('tela', '#ffffff', 0.9, { move: MOVE.hem }), falda, 88, 12)
  for (const v of [0.86, 0.92]) p.sheet(TELA, (u, w) => { const [x, y, z] = falda(u, v + w * 0.018); return [x * 1.012, y, z * 1.012] }, 88, 1)
  p.sheet(TELA, (u, v) => contorno(u * TAU, 1.02 + v * 0.05, 0.018, ELLA), 28, 1)
}
const HECHAS = {
  delantal: (p: Parts) => delantal(p, EL),
  delantalElla: (p: Parts) => delantal(p, ELLA),
  chaleco(p: Parts) {
    const sisa = (y: number) => mixto(PI / 2, 0.72, suave(y, 1.1, 1.34)), abre = (y: number) => 0.05 + 0.42 * suave(y, 1.12, 1.42)
    for (const s of [-1, 1]) {
      p.sheet(TELA, (u, v) => { const y = mixto(0.93 + 0.03 * u, 1.44, v); return contorno(s * mixto(abre(y), sisa(y), u), y, 0.013) }, 8, 12)
      const [delante, detras] = [(u: number) => contorno(s * mixto(abre(1.44), sisa(1.44), u), 1.44, 0.013), (u: number) => contorno(PI - s * mixto(0.3, 0.72, u), 1.45, 0.013)]
      p.sheet(TELA, (u, v) => { const [f, e] = [delante(u), detras(u)]; return [mixto(f[0], e[0], v) + s * 0.012 * sin(v * PI), mixto(f[1], e[1], v) + (0.085 - 0.022 * u) * sin(v * PI) ** 0.8, mixto(f[2], e[2], v)] }, 4, 10)
    }
    p.sheet(TELA, (u, v) => { const y = mixto(0.93, 1.45 + 0.045 * sin(u * PI), v); return contorno(PI + mixto(-1, 1, u) * sisa(y), y, 0.013) }, 16, 12)
    for (let i = 0; i < 4; i++) p.ball(stuff('#d8c9a0', 0.4, 0.5), 0.008, 0.008, 0.004, contorno(0.09, 0.97 + i * 0.055, 0.02), 8)
  },
  panuelo(p: Parts) {
    p.sheet(TELA, (u, v) => { const a = u * TAU, b = v * TAU, r = 0.083 + 0.014 * cos(b) + 0.004 * sin(a * 7); return [sin(a) * r, 1.505 - 0.042 * cos(a) + 0.026 * sin(b), 0.012 + cos(a) * (r + 0.012)] }, 26, 7)
    p.ball(TELA, 0.02, 0.016, 0.014, [0, 1.452, 0.125], 8)
    for (const s of [-1, 1]) p.sheet(TELA, (u, v) => [s * (0.008 + v * 0.045) + (u - 0.5) * (0.015 + 0.05 * v), 1.452 - v * 0.115 + 0.02 * abs(u - 0.5), mixto(0.13, 0.168, min(1, v * 1.6)) + 0.006 * sin(u * 9)], 4, 5)
  },
  poncho(p: Parts) {
    const largo = (v: number) => v ** 1.15
    p.sheet(TELA, (u, v) => {
      const a = u * TAU, k = largo(v), hombro = 1 - (1 - min(1, k * 2.3)) ** 2.2
      const pliegue = 1 + 0.05 * sin(a * 7 + 0.6) * k + 0.025 * sin(a * 13) * k
      return [sin(a) * (0.08 + (0.17 + 0.14 * k) * hombro) * pliegue, 1.51 - 0.62 * k - 0.05 * abs(cos(a)) * k, 0.005 + cos(a) * (0.082 + (0.115 + 0.13 * k) * hombro) * pliegue]
    }, 48, 16)
    p.sheet(stuff('#e6d9bf', 0.95), (u, v) => { const a = u * TAU, r = 0.083 + 0.012 * sin(v * PI); return [sin(a) * r, 1.495 + v * 0.03, 0.005 + cos(a) * r] }, 24, 2)
  },
  pollera: (p: Parts) => pollera(p, 0.4, 0.87, 0.6),
  polleraCorta: (p: Parts) => pollera(p, 0.29, 0.64, 0.9),
  panuelito(p: Parts) {
    p.sheet(printed('tela', '#f4f1ea', 0.9, { move: MOVE.hem }), (u, v) => { const x = (u - 0.5) * (0.03 + 0.26 * v); return [x, 0.03 - v * 0.3 + 0.07 * abs(u - 0.5) * v, 0.03 * sin(u * 12 + v * 2) * v] }, 14, 8)
  },
  maza(p: Parts) { p.bar(stuff('#a87d4c', 0.7), [0, -0.05, 0], [0, 0.25, 0], 0.009, 0.007, 8).ball(stuff('#d8c8a6', 0.9), 0.024, 0.024, 0.024, [0, 0.262, 0], 12) },
}
const PRESTADAS = {
  taza: coffeeCup, fuelle: bellows, tapa: (g: THREE.Object3D) => bandoneonEnd(g, 1), tapaOtra: (g: THREE.Object3D) => bandoneonEnd(g, -1),
  fedora: (g: THREE.Object3D) => hat(g, 'tango'), gaucho: (g: THREE.Object3D) => hat(g, 'gaucho'), boina: (g: THREE.Object3D) => hat(g, 'pintor'), cocina: (g: THREE.Object3D) => hat(g, 'cocina'),
}
type Prenda = keyof typeof HECHAS | keyof typeof PRESTADAS
const PIEZAS = 110

/** Each garment stays in the cache of `prop`, so a second pass costs nothing. */
function* coser(): Generator<readonly [string, THREE.BufferGeometry]> {
  const suelto = new THREE.Group()
  for (const [nombre, corta] of Object.entries(HECHAS)) yield [nombre, prop(suelto, `elenco-${nombre}`, corta, { detail: 0.8 }).geometry]
  for (const [nombre, trae] of Object.entries(PRESTADAS)) yield [nombre, trae(suelto).geometry]
}
class Guardarropa {
  readonly mesh: THREE.BatchedMesh
  private readonly formas = new Map<Prenda, number>()
  private n = 0
  constructor() {
    const formas = [...coser()]
    const suma = (f: (g: THREE.BufferGeometry) => number) => formas.reduce((n, [, g]) => n + f(g), 0)
    this.mesh = new THREE.BatchedMesh(PIEZAS, suma((g) => g.getAttribute('position').count), suma((g) => g.index!.count), materialPrenda())
    this.mesh.sortObjects = this.mesh.perObjectFrustumCulled = this.mesh.frustumCulled = false
    this.mesh.castShadow = this.mesh.receiveShadow = true
    for (const [nombre, g] of formas) this.formas.set(nombre as Prenda, this.mesh.addGeometry(g))
    for (let i = 0; i < PIEZAS; i++) this.mesh.setVisibleAt(this.mesh.addInstance(0), false)
  }
  poner(prenda: Prenda, m: THREE.Matrix4, presencia: number, color?: THREE.Color): void {
    if (this.n >= PIEZAS) return
    const i = this.n++
    this.mesh.setGeometryIdAt(i, this.formas.get(prenda)!).setMatrixAt(i, m).setVisibleAt(i, true)
    this.mesh.setColorAt(i, color ? tinte.set(color.r, color.g, color.b, presencia) : tinte.set(1, 1, 1, presencia))
  }
  cerrar(): void {
    for (let i = this.n; i < PIEZAS && this.mesh.getVisibleAt(i); i++) this.mesh.setVisibleAt(i, false)
    this.mesh.visible = this.n > 0
    this.n = 0
  }
}

const PUNO = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, -1, 0)).multiply(new THREE.Matrix4().makeRotationX(-0.2))
const [pieza, mano, pecho] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()]
const FIELTRO = { fedora: new THREE.Color('#24262d'), boina: new THREE.Color('#6f2430') }
const tono = new THREE.Color()
const tenir = (c: THREE.Color, b: THREE.Color) => tono.setRGB(c.r / b.r, c.g / b.g, c.b / b.b)

function equipar(g: Guardarropa, p: Persona, m: THREE.Matrix4, playing: Playing, reposo: THREE.Matrix4): void {
  const { ropa, papel } = p.puesta
  const pone = (prenda: Prenda, donde: THREE.Matrix4, color?: Pintura) => g.poner(prenda, pieza.multiplyMatrices(m, donde), p.presencia, color?.c)
  if (ropa.gorro) pone('cocina', attachment(playing, 'head'))
  else if (ropa.sombrero) {
    const cual = papel === 'peon' ? 'boina' : papel === 'tango' || papel === 'vende' || papel === 'bandoneon' ? 'fedora' : 'gaucho'
    g.poner(cual, pieza.multiplyMatrices(m, attachment(playing, 'head')), p.presencia, cual === 'gaucho' ? undefined : tenir(ropa.sombrero.c, FIELTRO[cual]))
  }
  const ella = p.modelo === 'f01'
  if (ropa.delantal || ropa.chaleco || ropa.panuelo || ropa.poncho || ropa.pollera) {
    pecho.copy(attachment(playing, 'chest')).multiply(reposo)
    for (const prenda of ['delantal', 'chaleco', 'panuelo', 'poncho'] as const) if (ropa[prenda] && !(ella && prenda === 'panuelo')) pone(prenda === 'delantal' && ella ? 'delantalElla' : prenda, pecho, ropa[prenda])
  }
  if (ropa.pollera) {
    const { x, z } = talle.set(0, CINTURA, 0).applyMatrix4(pecho)
    pone(papel === 'zamba' ? 'pollera' : 'polleraCorta', mano.makeShear(0, 0, x / CINTURA, z / CINTURA, 0, 0), ropa.pollera)
  }
  if (papel === 'mesa') pone('taza', mano.copy(attachment(playing, 'hands')).multiply(PUNO))
  if (papel === 'bombo') pone('maza', mano.copy(attachment(playing, 'hands')).multiply(PUNO))
  if (papel === 'zamba') pone('panuelito', mano.makeTranslation(new THREE.Vector3().setFromMatrixPosition(attachment(playing, 'hands'))))
  if (papel === 'bandoneon') tocar(playing, pone)
}
const CINTURA = 1.03
const talle = new THREE.Vector3()
function tocar(playing: Playing, pone: (prenda: Prenda, donde: THREE.Matrix4) => void): void {
  const [x, y, z] = attachment(playing, 'hands').elements.slice(12, 15)
  const abre = max(0.3, (abs(x) - 0.105) / BELLOWS)
  pone('fuelle', mano.makeScale(abre, 1, 1).setPosition(0, y - 0.01, z + 0.05))
  for (const s of [1, -1]) pone(s > 0 ? 'tapa' : 'tapaOtra', mano.makeTranslation(s * (BELLOWS * abre + 0.036), y - 0.01, z + 0.05))
}

export function createElenco(crowd: Pick<Crowd, 'baked'>, sound: Pick<Sound, 'loop'>): System {
  const root = new THREE.Group()
  root.name = 'elenco'
  const tandas = new Map<FolkName, { batch: Batch; reposo: THREE.Matrix4 }>()
  const [m, cono, vista, bola] = [new THREE.Matrix4(), new THREE.Frustum(), new THREE.Matrix4(), new THREE.Sphere(new THREE.Vector3(), 1.3)]
  let ropero: Guardarropa | null = null
  const costura = coser()
  const tanda = (modelo: FolkName) => {
    const ya = tandas.get(modelo)
    if (ya) return ya
    const baked = crowd.baked(modelo)
    if (!baked) return null
    const quieto = new THREE.Vector3()
    const inicio = baked.tracks.get('quieto')!.chest?.[0]
    if (inicio) quieto.setFromMatrixPosition(inicio)
    const nueva = { batch: new Batch(baked, CUPO), reposo: new THREE.Matrix4().makeTranslation(quieto.negate()) }
    tandas.set(modelo, nueva)
    root.add(...nueva.batch.meshes)
    return nueva
  }
  const dibujar = (p: Persona, f: Frame, ropa: Guardarropa) => {
    const { batch, reposo } = tanda(p.modelo)!
    const playing = p.actuar(batch, f.dt)
    p.matriz(m, root.position, f.t)
    bola.center.setFromMatrixPosition(m).add(root.position).y += 1
    // Close and out of view it is still drawn: its shadow may enter the frame.
    if (p.lejos > 9 && !cono.intersectsSphere(bola)) return
    p.vestir(p.lejos < NITIDO[f.quality] ? batch.near : batch.far, m, playing)
    equipar(ropa, p, m, playing, reposo)
  }
  return {
    root,
    update(f) {
      for (const p of planteles) if (!p.grupo.parent) { p.cerrar(); planteles.delete(p) }
      for (const p of planteles) p.sonar(sound)
      // One garment per frame, and the still figures wait for the last one: all at once stop a phone for 0.1 s.
      if (!ropero && planteles.size && costura.next().done) root.add((ropero = new Guardarropa()).mesh)
      const cerca: Persona[] = []
      const { x, y, z } = f.camera.position
      root.position.set(Math.round(x), 0, Math.round(z))
      root.updateMatrixWorld()
      for (const { gente } of planteles) for (const p of gente) {
        p.lejos = Math.hypot(p.x - x, p.z - z, Math.max(0, y - 12))
        if (p.lejos - (p.presencia > 0 ? SOBRA : 0) < LEJOS[f.quality] || p.presencia > 0) cerca.push(p)
      }
      cerca.sort((a, b) => a.lejos - b.lejos)
      cono.setFromProjectionMatrix(vista.multiplyMatrices(f.camera.projectionMatrix, f.camera.matrixWorldInverse))
      const orden = [...cerca].sort((a, b) => a.lejos - (a.presencia > 0 ? SOBRA : 0) - b.lejos + (b.presencia > 0 ? SOBRA : 0))
      const elegidas = new Set(orden.slice(0, CUPO).filter((p) => p.lejos - (p.presencia > 0 ? SOBRA : 0) < LEJOS[f.quality]))
      for (const p of cerca) {
        p.acercar(!!ropero && elegidas.has(p) && !!tanda(p.modelo), f.dt)
        if (ropero && p.presencia > 0) dibujar(p, f, ropero)
      }
      for (const { batch } of tandas.values()) batch.flush()
      ropero?.cerrar()
      for (const plantel of planteles) plantel.gente.forEach((p, i) => plantel.mostrar(i, p.presencia))
    },
  }
}
