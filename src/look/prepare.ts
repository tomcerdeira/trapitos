import * as THREE from 'three'

// Dos costos distintos frenan el primer cuadro de cada material: compilar el programa, que el navegador hace en paralelo,
// y armar el estado de dibujo de la placa, que depende del destino y solo se crea dibujando de verdad.

/** Capa que solo existe durante la preparación. */
const LAYER = 30
const BATCH = 5

type Drawn = THREE.Mesh
const isDrawn = (o: THREE.Object3D): o is Drawn => ['isMesh', 'isPoints', 'isLine', 'isSprite'].some((k) => k in o)
const list = <T>(m: T | T[]): T[] => (Array.isArray(m) ? m : [m])
const has = (o: object, k: string) => k in o

/** Con material de sombra propio puede empezar a proyectarla más tarde: se prepara igual. */
const casts = (o: Drawn) => o.castShadow || !!o.customDepthMaterial

/** Los atributos forman parte del estado de dibujo: el mismo material con otra geometría es otro caso. */
function keyOf(o: Drawn): string {
  const shape = Object.entries(o.geometry?.attributes ?? {}).map(([n, a]) => `${n}${a.itemSize}${a.normalized ? 'n' : ''}${'array' in a ? a.array.constructor.name : ''}`).sort().join()
  const kind = ['isBatchedMesh', 'isInstancedMesh', 'isSkinnedMesh', 'isPoints', 'isLine'].filter((k) => has(o, k)).join()
  const tint = has(o, 'instanceColor') ? !!(o as unknown as THREE.InstancedMesh).instanceColor : false
  return [list(o.material).map((m) => m.uuid).join(), kind, tint, casts(o), o.customDepthMaterial?.uuid, shape, !!o.geometry?.index].join('|')
}
/** Un objeto por cada combinación distinta de material y geometría. */
export function samples(scene: THREE.Scene): Drawn[] {
  const found = new Map<string, Drawn>()
  const size = (o: Drawn) => (has(o, 'isInstancedMesh') ? (o as unknown as THREE.InstancedMesh).count : 1)
  scene.traverse((o) => {
    if (!isDrawn(o) || !o.material) return
    const k = keyOf(o)
    const old = found.get(k)
    if (!old || (size(old) === 0 && size(o) > 0)) found.set(k, o)
  })
  return [...found.values()]
}

/** El mismo material de profundidad que three va a armar para la sombra de este objeto. */
function depthOf(o: Drawn, m: THREE.Material): THREE.Material {
  const cut = m as THREE.MeshStandardMaterial
  const d = o.customDepthMaterial ?? new THREE.MeshDepthMaterial()
  const flip: Record<number, THREE.Side> = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide }
  d.side = m.shadowSide ?? flip[m.side]
  d.alphaTest = m.alphaToCoverage ? 0.5 : m.alphaTest
  Object.assign(d, { map: cut.map ?? null, alphaMap: cut.alphaMap ?? null })
  return d
}

export const breathe = () => new Promise<void>((done) => setTimeout(done))

export class Preparer {
  /** Quedan vivos: si se liberan, three borra el programa que comparten con los de verdad. */
  private kept: THREE.Material[] = []

  constructor(private r: THREE.WebGLRenderer) {}

  /** Pide todos los programas sin esperar a ninguno. `into` es el destino final: el espacio de color es parte del programa. */
  async request(scene: THREE.Scene, camera: THREE.Camera, objects: readonly Drawn[], lights: readonly THREE.DirectionalLight[], into: THREE.WebGLRenderTarget) {
    const depthScene = new THREE.Scene()
    depthScene.add(...lights.map(() => { const l = new THREE.DirectionalLight(); l.castShadow = true; return l }))
    for (const [i, o] of objects.entries()) {
      this.r.setRenderTarget(into)
      this.one(o, list(o.material), camera, scene)
      if (casts(o)) {
        const depth = list(o.material).map((m) => depthOf(o, m))
        this.kept.push(...depth.filter((d) => d !== o.customDepthMaterial))
        this.one(o, depth, camera, depthScene)
      }
      if (i % 3 === 2) await breathe()
    }
  }
  /** compile() recorre hijos: el doble tiene el mismo tipo y geometría que el objeto, sin su familia. */
  private one(o: Drawn, material: THREE.Material[], camera: THREE.Camera, scene: THREE.Scene) {
    const twin = Object.create(o, { material: { value: material }, children: { value: [] } }) as THREE.Object3D
    this.r.compile(twin, camera, scene)
  }
  async linked(onProgress: (f: number) => void) {
    const all = () => (this.r.info.programs ?? []) as unknown as { isReady(): boolean }[]
    for (;;) {
      const ready = all().filter((p) => p.isReady()).length
      onProgress(ready / Math.max(1, all().length))
      if (ready === all().length) return
      await new Promise((done) => setTimeout(done, 30))
    }
  }
  /** La placa trabaja en otro proceso: espera a que termine lo pedido sin trabar la página. */
  async settled() {
    const gl = this.r.getContext() as WebGL2RenderingContext
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    if (!fence) return
    gl.flush()
    for (const start = performance.now(); performance.now() - start < 20_000;) {
      await new Promise((done) => setTimeout(done, 8))
      if (gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.SIGNALED) break
    }
    gl.deleteSync(fence)
  }
  /** Dibuja cada caso una vez, de a pocos, en todos los destinos. */
  async warm(objects: readonly Drawn[], cameras: readonly THREE.Camera[], always: readonly THREE.Object3D[], draw: () => void, onProgress: (f: number) => void) {
    const masks = cameras.map((c) => c.layers.mask)
    for (let i = 0; i < objects.length; i += BATCH) {
      const undo = objects.slice(i, i + BATCH).concat(always as Drawn[]).map((o) => expose(o))
      for (const c of cameras) c.layers.set(LAYER)
      try { draw() } finally { cameras.forEach((c, k) => { c.layers.mask = masks[k] }); undo.reverse().forEach((f) => f()) }
      await this.settled()
      onProgress(Math.min(1, (i + BATCH) / objects.length))
    }
  }
}

/** Lo hace visible para la capa de preparación aunque esté lejos, vacío o escondido. Devuelve cómo dejarlo igual que antes. */
function expose(o: THREE.Object3D): () => void {
  const undo: (() => void)[] = []
  const set = (target: object, key: string, value: unknown) => {
    const bag = target as Record<string, unknown>
    const old = bag[key]
    bag[key] = value
    undo.push(() => { bag[key] = old })
  }
  for (let p: THREE.Object3D | null = o; p; p = p.parent) set(p, 'visible', true)
  set(o.layers, 'mask', o.layers.mask | (1 << LAYER))
  set(o, 'frustumCulled', false)
  if (isDrawn(o)) set(o, 'castShadow', casts(o))
  if (has(o, 'isBatchedMesh')) set(o, 'perObjectFrustumCulled', false)
  if (has(o, 'isInstancedMesh') && (o as THREE.InstancedMesh).count === 0) set(o, 'count', 1)
  return () => undo.reverse().forEach((f) => f())
}
