import { U } from '../../core/uniforms'
import * as THREE from 'three'
import { release } from '../../core/device'
import type { Frame, Glow, System } from '../../core/types'
import type { Box } from '../../cars/types'
import type { Block, City, Wall } from '../city'
import { createTreePool } from '../streets/catalog'
import { Solids, trunkBox } from '../streets/footprint'
import type { Placed } from '../streets/pool'
import { HUNDIDO } from '../terrain/tapa'
import { huella } from './huella'
import { type Arbol, Kit } from './kit'
import { material } from './materiales'

interface Sitio {
  id: string
  x: number
  z: number
  /** Rotation around y: the site front faces (sin, 0, cos). */
  giro: number
  radio: number
  cercania?: number
  lejos(k: Kit): void
  cerca(k: Kit): Generator<void>
  vivo?(grupo: THREE.Group): (f: Frame) => void
  luces?: Glow[]
  hundido?: boolean
}
export interface Hito extends Sitio { manzanas: Block[] }
const NADA: Glow[] = []
interface Sitios extends System { glows(): Glow[]; trunks(x: number, z: number, r: number): Box[] }

const VER: Record<Frame['quality'], number> = { alta: 420, media: 280, baja: 180, minima: 130 }
const ARMAR = 380
const MS = 1.2
const ARBOLES = 1200
const ALTO_ARBOL = 11

type Huella = { muros: Wall[]; cajas: Box[] }
interface Detalle { sitio: Sitio; grupo: THREE.Group; obra: Generator<void> | null; mover: ((f: Frame) => void) | null; arboles: Arbol[]; plantados: Placed; troncos: Box[] }

export const alMundo = (s: { x: number; z: number; giro: number }, x: number, z: number) =>
  ({ x: s.x + Math.cos(s.giro) * x + Math.sin(s.giro) * z, z: s.z - Math.sin(s.giro) * x + Math.cos(s.giro) * z })

function* obra(s: Sitio, grupo: THREE.Group, arboles: Arbol[], solido: ((h: Huella) => void) | null): Generator<void> {
  const k = new Kit()
  yield* s.cerca(k)
  if (solido) solido(yield* huella(k, s))
  const piezas: THREE.Mesh[] = []
  for (const c of k.claves) for (const o of k.objetos(c)) {
    if (!o) { yield; continue }
    release(o.geometry)
    o.matrixAutoUpdate = false
    if (s.hundido) o.renderOrder = HUNDIDO
    // With an empty range the GPU receives the data without showing anything: the upload is spread over several frames.
    o.geometry.setDrawRange(0, 0)
    o.frustumCulled = false
    piezas.push(o)
    grupo.add(o)
    yield
  }
  arboles.push(...k.arboles)
  for (const o of piezas) {
    o.geometry.setDrawRange(0, Infinity)
    o.frustumCulled = true
  }
}

/** The far models in one mesh. It is apart from createSitios because its closures would keep a CPU copy of every model. */
function mallaLejana(sitios: Sitio[]) {
  const mudos = sitios.map((s) => { const k = new Kit(); s.lejos(k); return k.geometria('liso') })
  const total = (f: (g: THREE.BufferGeometry) => number) => mudos.reduce((n, g) => n + f(g), 0)
  const lejos = new THREE.BatchedMesh(sitios.length, total((g) => g.getAttribute('position').count), total((g) => g.index!.count), material('liso'))
  lejos.sortObjects = false
  lejos.renderOrder = HUNDIDO
  lejos.castShadow = lejos.receiveShadow = true
  const ids = mudos.map((g, i) => {
    const id = lejos.addInstance(lejos.addGeometry(g))
    lejos.setMatrixAt(id, new THREE.Matrix4().makeRotationY(sitios[i].giro).setPosition(sitios[i].x, 0, sitios[i].z))
    g.dispose()
    return id
  })
  lejos.computeBoundingSphere()
  release(lejos.geometry)
  return { lejos, ids }
}

export function createSitios(sitios: Hito[], nombre: string, city: City): Sitios {
  const root = new THREE.Group()
  root.name = nombre
  const { lejos, ids } = mallaLejana(sitios)
  root.add(lejos)
  const luces = sitios.flatMap((s) => s.luces ?? [])
  const vivos = new Map<Sitio, Detalle>()

  const bosque = createTreePool(ARBOLES)
  root.add(bosque.pool.root)
  const troncos = new Solids()
  const hechos = new Set<Sitio>()
  /** Water and pits have no floor to walk on, so a sunken place keeps its whole block closed. */
  const solido = (s: Hito) => (h: Huella) => {
    hechos.add(s)
    city.addWalls(h.muros)
    troncos.add(h.cajas)
    for (const b of s.manzanas) if (sitios.every((q) => !q.manzanas.includes(b) || (hechos.has(q) && !q.hundido))) city.open(b)
  }
  const plantar = (d: Detalle) => {
    const items = d.arboles.map((a) => {
      const p = alMundo(d.sitio, a.x, a.z)
      return { kind: bosque.tree(a.tipo, true, 0), x: p.x, y: a.y, z: p.z, turn: a.giro * 2, sx: a.h / ALTO_ARBOL, sy: a.h / ALTO_ARBOL, tint: 0.86 + (a.giro % 0.26) }
    })
    d.troncos = items.map((it) => trunkBox(it, bosque.trunk(it.kind)))
    troncos.add(d.troncos)
    return bosque.pool.add(items)
  }
  const abrir = (s: Hito) => {
    const grupo = new THREE.Group()
    grupo.name = s.id
    grupo.position.set(s.x, 0, s.z)
    grupo.rotation.y = s.giro
    root.add(grupo)
    const arboles: Arbol[] = []
    vivos.set(s, { sitio: s, grupo, obra: obra(s, grupo, arboles, !hechos.has(s) ? solido(s) : null), mover: null, arboles, plantados: [], troncos: [] })
  }
  const cerrar = (d: Detalle) => {
    root.remove(d.grupo)
    d.grupo.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose() })
    bosque.pool.remove(d.plantados)
    troncos.remove(d.troncos)
    vivos.delete(d.sitio)
  }
  const avanzar = (d: Detalle) => {
    const t0 = performance.now()
    while (d.obra && performance.now() - t0 < MS) {
      if (!d.obra.next().done) continue
      d.obra = null
      d.mover = d.sitio.vivo?.(d.grupo) ?? null
      d.plantados = plantar(d)
    }
  }
  return {
    root,
    glows: () => (U.uPower.value > 0.5 ? luces : NADA),
    trunks: (x, z, r) => troncos.near(x, z, r),
    update(f) {
      bosque.pool.update(f.focus.x, f.focus.z, false)
      let trabajando = false
      sitios.forEach((s, i) => {
        const plano = Math.min(Math.hypot(f.focus.x - s.x, f.focus.z - s.z), Math.hypot(f.camera.position.x - s.x, f.camera.position.z - s.z))
        const ver = VER[f.quality] * (s.cercania ?? 1)
        const d = Math.hypot(Math.max(0, plano - s.radio), Math.max(0, f.altitude - 60))
        const det = vivos.get(s)
        if (!det) { if (d < ver + ARMAR) abrir(s) } else if (d > ver + ARMAR * 2) cerrar(det)
        else if (det.obra && !trabajando) { avanzar(det); trabajando = true }
        const listo = !!det && !det.obra && d < ver * (det.grupo.visible ? 1.08 : 1)
        if (det) det.grupo.visible = listo || !!det.obra
        lejos.setVisibleAt(ids[i], !listo)
        if (listo) det.mover?.(f)
      })
    },
  }
}
