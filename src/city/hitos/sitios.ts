import { U } from '../../core/uniforms'
import * as THREE from 'three'
import { release } from '../../core/device'
import type { Frame, Glow, System } from '../../core/types'
import type { Block } from '../city'
import { createTreePool } from '../streets/catalog'
import type { Placed } from '../streets/pool'
import { HUNDIDO } from '../terrain/tapa'
import { type Arbol, Kit } from './kit'
import { material } from './materiales'

/** Un lugar con versión barata siempre visible y versión detallada que se arma al acercarse. */
export interface Sitio {
  id: string
  x: number
  z: number
  /** Giro alrededor de y: el frente del sitio mira a (sin, 0, cos). */
  giro: number
  /** Metros desde el centro hasta el borde de lo construido. */
  radio: number
  /** Parte de la distancia normal a la que aparece el detalle, para los más pesados. */
  cercania?: number
  lejos(k: Kit): void
  cerca(k: Kit): Generator<void>
  /** Objetos con movimiento o material propio, que viven con el detalle. */
  vivo?(grupo: THREE.Group): (f: Frame) => void
  luces?: Glow[]
  /** Tiene partes bajo el nivel de la calle: barcos, pilas en el agua. */
  hundido?: boolean
}
/** Sitio que además se queda con manzanas enteras. */
export interface Hito extends Sitio { manzanas: Block[] }
const NADA: Glow[] = []
export interface Sitios extends System { glows(): Glow[] }

const VER: Record<Frame['quality'], number> = { alta: 420, media: 280, baja: 180, minima: 130 }
const ARMAR = 380
const MS = 1.2
const ARBOLES = 1200
/** Altura media de los árboles de la calle sin escalar. */
const ALTO_ARBOL = 11

interface Detalle { sitio: Sitio; grupo: THREE.Group; obra: Generator<void> | null; mover: ((f: Frame) => void) | null; arboles: Arbol[]; plantados: Placed }

/** Punto del sitio en coordenadas de mundo. */
export const alMundo = (s: { x: number; z: number; giro: number }, x: number, z: number) =>
  ({ x: s.x + Math.cos(s.giro) * x + Math.sin(s.giro) * z, z: s.z - Math.sin(s.giro) * x + Math.cos(s.giro) * z })

function* obra(s: Sitio, grupo: THREE.Group, arboles: Arbol[]): Generator<void> {
  const k = new Kit()
  yield* s.cerca(k)
  const piezas: THREE.Mesh[] = []
  for (const c of k.claves) for (const o of k.objetos(c)) {
    if (!o) { yield; continue }
    release(o.geometry)
    o.matrixAutoUpdate = false
    if (s.hundido) o.renderOrder = HUNDIDO
    // Con rango vacío la placa recibe los datos sin mostrar nada: la subida se reparte en varios cuadros.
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

export function createSitios(sitios: Sitio[], nombre: string): Sitios {
  const root = new THREE.Group()
  root.name = nombre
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
  root.add(lejos)
  const luces = sitios.flatMap((s) => s.luces ?? [])
  const vivos = new Map<Sitio, Detalle>()

  const bosque = createTreePool(ARBOLES)
  root.add(bosque.pool.root)
  const plantar = (d: Detalle) => bosque.pool.add(d.arboles.map((a) => {
    const p = alMundo(d.sitio, a.x, a.z)
    return { kind: bosque.tree(a.tipo, true, 0), x: p.x, y: a.y, z: p.z, turn: a.giro * 2, sx: a.h / ALTO_ARBOL, sy: a.h / ALTO_ARBOL, tint: 0.86 + (a.giro % 0.26) }
  }))
  const abrir = (s: Sitio) => {
    const grupo = new THREE.Group()
    grupo.name = s.id
    grupo.position.set(s.x, 0, s.z)
    grupo.rotation.y = s.giro
    root.add(grupo)
    const arboles: Arbol[] = []
    vivos.set(s, { sitio: s, grupo, obra: obra(s, grupo, arboles), mover: null, arboles, plantados: [] })
  }
  const cerrar = (d: Detalle) => {
    root.remove(d.grupo)
    d.grupo.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose() })
    bosque.pool.remove(d.plantados)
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
